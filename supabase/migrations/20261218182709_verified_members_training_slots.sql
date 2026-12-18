-- Keep the public availability response anonymous and free of member details.
create schema if not exists o51_schedule;
revoke all on schema o51_schedule from public,anon,authenticated;

create function o51_schedule.minutes(label text) returns integer
language plpgsql immutable strict set search_path='' as $$
declare
  parts text[]:=regexp_match(trim(label),'^(오전|오후|AM|PM)?\s*([0-9]{1,2})\s*[:시]?\s*([0-9]{1,2})?', 'i');
  h integer:=parts[2]::integer;
  m integer:=coalesce(parts[3]::integer,0);
begin
  if h is null or h>=24 or m>=60 then return null; end if;
  if parts[1] is not null then
    if h not between 1 and 12 then return null; end if;
    h:=h%12+case when upper(parts[1]) in ('오후','PM') then 12 else 0 end;
  end if;
  return h*60+m;
end $$;

create function o51_schedule.blocked(label text) returns setof text
language sql immutable set search_path='' as $$
  with parts as (select regexp_split_to_array(label,'[~–-]') p),
  times as (select o51_schedule.minutes(p[1]) a,o51_schedule.minutes(p[2]) b from parts)
  select slot from times cross join (values ('slot-1',600,780),('slot-2',840,1020),('slot-3',1020,1440)) slots(slot,lo,hi)
  where a<hi and greatest(a+1,b)>lo
$$;

create or replace function public.o51_lesson_slots()
returns table(day text,slot text,state text)
language sql stable security definer set search_path='' as $$
  select distinct on (d,s) d,s,st from (
    select booking_date d,slot_id s,status st,0 priority from public.bookings
    where category in ('freediving','scuba','hybrid') and status in ('pending','approved')
      and booking_date>=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')
    union all
    select t.training_date::text,x.slot,'training',1 from public.trainings t
      cross join lateral o51_schedule.blocked(t.time_label) x(slot)
    where t.training_date>=(now() at time zone 'Asia/Seoul')::date
  ) states order by d,s,priority
$$;

-- Serialize checks in both directions. Closing registration does not cancel a training.
create function o51_schedule.guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='trainings' then
    if o51_schedule.minutes(new.time_label) is null then raise exception '트레이닝 시작 시간을 확인해 주세요.'; end if;
    perform pg_advisory_xact_lock(51051,hashtext(new.training_date::text));
    if exists(select from public.bookings b where b.booking_date=new.training_date::text
      and b.category in ('freediving','scuba','hybrid') and b.status in ('pending','approved')
      and b.slot_id in (select o51_schedule.blocked(new.time_label))) then
      raise exception '같은 시간대에 신청 또는 승인된 강습이 있습니다.';
    end if;
  elsif new.category in ('freediving','scuba','hybrid') and new.status in ('pending','approved') then
    perform pg_advisory_xact_lock(51051,hashtext(new.booking_date));
    if exists(select from public.trainings t where t.training_date=new.booking_date::date
      and new.slot_id in (select o51_schedule.blocked(t.time_label))) then
      raise exception '정기 트레이닝 시간에는 강습을 예약할 수 없습니다.';
    end if;
  end if;
  return new;
end $$;
create trigger o51_training_time before insert or update of training_date,time_label on public.trainings
  for each row execute function o51_schedule.guard();
create trigger o51_lesson_time before insert or update of booking_date,slot_id,category on public.bookings
  for each row execute function o51_schedule.guard();

-- Only authenticated requests are subject to this extra check. Preserve backend jobs and guest consultation.
create function o51_schedule.verified_member() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if uid is not null and not exists(select from auth.users u where u.id=uid and u.email_confirmed_at is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then
    raise exception '이메일 인증을 완료해 주세요.' using errcode='42501';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger o51_check_member before insert or update or delete on public.members
  for each row execute function o51_schedule.verified_member();
create trigger o51_check_booking before insert or update or delete on public.bookings
  for each row execute function o51_schedule.verified_member();
create trigger o51_check_charge before insert or update on public.charge_requests
  for each row execute function o51_schedule.verified_member();
revoke all on all functions in schema o51_schedule from public,anon,authenticated;
