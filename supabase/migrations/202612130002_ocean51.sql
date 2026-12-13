-- THE OCEAN 51 v2. Requires the applied v1. Run once as project owner.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '25s';

create table ocean51_history_20261213.before_v2 as
 select oid::regprocedure::text as signature, pg_get_functiondef(oid) as definition
 from pg_proc where pronamespace='public'::regnamespace and proname in
 ('join_training_atomic','cancel_training_atomic','adjust_member_passes_atomic','apply_lesson_rule_atomic');
alter table ocean51_history_20261213.before_v2 enable row level security;
revoke all on ocean51_history_20261213.before_v2 from public, anon, authenticated, service_role;

alter table public.tours add column recruitment_notice text, add column deposit_label text, add column total_fee_label text;
alter table public.tours add constraint o51_tour_capacity check (unlimited or (capacity is not null and enrolled<=capacity)) not valid;
alter table public.trainings add constraint o51_training_capacity check (unlimited or (capacity is not null and enrolled<=capacity)) not valid;
alter table public.dive_logs add constraint o51_record_check check (
  auth_user_id is not null and log_date is not null and
  (log_type='scuba' or (log_type='freediving' and stat_key is not null and stat_value is not null and stat_value>0 and stat_value::text not in ('NaN','Infinity')))
) not valid;

-- Prevent new orphan reservations. Do not rewrite historical rows.
alter table public.bookings add constraint o51_training_ref foreign key(training_id) references public.trainings(id) not valid;
alter table public.bookings add constraint o51_tour_ref foreign key(tour_id) references public.tours(id) not valid;

-- One private class per slot. This index also arbitrates concurrent requests.
create unique index o51_private_slot on public.bookings(booking_date,slot_id)
 where category in ('freediving','scuba','hybrid') and status in ('pending','approved');
create function public.o51_closures() returns table(day text,slot text)
 language sql stable security definer set search_path='' as $$
 select booking_date,slot_id from public.bookings
 where category in ('freediving','scuba','hybrid') and status in ('pending','approved')
 and booking_date>=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')
 order by booking_date,slot_id
$$;
grant execute on function public.o51_closures() to anon,authenticated;

create function public.o51_validate_schedule() returns trigger
 language plpgsql security definer set search_path='' as $$
declare d date; today date:=(now() at time zone 'Asia/Seoul')::date; t public.tours;
begin
 if new.booking_date is null or new.booking_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception '날짜를 확인해 주세요.'; end if;
 d:=new.booking_date::date;
 if d<today then raise exception '지난 날짜는 예약할 수 없습니다.'; end if;
 if new.category in ('freediving','scuba','hybrid') then
   if new.slot_id is null or new.slot_id not in ('slot-1','slot-2','slot-3') or new.people_count is distinct from 1 then
     raise exception '강습 시간과 인원을 확인해 주세요.';
   end if;
   if exists(select from public.tours where status='published'
     and d between replace(substring(period from '[0-9]{4}[.-][0-9]{1,2}[.-][0-9]{1,2}'),'.','-')::date
       and replace(substring(regexp_replace(period,'^.*~','') from '[0-9]{4}[.-][0-9]{1,2}[.-][0-9]{1,2}'),'.','-')::date)
   then raise exception '투어 기간에는 강습이 마감됩니다.'; end if;
 elsif new.category='tour' then
   select * into strict t from public.tours where id=new.tour_id for update;
   if d is distinct from replace(substring(t.period from '[0-9]{4}[.-][0-9]{1,2}[.-][0-9]{1,2}'),'.','-')::date
    then raise exception '투어 시작일을 확인해 주세요.'; end if;
 end if;
 return new;
end $$;
create trigger o51_validate_schedule before insert on public.bookings for each row execute function public.o51_validate_schedule();

-- Guest inquiries must not impersonate a member or supply a staff reply.
create function public.o51_inquiry() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
   new.auth_user_id:=auth.uid(); new.user_email:=auth.jwt()->>'email';
   new.is_guest:=auth.uid() is null; new.status:='pending'; new.admin_reply:='';
   if nullif(trim(new.analog_text),'') is null or length(new.analog_text)>4000 then
     raise exception '상담 내용을 1~4000자로 입력해 주세요.'; end if;
 end if;
 return new;
end $$;
create trigger o51_inquiry before insert on public.consultations for each row execute function public.o51_inquiry();

create function public.o51_set_grade(p_id uuid,p_grade text) returns public.members
 language plpgsql security definer set search_path='' as $$
declare m public.members;
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 if p_grade is null or p_grade not in ('regular','associate') then raise exception '회원 등급을 확인해 주세요.'; end if;
 update public.members set grade=p_grade,
   service_pass=case when grade is distinct from p_grade and p_grade='associate' and service_pass=0 then 4 else service_pass end
 where id=p_id returning * into strict m;
 return m;
end $$;

create or replace function public.adjust_member_passes_atomic(p_member_id text,p_delta_op integer default 0,
 p_delta_sp integer default 0,p_course_note text default null) returns public.members
 language plpgsql security definer set search_path='' as $$
declare m public.members; note text:=nullif(trim(p_course_note),'');
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 if p_delta_op is null or p_delta_sp is null then raise exception '변경 수량을 확인해 주세요.'; end if;
 update public.members set ocean_pass=ocean_pass+p_delta_op,service_pass=service_pass+p_delta_sp,
   grade=case when note is not null then 'regular' else grade end,
   granted_courses=case when note is not null then coalesce(granted_courses,'[]'::jsonb)||jsonb_build_array(note) else granted_courses end
 where id=p_member_id::uuid and ocean_pass+p_delta_op>=0 and service_pass+p_delta_sp>=0 returning * into m;
 if not found then raise exception '회원 또는 잔여 패스를 확인해 주세요.'; end if;
 return m;
end $$;

-- Lock the session and member; an insert failure rolls back the debit and the seat.
create or replace function public.join_training_atomic(p_training_id uuid,p_participant_name text,p_custom_title text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare tr public.trainings; m public.members; b public.bookings; cost integer;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
 select * into strict tr from public.trainings where id=p_training_id for update;
 if tr.is_open is not true or tr.training_date < (now() at time zone 'Asia/Seoul')::date
    or (not tr.unlimited and (tr.capacity is null or tr.enrolled>=tr.capacity))
 then raise exception '마감된 트레이닝입니다.'; end if;
 select * into strict m from public.members where auth_user_id=auth.uid() for update;
 cost:=case when m.grade='regular' then 0 else 1 end;
 if m.service_pass<cost then raise exception 'SP가 부족합니다.'; end if;
 insert into public.bookings(member_id,auth_user_id,training_id,booking_date,applicant_name,category,custom_title,
   is_special,slot_id,venue_id,people_count,op_spent,status,consult_required)
 values(m.id,auth.uid(),tr.id,to_char(tr.training_date,'YYYY-MM-DD'),coalesce(nullif(m.nickname,''),m.name,'회원'),
   'training',coalesce(nullif(p_custom_title,''),tr.title),true,'slot-1',tr.venue_id,1,0,'approved',false) returning * into b;
 if cost>0 then
  update public.members set service_pass=service_pass-cost where id=m.id returning * into strict m;
 end if;
 -- Participant identities stay in RLS-protected bookings, not the public roster.
 update public.trainings set enrolled=enrolled+1 where id=tr.id returning * into strict tr;
 return jsonb_build_object('training',tr,'booking',b,'member',m);
end $$;
create or replace function public.cancel_training_atomic(p_training_id uuid,p_participant_name text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare tr public.trainings; who text; pos integer;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
 select * into strict tr from public.trainings where id=p_training_id for update;
 delete from public.bookings where category='training' and status in ('approved','pending')
   and training_id=tr.id and auth_user_id=auth.uid() returning applicant_name into strict who;
 select (i-1)::integer into pos from jsonb_array_elements_text(tr.participants) with ordinality a(n,i)
   where n=who order by i limit 1;
 update public.trainings set enrolled=enrolled-1,
   participants=case when pos is null then participants else participants-pos end
   where id=tr.id returning * into strict tr;
 return jsonb_build_object('training',tr);
end $$;

-- Use the existing SP-first fee schedule. The client cannot choose a cheaper date.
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
 due:=case when p_mode_type='sameDay' then 2 else 1 end;
 used_sp:=least(due,m.service_pass); used_op:=due-used_sp;
 if m.ocean_pass+b.op_spent<used_op then raise exception '잔여 패스가 부족합니다.'; end if;
 update public.members set ocean_pass=ocean_pass+b.op_spent-used_op,service_pass=service_pass-used_sp
 where id=m.id returning * into strict m;
 update public.bookings set status='declined' where id=b.id returning * into strict b;
 return jsonb_build_object('member',m,'booking',b,'refunded_op',b.op_spent,'used_sp',used_sp,'used_op',used_op);
end $$;

-- Preserve an owner-scoped ledger. No balance mutation is exposed by this table.
create table public.o51_pass_history(
 id uuid primary key default gen_random_uuid(), auth_user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(), op_delta integer not null, sp_delta integer not null,
 op_balance integer not null, sp_balance integer not null
);
alter table public.o51_pass_history enable row level security;
revoke all on public.o51_pass_history from public,anon,authenticated;
grant select on public.o51_pass_history to authenticated;
create policy o51_history_read on public.o51_pass_history for select to authenticated using(auth_user_id=(select auth.uid()));
create index o51_history_by_user on public.o51_pass_history(auth_user_id,created_at desc);
create function public.o51_record_balance() returns trigger language plpgsql security definer set search_path='' as $$
declare op integer:=0; sp integer:=0;
begin
 if new.auth_user_id is null then return null; end if;
 if tg_op='UPDATE' then
  op:=old.ocean_pass; sp:=old.service_pass;
  if op=new.ocean_pass and sp=new.service_pass then return null; end if;
 end if;
 insert into public.o51_pass_history(auth_user_id,op_delta,sp_delta,op_balance,sp_balance)
 values(new.auth_user_id,new.ocean_pass-op,new.service_pass-sp,new.ocean_pass,new.service_pass);
 return null;
end $$;
create trigger o51_record_balance after insert or update on public.members for each row execute function public.o51_record_balance();

do $$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and
 proname in ('o51_set_grade','adjust_member_passes_atomic','approve_charge_request_atomic','request_lesson_booking_atomic',
  'cancel_pending_lesson_atomic','apply_lesson_rule_atomic','join_training_atomic','cancel_training_atomic')
 loop
   execute format('revoke execute on function %s from public, anon',f);
   execute format('grant execute on function %s to authenticated',f);
 end loop;
 if (select count(*) from ocean51_history_20261213.before_v2)<>4 then raise exception 'Check RPC baseline'; end if;
end $$;
notify pgrst,'reload schema';
select 'O51_V2_READY' as result;
commit;
