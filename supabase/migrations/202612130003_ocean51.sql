-- THE OCEAN 51 v3 | requires v2 | one-time migration
begin;
set local lock_timeout='3s';
set local statement_timeout='25s';
lock table public.members, public.bookings in share row exclusive mode;
create table ocean51_history_20261213.before_v3 as
 select oid::regprocedure::text as signature,pg_get_functiondef(oid) as definition
 from pg_proc where pronamespace='public'::regnamespace and proname in
 ('o51_profile_guard','o51_set_grade','join_training_atomic','cancel_training_atomic','apply_lesson_rule_atomic');
alter table ocean51_history_20261213.before_v3 enable row level security;
revoke all on ocean51_history_20261213.before_v3 from public,anon,authenticated,service_role;
create temp table o51_v3_balances on commit drop as
 select id,grade,ocean_pass,service_pass,granted_courses from public.members;
create temp table o51_v3_reservations on commit drop as select id,status,booking_date,slot_id from public.bookings;

-- Historical free seats have no debit. Stop for review if any unresolved seat exists.
do $$ begin
 if exists(select from public.bookings b left join public.members m on m.auth_user_id=b.auth_user_id
    where b.category='training' and b.status in ('approved','pending') and
     (m.grade is distinct from 'regular' or exists(select from public.o51_pass_history h
       where h.auth_user_id=b.auth_user_id and h.sp_delta<0 and abs(extract(epoch from h.created_at-b.created_at))<5)))
 then raise exception 'Review legacy training seats before migrating'; end if;
end $$;
alter table public.bookings add column training_sp integer not null default 0
 check (training_sp=0 or (category='training' and training_sp=1));

-- Keep paid SP and unverifiable legacy balances outside the free-SP pool.
create table ocean51_history_20261213.free_sp (
 id uuid primary key default gen_random_uuid(), member_id uuid not null references public.members(id) on delete cascade,
 issued_on date not null default ((now() at time zone 'Asia/Seoul')::date),
 remaining integer not null check (remaining>=0), valid_until date
);
create index free_sp_by_member on ocean51_history_20261213.free_sp(member_id,valid_until);
alter table ocean51_history_20261213.free_sp enable row level security;
revoke all on ocean51_history_20261213.free_sp from public,anon,authenticated,service_role;
alter table public.bookings add column training_grant uuid,
 add column lesson_result text check(lesson_result in ('attended','no_show'));
alter table public.members add column course_ended_on date;

-- Called after the profile guard. Consume free units first, earliest deadline first.
create function ocean51_history_20261213.track_sp() returns trigger
 language plpgsql security definer set search_path='' as $$
declare g record; debit integer; take integer;
begin
 if tg_op='INSERT' then
   if new.grade='associate' and new.service_pass=2 then
     insert into ocean51_history_20261213.free_sp(member_id,remaining) values(new.id,2);
   end if;
 elsif new.service_pass<old.service_pass then
   debit:=old.service_pass-new.service_pass;
   for g in select * from ocean51_history_20261213.free_sp where member_id=new.id and remaining>0
     order by valid_until nulls last,issued_on,id for update
   loop
     take:=least(debit,g.remaining);
     update ocean51_history_20261213.free_sp set remaining=remaining-take where id=g.id;
     debit:=debit-take;
     exit when debit=0;
   end loop;
 elsif new.service_pass>old.service_pass and new.granted_courses is distinct from old.granted_courses then
   insert into ocean51_history_20261213.free_sp(member_id,remaining) values(new.id,new.service_pass-old.service_pass);
 end if;
 return null;
end $$;
create trigger o51_sp_source after insert or update of service_pass on public.members
 for each row execute function ocean51_history_20261213.track_sp();

-- Hold the member lock before counting expired units. Spending and expiration serialize.
create function ocean51_history_20261213.expire_sp(p_member uuid default null) returns integer
 language plpgsql security definer set search_path='' as $$
declare target uuid; amount integer; total integer:=0; today date:=(now() at time zone 'Asia/Seoul')::date;
begin
 for target in select m.id from public.members m where (p_member is null or m.id=p_member)
  and exists(select from ocean51_history_20261213.free_sp g where g.member_id=m.id and g.valid_until<today and g.remaining>0)
  order by m.id for update
 loop
   select coalesce(sum(remaining),0) into amount from ocean51_history_20261213.free_sp
     where member_id=target and valid_until<today;
   if amount>0 then
     update public.members set service_pass=service_pass-amount where id=target and service_pass>=amount;
     if not found then raise exception 'SP balance mismatch'; end if;
     total:=total+amount;
   end if;
 end loop;
 return total;
end $$;
revoke all on all functions in schema ocean51_history_20261213 from public,anon,authenticated,service_role;

create function public.o51_end_course(p_id uuid,p_end date) returns public.members
 language plpgsql security definer set search_path='' as $$
declare m public.members;
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 select * into strict m from public.members where id=p_id for update;
 if p_end is null or not isfinite(p_end) or p_end>(now() at time zone 'Asia/Seoul')::date
    or p_end<m.joined_at or p_end<=m.course_ended_on then raise exception '강습 종료일을 확인해 주세요.'; end if;
 update ocean51_history_20261213.free_sp set valid_until=(p_end+interval '3 months')::date
   where member_id=m.id and issued_on<=p_end and valid_until is null;
 update public.members set course_ended_on=p_end where id=m.id;
 perform ocean51_history_20261213.expire_sp(m.id);
 select * into strict m from public.members where id=p_id;
 return m;
end $$;

create function public.o51_finish_lesson(p_id uuid,p_result text) returns public.bookings
 language plpgsql security definer set search_path='' as $$
declare b public.bookings; m public.members; today date:=(now() at time zone 'Asia/Seoul')::date;
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 select * into strict b from public.bookings where id=p_id and status='approved' and op_spent=1
    and category in ('freediving','scuba','hybrid') for update;
 if p_result is null or p_result not in ('attended','no_show') or b.booking_date::date>today
    or (p_result='no_show' and b.booking_date::date=today) then raise exception '강습 날짜와 출석 상태를 확인해 주세요.'; end if;
 if p_result='no_show' then
   select * into strict m from public.members where id=b.member_id and auth_user_id=b.auth_user_id for update;
   perform ocean51_history_20261213.expire_sp(m.id);
   -- With insufficient SP the reserved OP covers the entire fee.
   update public.members set ocean_pass=ocean_pass+1, service_pass=service_pass-2
     where id=m.id and service_pass>=2;
 end if;
 update public.bookings set status='done',lesson_result=p_result where id=b.id returning * into strict b;
 return b;
end $$;


create or replace function public.o51_profile_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
  if auth.uid() is null or new.auth_user_id is distinct from auth.uid() then
   raise exception 'Member mismatch';
  end if;
  if tg_op='INSERT' then
   new.course_ended_on:=null; new.email:=nullif(auth.jwt()->>'email','');
   new.ocean_pass:=0; new.service_pass:=2; new.granted_courses:='[]'::jsonb;
   new.grade:='associate'; new.joined_at:=current_date;
  else
   if old.auth_user_id is distinct from auth.uid() then raise exception 'Member mismatch'; end if;
   new.course_ended_on:=old.course_ended_on; new.id:=old.id; new.email:=old.email; new.joined_at:=old.joined_at; new.created_at:=old.created_at;
   new.ocean_pass:=old.ocean_pass; new.service_pass:=old.service_pass;
   new.grade:=old.grade; new.granted_courses:=old.granted_courses;
   if nullif(trim(new.nickname),'') is null then new.nickname:=old.nickname; new.name:=old.name; end if;
  end if;
 end if;
 return new;
end $$;

create or replace function public.o51_set_grade(p_id uuid,p_grade text) returns public.members
 language plpgsql security definer set search_path='' as $$
declare m public.members;
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 if p_grade is null or p_grade not in ('regular','associate') then raise exception '회원 등급을 확인해 주세요.'; end if;
 update public.members set grade=p_grade
 where id=p_id returning * into strict m;
 return m;
end $$;

create or replace function public.join_training_atomic(p_training_id uuid,p_participant_name text,p_custom_title text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare tr public.trainings; m public.members; b public.bookings; cost integer; grant_id uuid;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
 select * into strict tr from public.trainings where id=p_training_id for update;
 if tr.is_open is not true or tr.training_date < (now() at time zone 'Asia/Seoul')::date
    or (not tr.unlimited and (tr.capacity is null or tr.enrolled>=tr.capacity))
 then raise exception '마감된 트레이닝입니다.'; end if;
 select * into strict m from public.members where auth_user_id=auth.uid() for update;
 perform ocean51_history_20261213.expire_sp(m.id);
 select * into strict m from public.members where id=m.id;
 if m.grade is null then raise exception '회원 등급 확인이 필요합니다.'; end if;
 cost:=case when m.grade='regular' then 0 else 1 end;
 if m.service_pass<cost then raise exception 'SP가 부족합니다.'; end if;
 if cost=1 then
   select id into grant_id from ocean51_history_20261213.free_sp where member_id=m.id and remaining>0
     order by valid_until nulls last,issued_on,id limit 1;
 end if;
 insert into public.bookings(member_id,auth_user_id,training_id,booking_date,applicant_name,category,custom_title,
   is_special,slot_id,venue_id,people_count,op_spent,status,consult_required,training_sp,training_grant)
 values(m.id,auth.uid(),tr.id,to_char(tr.training_date,'YYYY-MM-DD'),coalesce(nullif(m.nickname,''),m.name,'회원'),
   'training',coalesce(nullif(p_custom_title,''),tr.title),true,'slot-1',tr.venue_id,1,0,'approved',false,cost,grant_id) returning * into b;
 if cost>0 then
  update public.members set service_pass=service_pass-cost where id=m.id returning * into strict m;
 end if;
 -- Participant identities stay in RLS-protected bookings, not the public roster.
 update public.trainings set enrolled=enrolled+1 where id=tr.id returning * into strict tr;
 return jsonb_build_object('training',tr,'booking',b,'member',m);
end $$;

create or replace function public.cancel_training_atomic(p_training_id uuid,p_participant_name text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare tr public.trainings; who text; pos integer; b public.bookings; m public.members;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
 select * into strict tr from public.trainings where id=p_training_id for update;
 if tr.training_date < (now() at time zone 'Asia/Seoul')::date then raise exception '지난 일정은 취소할 수 없습니다.'; end if;
 select * into strict m from public.members where auth_user_id=auth.uid() for update;
 delete from public.bookings where category='training' and status in ('approved','pending')
   and training_id=tr.id and auth_user_id=auth.uid() returning * into strict b;
 who:=b.applicant_name;
 if b.training_grant is not null then
   update ocean51_history_20261213.free_sp set remaining=remaining+1 where id=b.training_grant and member_id=m.id;
   if not found then raise exception 'Missing SP grant'; end if;
 end if;
 if b.training_sp=1 then
   update public.members set service_pass=service_pass+1
   where id=b.member_id and auth_user_id=auth.uid() returning * into strict m;
   perform ocean51_history_20261213.expire_sp(m.id);
   select * into strict m from public.members where id=m.id;
 end if;
 select (i-1)::integer into pos from jsonb_array_elements_text(tr.participants) with ordinality a(n,i)
   where n=who order by i limit 1;
 update public.trainings set enrolled=enrolled-1,
   participants=case when pos is null then participants else participants-pos end
   where id=tr.id returning * into strict tr;
 return jsonb_build_object('training',tr,'member',m,'refunded_sp',b.training_sp);
end $$;

create or replace function public.o51_lesson_slots() returns table(day text,slot text,state text)
 language sql stable security definer set search_path='' as $$
 select booking_date,slot_id,status from public.bookings
 where category in ('freediving','scuba','hybrid') and status in ('pending','approved')
 and booking_date>=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')
 order by booking_date,slot_id
$$;

create or replace function public.apply_lesson_rule_atomic(p_booking_id uuid,p_mode_type text,p_change_date text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.bookings; m public.members; today date:=(now() at time zone 'Asia/Seoul')::date;
 due integer; used_sp integer; used_op integer;
begin
 if auth.uid() is null or p_change_date is not null then raise exception '취소 요청을 확인해 주세요.'; end if;
 select * into strict b from public.bookings where id=p_booking_id and auth_user_id=auth.uid()
  and category in ('freediving','scuba','hybrid') and status='approved' and op_spent=1 for update;
 if b.booking_date::date<today or p_mode_type is distinct from
    (case when b.booking_date::date=today then 'sameDay' else 'simple' end) then
  raise exception '취소 날짜와 규정을 다시 확인해 주세요.';
 end if;
 select * into strict m from public.members where id=b.member_id and auth_user_id=auth.uid() for update;
 perform ocean51_history_20261213.expire_sp(m.id);
 select * into strict m from public.members where id=m.id;
 due:=case when p_mode_type='sameDay' then 2 else 1 end;
 used_sp:=case when m.service_pass>=due then due else 0 end; used_op:=case when used_sp=0 then 1 else 0 end;
 if m.ocean_pass+b.op_spent<used_op then raise exception '잔여 패스가 부족합니다.'; end if;
 update public.members set ocean_pass=ocean_pass+b.op_spent-used_op,service_pass=service_pass-used_sp
 where id=m.id returning * into strict m;
 update public.bookings set status='declined' where id=b.id returning * into strict b;
 return jsonb_build_object('member',m,'booking',b,'refunded_op',b.op_spent,'used_sp',used_sp,'used_op',used_op);
end $$;


-- A move and its fee are a single transaction. Conflicts roll back the original cancellation.
create function public.o51_move_lesson(p_id uuid,p_day date,p_slot text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare b public.bookings; m public.members; fee jsonb; title text;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
 select * into strict b from public.bookings where id=p_id and auth_user_id=auth.uid() and status='approved'
  and category in ('freediving','scuba','hybrid') and op_spent=1 for update;
 if p_day is null or not isfinite(p_day) or p_day<=(now() at time zone 'Asia/Seoul')::date or p_slot is null
    or p_slot not in ('slot-1','slot-2','slot-3') or (p_day=b.booking_date::date and p_slot=b.slot_id)
 then raise exception '변경할 날짜와 시간대를 확인해 주세요.'; end if;
 fee:=public.apply_lesson_rule_atomic(p_id,'simple',null);
 update public.members set ocean_pass=ocean_pass-1 where id=b.member_id and auth_user_id=auth.uid() and ocean_pass>=1 returning * into m;
 if not found then raise exception '변경 수수료와 새 예약에 필요한 패스가 부족합니다.'; end if;
 title:='[강습 신청] '||case p_slot when 'slot-1' then '1부 · 10:00 ~ 13:00' when 'slot-2' then '2부 · 14:00 ~ 17:00' else '3부: 저녁 시간대(상담필수)' end||' · 1 OP 사용';
 insert into public.bookings(member_id,auth_user_id,booking_date,category,slot_id,status,applicant_name,op_spent,people_count,custom_title,is_special,venue_id,consult_required)
 values(m.id,auth.uid(),to_char(p_day,'YYYY-MM-DD'),b.category,p_slot,'pending',b.applicant_name,1,1,title,b.is_special,b.venue_id,p_slot='slot-3') returning * into strict b;
 return fee||jsonb_build_object('member',m,'booking',b);
end $$;
revoke execute on function public.o51_finish_lesson(uuid,text),public.o51_end_course(uuid,date),public.o51_move_lesson(uuid,date,text) from public,anon;
grant execute on function public.o51_finish_lesson(uuid,text),public.o51_end_course(uuid,date),public.o51_move_lesson(uuid,date,text) to authenticated;

revoke execute on function public.o51_lesson_slots() from public;
grant execute on function public.o51_lesson_slots() to anon,authenticated;
do $$
declare f regprocedure; n integer:=0;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('o51_finish_lesson','o51_end_course','o51_move_lesson','o51_set_grade','join_training_atomic','cancel_training_atomic','apply_lesson_rule_atomic')
 loop
  n:=n+1;
  if has_function_privilege('anon',f,'execute') or not has_function_privilege('authenticated',f,'execute')
  then raise exception 'Unexpected RPC grants'; end if;
 end loop;
 if n<>7 or (select count(*) from ocean51_history_20261213.before_v3)<>5
  or not has_function_privilege('anon','public.o51_lesson_slots()','execute')
  or exists(table o51_v3_balances except select id,grade,ocean_pass,service_pass,granted_courses from public.members)
  or exists(table o51_v3_reservations except select id,status,booking_date,slot_id from public.bookings)
  or exists(select day,slot from public.o51_closures() except select day,slot from public.o51_lesson_slots())
 then raise exception 'v3 baseline mismatch'; end if;
end $$;
notify pgrst,'reload schema';
select 'O51_V3_CHECKED' as migration,(select count(*) from o51_v3_balances) as preserved_members,
 (select count(*) from o51_v3_reservations) as preserved_bookings;
commit;
