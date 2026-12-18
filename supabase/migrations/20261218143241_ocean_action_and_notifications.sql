create table public.o51_action (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null check (length(trim(title)) between 1 and 90),
  category text not null check (category in ('투어','강습','영상')),
  object_path text unique,
  youtube_id text,
  check (num_nonnulls(object_path,youtube_id)=1),
  check (youtube_id is null or (category='영상' and youtube_id ~ '^[A-Za-z0-9_-]{11}$')),
  check (object_path is null or (object_path ~ '^[a-f0-9-]{36}\.(webp|mp4|webm)$'
    and (category='영상')=(object_path !~ '\.webp$')))
);
alter table public.o51_action enable row level security;
revoke all on public.o51_action from public, anon, authenticated;
grant select on public.o51_action to anon,authenticated;
grant insert(title,category,object_path,youtube_id) on public.o51_action to authenticated;
create policy feed_read on public.o51_action for select to anon,authenticated using(true);
create policy staff_publish on public.o51_action for insert to authenticated with check ((select public.is_ocean51_admin()));

alter table public.bookings add column lesson_time time;
create schema o51_notify;
revoke all on schema o51_notify from public,anon,authenticated;
create table o51_notify.devices (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references auth.users on delete cascade,
  endpoint text unique not null,
  subscription jsonb not null,
  reminders boolean not null default true,
  registered timestamptz not null default now(),
  last_test timestamptz
);
create index devices_owner on o51_notify.devices(uid);
create table o51_notify.events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  staff boolean not null,
  owner_id uuid,
  booking uuid,
  category text,
  day text,
  clock text,
  venue text,
  created timestamptz not null default now(),
  due timestamptz not null default now(),
  expires timestamptz not null default now()+interval '15 minutes',
  state text not null default 'queued',
  transaction_id bigint default txid_current()
);
create index due_jobs on o51_notify.events(due) where state='queued';
create unique index one_reminder on o51_notify.events(booking,kind,due) where kind in ('24','6');
create table o51_notify.delivery (
  event_id uuid references o51_notify.events on delete cascade,
  device uuid,
  primary key(event_id,device),
  attempted_at timestamptz default now(),
  attempts int default 1,
  result int
);

create function o51_notify.clock_for(b public.bookings) returns text
language sql stable set search_path='' as $$
 select case when b.category in ('freediving','scuba','hybrid') then
   case b.slot_id when 'slot-1' then '10:00' when 'slot-2' then '14:00' else to_char(b.lesson_time,'HH24:MI') end
   else to_char(b.lesson_time,'HH24:MI') end
$$;

create function o51_notify.plan(b public.bookings) returns void language plpgsql set search_path='' as $$
declare
  clock text := o51_notify.clock_for(b);
  starts timestamptz;
begin
  if b.status <> 'approved' or b.is_waitlist or clock is null or b.category='tour'
      or b.booking_date !~ '^\d{4}-\d{2}-\d{2}$' then return; end if;
  starts := (b.booking_date||' '||clock)::timestamp at time zone 'Asia/Seoul';
  insert into o51_notify.events(kind,staff,owner_id,booking,category,day,clock,venue,due,expires)
    select hours::text,false,b.auth_user_id,b.id,b.category,b.booking_date,clock,b.venue_id,d,d+interval '5 minutes'
    from (values(24),(6)) v(hours) cross join lateral (select starts-make_interval(hours=>hours) d) t
    where d>now()
    on conflict (booking,kind,due) where kind in ('24','6') do update
      set state='queued',venue=excluded.venue,owner_id=excluded.owner_id
      where o51_notify.events.state='void';
end $$;

create function o51_notify.capture() returns trigger language plpgsql security definer set search_path='' as $$
declare
  b public.bookings;
  k text;
  staff boolean;
begin
  if tg_table_name='consultations' then
    insert into o51_notify.events(kind,staff) values('consult',true);
    return null;
  end if;
  if tg_op='DELETE' then b:=old; else b:=new; end if;
  if tg_op='UPDATE' and (old.status,old.booking_date,old.venue_id,old.slot_id,old.lesson_time,old.is_waitlist,old.auth_user_id)
      is not distinct from (new.status,new.booking_date,new.venue_id,new.slot_id,new.lesson_time,new.is_waitlist,new.auth_user_id)
      then return null; end if;
  update o51_notify.events set state='void' where booking=b.id and state='queued'
    and (kind in ('6','24','approved') or tg_op='DELETE' or b.status in ('declined','done'));
  if tg_op='DELETE' or b.status='declined' then
    if tg_op='INSERT' or old.status not in ('approved','pending') then return null; end if;
    k:='cancel';
  elsif b.status in ('approved','pending') then
    perform o51_notify.plan(b);
    if tg_op='INSERT' then
      k:='apply';
      -- A lesson move declines the old row and creates its replacement in one transaction.
      if b.category in ('freediving','scuba','hybrid') then
        update o51_notify.events set state='void' where owner_id=b.auth_user_id and transaction_id=txid_current()
          and category in ('freediving','scuba','hybrid') and kind='cancel' and state='queued';
        if found then k:='change'; end if;
      end if;
    elsif old.status is distinct from b.status and b.status='approved' then k:='approved';
    else k:='change'; end if;
  else return null;
  end if;
  foreach staff in array array[true,false] loop
    if staff and k='approved' then continue; end if;
    if not staff and ((k='apply' and b.status<>'approved') or b.auth_user_id is null or (b.is_waitlist and k<>'cancel')) then continue; end if;
    insert into o51_notify.events(kind,staff,owner_id,booking,category,day,clock,venue)
      values(case when not staff and k='apply' then 'approved' else k end,staff,b.auth_user_id,b.id,b.category,
        b.booking_date,o51_notify.clock_for(b),b.venue_id);
  end loop;
  return null;
exception when others then
  raise warning 'notification capture failed (%)',sqlstate;
  return null;
end $$;
create trigger o51_booking_push after insert or update or delete on public.bookings for each row execute function o51_notify.capture();
create trigger o51_inquiry_push after insert on public.consultations for each row execute function o51_notify.capture();

-- Only a private worker can resolve the original administrator or current delegation.
create function o51_notify.staff(id uuid) returns boolean language plpgsql set search_path='' as $$
declare claims jsonb;
begin
  select jsonb_build_object('sub',u.id,'email',u.email) into claims from auth.users u
    where u.id=staff.id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now());
  if claims is null then return false; end if;
  perform set_config('request.jwt.claims',claims::text,true);
  perform set_config('request.jwt.claim.sub',id::text,true);
  return public.is_ocean51_admin();
end $$;

create function o51_notify.eligible(e o51_notify.events,d o51_notify.devices) returns boolean
language plpgsql set search_path='' as $$
declare b public.bookings;
begin
  if e.state<>'queued' or now() < e.due or now()>=e.expires or d.registered>e.due then return false; end if;
  if e.staff then
    if not coalesce(o51_notify.staff(d.uid),false) then return false; end if;
    if e.kind='consult' then return true; end if;
  elsif d.uid is distinct from e.owner_id then return false;
  end if;
  select * into b from public.bookings where id=e.booking;
  -- A physical cancellation uses the immutable owner captured by the DELETE trigger.
  if not found then return e.kind='cancel'; end if;
  if b.auth_user_id is distinct from e.owner_id then return false; end if;
  if e.kind='cancel' then return b.status='declined'; end if;
  if b.status not in ('pending','approved') then return false; end if;
  if e.kind in ('24','6','approved') and (b.status<>'approved' or b.is_waitlist) then return false; end if;
  if e.kind in ('24','6') and not d.reminders then return false; end if;
  return (e.day,e.clock,e.venue) is not distinct from (b.booking_date,o51_notify.clock_for(b),b.venue_id);
end $$;

-- HOSTED
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('o51-action','o51-action',true,20971520,array['image/webp','video/mp4','video/webm']);
create policy o51_staff_media on storage.objects for insert to authenticated
with check (bucket_id='o51-action' and name ~ '^[a-f0-9-]{36}\.(webp|mp4|webm)$' and (select public.is_ocean51_admin()));

select o51_notify.plan(b) from public.bookings b where b.status='approved'
  and b.booking_date >= to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD');
create extension if not exists pg_net with schema extensions;
create table o51_notify.tickets(id uuid primary key default gen_random_uuid(),issued timestamptz default now());
create function o51_notify.tick() returns void language plpgsql set search_path='' as $$
declare token uuid;
begin
  delete from o51_notify.tickets where issued<now()-interval '2 minutes';
  update o51_notify.events set state='expired' where state='queued' and expires<=now();
  if extract(minute from now())=0 then
    delete from o51_notify.events where expires<now()-interval '30 days';
  end if;
  if not exists(select from o51_notify.tickets) and
    (exists(select from o51_notify.events where state='queued' and due<=now())
      or not exists(select from vault.secrets where name='o51_vapid')) then
    insert into o51_notify.tickets default values returning id into token;
    perform net.http_post(url:='https://wleyjyonpxtcridwubzq.supabase.co/functions/v1/ocean-push',
        body:=jsonb_build_object('ticket',token),timeout_milliseconds:=35000);
  end if;
end $$;
revoke all on all functions in schema o51_notify from public, anon, authenticated;
select cron.schedule('o51-push','* * * * *','select o51_notify.tick()');
