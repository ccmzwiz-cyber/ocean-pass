-- Keep host identity out of publicly readable training rows.
create table public.training_hosts (
  training_id uuid primary key references public.trainings(id) on delete cascade,
  user_id uuid not null,
  host_name text not null
);
alter table public.training_hosts enable row level security;
revoke all on public.training_hosts from public, anon, authenticated;
grant select on public.training_hosts to authenticated;
create policy training_hosts_staff on public.training_hosts for select to authenticated
  using ((select public.is_ocean51_admin()));

-- Only the two verified legacy sessions. Match the original administrator,
-- never a delegate or a display name. Both seats already count.
do $$
declare n integer;
begin
  lock table public.trainings in share row exclusive mode;
  if not exists (select 1 from public.trainings where training_date >= (now() at time zone 'Asia/Seoul')::date) then return; end if;
  insert into public.training_hosts(training_id,user_id,host_name)
  select t.id,b.auth_user_id,'최창민'
    from public.trainings t
    join public.bookings b on b.training_id=t.id
    join auth.users u on u.id=b.auth_user_id
    where t.training_date >= (now() at time zone 'Asia/Seoul')::date
      and b.category='training' and b.status='approved' and not coalesce(b.is_waitlist,false)
      and position(lower(nullif(u.email,'')) in lower(pg_get_functiondef('public.o51_original_admin()'::regprocedure)))>0;
  get diagnostics n = row_count;
  if n <> 2 or (select count(distinct user_id) from public.training_hosts) <> 1 or
     exists(select from public.trainings t where t.training_date >= (now() at time zone 'Asia/Seoul')::date
       and not exists(select from public.training_hosts h where h.training_id=t.id))
  then raise exception 'Recheck legacy host bookings'; end if;
end $$;

create function ocean51_history_20261213.record_host() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
  if tg_when='BEFORE' then
    new.enrolled:=1;
    new.participants:='[]'::jsonb;
    if not new.unlimited and coalesce(new.capacity,0)<1 then raise exception '정원을 확인해 주세요.'; end if;
  else
    insert into public.training_hosts(training_id,user_id,host_name)
      select new.id,m.auth_user_id,coalesce(nullif(m.nickname,''),nullif(m.name,''),'개설자')
      from public.members m where m.auth_user_id=auth.uid();
    if not found then raise exception '개설자 계정을 확인해 주세요.'; end if;
  end if;
  return new;
end $$;
revoke all on function ocean51_history_20261213.record_host() from public,anon,authenticated;
create trigger training_initial_seat before insert on public.trainings
  for each row execute function ocean51_history_20261213.record_host();
create trigger training_record_host after insert on public.trainings
  for each row execute function ocean51_history_20261213.record_host();

-- Existing atomic join/cancel RPCs lock the parent training. Prevent double
-- booking or subtracting the host seat, including via old clients.
create function ocean51_history_20261213.guard_host_seat() returns trigger
language plpgsql security definer set search_path='' as $$
declare b public.bookings;
begin
  if tg_op='DELETE' then b:=old; else b:=new; end if;
  if b.category='training' and exists(select from public.training_hosts h
    where h.training_id=b.training_id and h.user_id=b.auth_user_id) then
    raise exception '개설자는 이미 참가 인원에 포함되어 있습니다.';
  end if;
  return b;
end $$;
revoke all on function ocean51_history_20261213.guard_host_seat() from public,anon,authenticated;
create trigger training_host_seat before insert or delete on public.bookings
  for each row execute function ocean51_history_20261213.guard_host_seat();

-- Images inherit the existing admin write policy and the tour transaction.
alter table public.tours add column photo_webp text,
  add column has_photo boolean generated always as (photo_webp is not null) stored,
  add constraint tour_photo_format check (photo_webp is null or (
    length(photo_webp) between 55 and 400000 and
    photo_webp like 'data:image/webp;base64,UklGR%' and
    substring(decode(substr(photo_webp,24),'base64') from 9 for 8) in
      ('WEBPVP8 '::bytea,'WEBPVP8L'::bytea,'WEBPVP8X'::bytea)
  ));
