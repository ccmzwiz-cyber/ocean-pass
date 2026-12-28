-- 관리자가 날짜·시간대별로 강습 예약을 마감하거나 다시 연다.
create table public.o51_slot_closures (
  day date not null,
  slot text not null check (slot in ('slot-1','slot-2','slot-3')),
  created_at timestamptz not null default now(),
  primary key (day,slot)
);
alter table public.o51_slot_closures enable row level security;
revoke all on public.o51_slot_closures from public, anon, authenticated;

-- 공개 일정에는 마감 여부만 더한다. 신청·승인된 강습과 트레이닝 표시가 우선한다.
create or replace function public.o51_lesson_slots()
returns table(day text, slot text, state text)
language sql stable security definer set search_path to '' as $$
  select distinct on (d,s) d,s,st from (
    select booking_date d,slot_id s,status st,0 priority from public.bookings
    where category in ('freediving','scuba','hybrid') and status in ('pending','approved')
      and booking_date>=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')
    union all
    select t.training_date::text,x.slot,'training',1 from public.trainings t
      cross join lateral o51_schedule.blocked(t.time_label) x(slot)
    where t.training_date>=(now() at time zone 'Asia/Seoul')::date
    union all
    select c.day::text,c.slot,'closed',2 from public.o51_slot_closures c
    where c.day>=(now() at time zone 'Asia/Seoul')::date
  ) states order by d,s,priority
$$;

create function public.o51_set_slots_closed(p_day date, p_slots text[], p_closed boolean) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null or public.is_ocean51_admin() is not true then
    raise exception '관리자 전용입니다.' using errcode='42501';
  end if;
  if p_day is null or not isfinite(p_day) or p_day<(now() at time zone 'Asia/Seoul')::date
    or p_closed is null or coalesce(cardinality(p_slots),0)=0
    or not p_slots <@ array['slot-1','slot-2','slot-3'] then
    raise exception '마감할 날짜와 시간대를 확인해 주세요.';
  end if;
  -- 예약 신청과 같은 잠금을 써서 동시에 들어온 신청과 엇갈리지 않게 한다.
  perform pg_advisory_xact_lock(51051,hashtext(p_day::text));
  if p_closed then
    insert into public.o51_slot_closures(day,slot) select p_day,unnest(p_slots) on conflict do nothing;
  else
    delete from public.o51_slot_closures c where c.day=p_day and c.slot=any(p_slots);
  end if;
end $$;
revoke all on function public.o51_set_slots_closed(date,text[],boolean) from public, anon;
grant execute on function public.o51_set_slots_closed(date,text[],boolean) to authenticated;

-- 새 신청과 일정 변경만 막는다. 이미 접수된 신청의 승인·취소에는 영향이 없다.
create function o51_schedule.reject_closed() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if new.category in ('freediving','scuba','hybrid') then
    perform pg_advisory_xact_lock(51051,hashtext(new.booking_date));
    if exists(select from public.o51_slot_closures c where c.day::text=new.booking_date and c.slot=new.slot_id) then
      raise exception '예약이 마감된 시간대입니다. 다른 시간을 선택해 주세요.';
    end if;
  end if;
  return new;
end $$;
revoke all on function o51_schedule.reject_closed() from public, anon, authenticated;
create trigger o51_slot_closed before insert on public.bookings
  for each row execute function o51_schedule.reject_closed();
notify pgrst, 'reload schema';
