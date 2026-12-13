-- THE OCEAN 51 | 20261213 | v1 | ocean-pass-api
-- One-time migration. Fails closed on schema drift or new reservations/charges.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
lock table public.members,public.bookings,public.charge_requests in share row exclusive mode;
do $$
begin
 if exists(select from public.bookings) or exists(select from public.charge_requests) then
  raise exception 'Review new records before migration';
 end if;
 if pg_get_userbyid((select proowner from pg_proc where oid='public.adjust_member_passes_atomic(text,integer,integer,text)'::regprocedure)) <> current_user then
  raise exception 'Check function owner';
 end if;
end $$;
create schema ocean51_history_20261213;
revoke all on schema ocean51_history_20261213 from public,anon,authenticated,service_role;
create table ocean51_history_20261213.before_functions as
 select proname,pg_get_functiondef(oid) as definition from pg_proc
 where pronamespace='public'::regnamespace and proname in
 ('adjust_member_passes_atomic','approve_charge_request_atomic','cancel_training_atomic');
create table ocean51_history_20261213.before_passes as
 select id,ocean_pass,service_pass,granted_courses from public.members;
revoke all on all tables in schema ocean51_history_20261213 from public,anon,authenticated,service_role;

-- Do not infer existing membership level from balances.
alter table public.members add column grade text check(grade in ('associate','regular'));
alter table public.members alter column grade set default 'associate';
alter table public.charge_requests add column charge_type text not null
 check(charge_type in ('op','sp'));
alter table public.charge_requests add constraint ocean51_charge_price check
 (count is not null and count>0 and amount is not null and
 amount=count::bigint * case charge_type when 'sp' then 10000 else 50000 end);

-- The browser still uses profile upsert. Protect server fields on conflict.
create function public.o51_profile_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
  if auth.uid() is null or new.auth_user_id is distinct from auth.uid() then
   raise exception 'Member mismatch';
  end if;
  if tg_op='INSERT' then
   new.email:=nullif(auth.jwt()->>'email','');
   new.ocean_pass:=0; new.service_pass:=4; new.granted_courses:='[]'::jsonb;
   new.grade:='associate'; new.joined_at:=current_date;
  else
   if old.auth_user_id is distinct from auth.uid() then raise exception 'Member mismatch'; end if;
   new.id:=old.id; new.email:=old.email; new.joined_at:=old.joined_at; new.created_at:=old.created_at;
   new.ocean_pass:=old.ocean_pass; new.service_pass:=old.service_pass;
   new.grade:=old.grade; new.granted_courses:=old.granted_courses;
   if nullif(trim(new.nickname),'') is null then new.nickname:=old.nickname; new.name:=old.name; end if;
  end if;
 end if;
 return new;
end $$;
create trigger o51_profile before insert or update on public.members for each row execute function public.o51_profile_guard();

create or replace function public.adjust_member_passes_atomic(
 p_member_id text,p_delta_op integer default 0,p_delta_sp integer default 0,p_course_note text default null)
returns public.members language plpgsql security definer set search_path='' as $$
declare m public.members; uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Login required'; end if;
 select * into strict m from public.members where id=p_member_id::uuid for update;
 -- Only the existing training debit is allowed from a non-admin client.
 if public.is_ocean51_admin() is not true and
    (m.auth_user_id is distinct from uid or p_delta_op is distinct from 0 or
     p_delta_sp is distinct from -1 or p_course_note is not null) then
   raise exception 'Admin required';
 end if;
 if m.ocean_pass+coalesce(p_delta_op,0)<0 or m.service_pass+coalesce(p_delta_sp,0)<0 then
   raise exception 'Insufficient passes';
 end if;
 update public.members set ocean_pass=ocean_pass+coalesce(p_delta_op,0),
   service_pass=service_pass+coalesce(p_delta_sp,0),
   granted_courses=case when nullif(trim(p_course_note),'') is not null
    then coalesce(granted_courses,'[]'::jsonb)||jsonb_build_array(trim(p_course_note)) else granted_courses end
 where id=m.id returning * into strict m;
 return m;
end $$;

-- Accept legacy clients without a type only when the exact unit price identifies it.
create function public.o51_charge_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.auth_user_id is null or new.status is distinct from 'pending' or
     (current_user in ('authenticated','anon') and new.auth_user_id is distinct from auth.uid()) then
    raise exception 'Invalid charge request';
  end if;
  select id into strict new.member_id from public.members where auth_user_id=new.auth_user_id;
  if new.charge_type is null then
   new.charge_type:=case new.amount when new.count::bigint*10000 then 'sp'
                                   when new.count::bigint*50000 then 'op' end;
  end if;
 elsif current_user in ('authenticated','anon') then
  if public.is_ocean51_admin() is not true or old.status is distinct from 'pending' or
     new.status is distinct from 'declined' then raise exception 'Use charge approval RPC'; end if;
  new:=old; new.status:='declined';
 end if;
 return new;
end $$;
create trigger o51_charge before insert or update on public.charge_requests for each row execute function public.o51_charge_guard();

create or replace function public.approve_charge_request_atomic(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare req public.charge_requests; m public.members;
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception 'Admin required'; end if;
 select * into strict req from public.charge_requests where id=p_request_id for update;
 if req.status is distinct from 'pending' then raise exception 'Request already processed'; end if;
 update public.members set ocean_pass=ocean_pass+case when req.charge_type='op' then req.count else 0 end,
  service_pass=service_pass+case when req.charge_type='sp' then req.count else 0 end
 where id=req.member_id and auth_user_id=req.auth_user_id returning * into strict m;
 update public.charge_requests set status='approved' where id=req.id returning * into strict req;
 return jsonb_build_object('charge_request',to_jsonb(req),'member',to_jsonb(m));
end $$;

-- One active reservation per user and activity.
create unique index o51_lesson_once on public.bookings(auth_user_id,booking_date,slot_id)
 where category in ('freediving','scuba','hybrid') and status in ('pending','approved');
create unique index o51_training_once on public.bookings(auth_user_id,training_id)
 where category='training' and status in ('pending','approved');
create unique index o51_tour_once on public.bookings(auth_user_id,tour_id)
 where category='tour' and status in ('pending','approved');

create function public.o51_booking_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user not in ('authenticated','anon') and auth.uid() is not null and
    tg_op='UPDATE' and new.status='declined' and new.auth_user_id is not distinct from old.auth_user_id and
    (old.status is distinct from 'approved' or old.category not in ('freediving','scuba','hybrid')
     or old.auth_user_id is null or old.op_spent is distinct from 1) then
  raise exception 'Not an approved lesson';
 end if;
 if current_user not in ('authenticated','anon') and auth.uid() is not null and
    tg_op='DELETE' and old.category<>'training' and
    (old.auth_user_id is null or old.category not in ('freediving','scuba','hybrid')) then
   raise exception 'Not a pending lesson';
 end if;
 if current_user in ('authenticated','anon') then
  if auth.uid() is null then raise exception 'Login required'; end if;
  if tg_op='INSERT' then
   if new.category is distinct from 'tour' or new.tour_id is null or new.training_id is not null or
      new.auth_user_id is distinct from auth.uid() or new.status is distinct from 'pending' or
      new.op_spent is distinct from 0 or new.people_count is distinct from 1 then
    raise exception 'Use booking RPC';
   end if;
   new.member_id:=null;
  elsif tg_op='UPDATE' then
   if public.is_ocean51_admin() is not true or old.status is distinct from 'pending'
     or new.status is null or new.status not in ('approved','declined') then raise exception 'Invalid decision'; end if;
   if new.status='approved' then new:=old; new.status:='approved';
   else new:=old; new.status:='declined'; end if;
  elsif tg_op='DELETE' and (old.category is distinct from 'tour' or old.auth_user_id is distinct from auth.uid()) then
   raise exception 'Use cancellation RPC';
  end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger o51_booking before insert or update or delete on public.bookings for each row execute function public.o51_booking_guard();

create function public.o51_booking_effect() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' and new.category='tour' then
  update public.tours set enrolled=enrolled+1 where id=new.tour_id and status='published' and (unlimited or enrolled<capacity);
  if not found then raise exception 'Tour unavailable'; end if;
 elsif tg_op='UPDATE' and new.status='declined' and old.status='pending' and old.op_spent>0 then
  update public.members set ocean_pass=ocean_pass+old.op_spent where id=old.member_id and auth_user_id=old.auth_user_id;
  if not found then raise exception 'Refund target missing'; end if;
 elsif tg_op in ('DELETE','UPDATE') and old.category='tour' and old.status in ('pending','approved')
       and (tg_op='DELETE' or new.status='declined') then
  update public.tours set enrolled=greatest(0,enrolled-1) where id=old.tour_id;
 end if;
 return null;
end $$;
create trigger o51_booking_effect after insert or update or delete on public.bookings for each row execute function public.o51_booking_effect();

create or replace function public.cancel_training_atomic(p_training_id uuid,p_participant_name text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare tr public.trainings; participant text; idx integer;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select * into strict tr from public.trainings where id=p_training_id for update;
 delete from public.bookings where auth_user_id=auth.uid() and training_id=p_training_id
  and category='training' and status in ('approved','pending') returning applicant_name into strict participant;
 select (ord-1)::int into strict idx from jsonb_array_elements_text(tr.participants) with ordinality as a(n,ord)
   where n=participant order by ord limit 1;
 update public.trainings set enrolled=enrolled-1,participants=participants-idx where id=p_training_id
   returning * into strict tr;
 return jsonb_build_object('training',to_jsonb(tr));
end $$;

do $$
begin
 if (select count(*) from ocean51_history_20261213.before_functions)<>3 or
 exists(select id,ocean_pass,service_pass,granted_courses from ocean51_history_20261213.before_passes
 except select id,ocean_pass,service_pass,granted_courses from public.members)
 then raise exception 'Snapshot check failed'; end if;
end $$;
select 'O51_V1_CHECKED' as migration,count(*) as preserved_members from ocean51_history_20261213.before_passes;
alter table ocean51_history_20261213.before_functions enable row level security;
alter table ocean51_history_20261213.before_passes enable row level security;
commit;