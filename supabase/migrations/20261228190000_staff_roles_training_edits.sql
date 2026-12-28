-- 회원 분류: 준회원 > 정회원 > 매니저 > 부운영자 > 관리자.
-- is_ocean51_admin()은 지금처럼 매니저 이상(운영진)을 뜻한다. 패스 지급은 부운영자부터 할 수 있다.
alter table public.o51_managers add column role text not null default 'manager' check (role in ('manager','deputy'));

create function public.o51_staff_role() returns text
language sql stable security definer set search_path to '' as $$
  select case when auth.uid() is null then null
    when public.o51_original_admin() is true then 'admin'
    else (select d.role from public.o51_managers d join public.members m on m.id=d.member_id
      where d.user_id=auth.uid() and m.auth_user_id=d.user_id) end
$$;
create function public.o51_can_grant() returns boolean
language sql stable security definer set search_path to '' as $$
  select coalesce(public.o51_staff_role() in ('admin','deputy'),false)
$$;
create function public.o51_staff_roles() returns jsonb
language sql stable security definer set search_path to '' as $$
  select case when public.o51_can_grant()
    then (select coalesce(jsonb_object_agg(member_id,role),'{}'::jsonb) from public.o51_managers) end
$$;

create function public.o51_set_rank(p_id uuid, p_rank text) returns public.members
language plpgsql security definer set search_path to '' as $$
declare m public.members;
begin
  if auth.uid() is null or public.o51_original_admin() is not true then
    raise exception '관리자만 지정할 수 있습니다.' using errcode='42501';
  end if;
  select * into strict m from public.members where id=p_id for update;
  if m.auth_user_id is null or m.auth_user_id=auth.uid()
    or p_rank is null or p_rank not in ('associate','regular','manager','deputy') then
    raise exception '대상 계정과 회원 분류를 확인해 주세요.';
  end if;
  if p_rank in ('manager','deputy') then
    insert into public.o51_managers(member_id,user_id,role) values(m.id,m.auth_user_id,p_rank)
      on conflict (member_id) do update set role=excluded.role;
  else
    delete from public.o51_managers where member_id=m.id;
  end if;
  update public.members set grade=case when p_rank='associate' then 'associate' else 'regular' end
    where id=m.id returning * into strict m;
  return m;
end $$;

create or replace function public.o51_set_grade(p_id uuid, p_grade text) returns public.members
language plpgsql security definer set search_path to '' as $$
declare m public.members;
begin
  if auth.uid() is null or public.o51_can_grant() is not true then raise exception '부운영자 이상 관리자 전용입니다.'; end if;
  if p_grade is null or p_grade not in ('regular','associate') then raise exception '회원 등급을 확인해 주세요.'; end if;
  if public.o51_original_admin() is not true and exists(select from public.o51_managers where member_id=p_id) then
    raise exception '운영진의 분류는 관리자만 바꿀 수 있습니다.';
  end if;
  update public.members set grade=p_grade where id=p_id returning * into strict m;
  return m;
end $$;

-- 차감은 매니저부터, 지급과 코스 등록은 부운영자부터.
create or replace function public.adjust_member_passes_atomic(p_member_id text, p_delta_op integer default 0, p_delta_sp integer default 0, p_course_note text default null)
returns public.members language plpgsql security definer set search_path to '' as $$
declare m public.members; note text:=nullif(trim(p_course_note),'');
begin
 if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if;
 if p_delta_op is null or p_delta_sp is null then raise exception '변경 수량을 확인해 주세요.'; end if;
 if (p_delta_op>0 or p_delta_sp>0 or note is not null) and public.o51_can_grant() is not true then
   raise exception '패스 지급은 부운영자 이상 관리자만 할 수 있습니다.'; end if;
 update public.members set ocean_pass=ocean_pass+p_delta_op,service_pass=service_pass+p_delta_sp,
   grade=case when note is not null then 'regular' else grade end,
   granted_courses=case when note is not null then coalesce(granted_courses,'[]'::jsonb)||jsonb_build_array(note) else granted_courses end
 where id=p_member_id::uuid and ocean_pass+p_delta_op>=0 and service_pass+p_delta_sp>=0 returning * into m;
 if not found then raise exception '회원 또는 잔여 패스를 확인해 주세요.'; end if;
 return m;
end $$;

-- 충전 승인·반려와 강습 종료일 등록도 부운영자부터. 배포된 정의에서 권한 검사만 바꾼다.
do $$
declare f text; def text;
begin
  foreach f in array array['public.approve_charge_request_atomic(uuid)','public.o51_end_course(uuid,date)','public.o51_charge_guard()'] loop
    def:=pg_get_functiondef(f::regprocedure);
    if position('public.is_ocean51_admin() is not true' in def)=0 then raise exception 'Unexpected definition: %',f; end if;
    execute replace(def,'public.is_ocean51_admin() is not true','public.o51_can_grant() is not true');
  end loop;
end $$;

revoke all on function public.o51_staff_role(), public.o51_can_grant(), public.o51_staff_roles(), public.o51_set_rank(uuid,text) from public, anon;
grant execute on function public.o51_staff_role(), public.o51_can_grant(), public.o51_staff_roles(), public.o51_set_rank(uuid,text) to authenticated;

-- 트레이닝을 수정하면 참가자의 예약 날짜·장소·제목·시작 시간도 함께 바뀐다.
create function o51_schedule.training_clock(label text) returns time
language sql immutable set search_path to '' as $$
  select make_time(v/60,v%60,0) from (select o51_schedule.minutes(label) v) t where v is not null
$$;
create function o51_schedule.sync_training() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  update public.bookings set booking_date=to_char(new.training_date,'YYYY-MM-DD'),venue_id=new.venue_id,
    custom_title=new.title,lesson_time=o51_schedule.training_clock(new.time_label)
  where training_id=new.id and category='training' and status in ('approved','pending');
  return null;
end $$;
create trigger o51_training_sync after update of training_date,time_label,venue_id,title on public.trainings
  for each row when ((old.training_date,old.time_label,old.venue_id,old.title) is distinct from (new.training_date,new.time_label,new.venue_id,new.title))
  execute function o51_schedule.sync_training();
create function o51_schedule.training_time() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  select o51_schedule.training_clock(t.time_label) into new.lesson_time from public.trainings t where t.id=new.training_id;
  return new;
end $$;
create trigger o51_training_clock before insert on public.bookings
  for each row when (new.category='training') execute function o51_schedule.training_time();
revoke all on function o51_schedule.training_clock(text), o51_schedule.sync_training(), o51_schedule.training_time() from public, anon, authenticated;

-- 투어 모집 마감/재개. 마감해도 투어 기간의 강습은 계속 막힌다.
alter table public.tours add column is_open boolean not null default true;
do $$
declare def text:=pg_get_functiondef('public.o51_booking_effect()'::regprocedure);
begin
  if position('status=''published'' and (unlimited' in def)=0 then raise exception 'Unexpected definition: o51_booking_effect'; end if;
  execute replace(def,'status=''published'' and (unlimited','status=''published'' and is_open and (unlimited');
end $$;

-- 사진첩: 제목 없이도 올릴 수 있다.
alter table public.o51_action alter column title set default '';
alter table public.o51_action drop constraint o51_action_title_check;
alter table public.o51_action add constraint o51_action_title_check check (length(title)<=90);

notify pgrst, 'reload schema';
