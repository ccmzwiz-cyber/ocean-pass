-- 가구: 승인된 바이어만 보는 공장가와 메인 화면 사진 설정.
-- 2026-12-30 운영 DB에 적용했다. 다시 실행하지 않는다. 공장가 숫자는 저장소에 적지 않는다(공개 저장소).
create table public.o51_furniture_buyer (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  company text not null check (char_length(btrim(company)) between 1 and 80),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.o51_furniture_buyer enable row level security;
revoke all on public.o51_furniture_buyer from anon, authenticated;
-- 신청자는 회사명만 쓸 수 있다. approved는 정책이 매니저 이상으로 제한한다.
grant select, delete on public.o51_furniture_buyer to authenticated;
grant insert (company) on public.o51_furniture_buyer to authenticated;
grant update (approved) on public.o51_furniture_buyer to authenticated;
create policy buyer_read on public.o51_furniture_buyer for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_ocean51_admin()));
create policy buyer_apply on public.o51_furniture_buyer for insert to authenticated
  with check (user_id = (select auth.uid()) and not approved);
create policy buyer_approve on public.o51_furniture_buyer for update to authenticated
  using ((select public.is_ocean51_admin())) with check ((select public.is_ocean51_admin()));
create policy buyer_leave on public.o51_furniture_buyer for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_ocean51_admin()));

create table public.o51_furniture_cost (
  code text primary key references public.o51_furniture(code) on update cascade on delete cascade,
  usd numeric(10,2) not null check (usd > 0),
  updated_at timestamptz not null default now()
);
alter table public.o51_furniture_cost enable row level security;
revoke all on public.o51_furniture_cost from anon, authenticated;
grant select, insert, update, delete on public.o51_furniture_cost to authenticated;
create policy cost_read on public.o51_furniture_cost for select to authenticated
  using ((select exists (select 1 from public.o51_furniture_buyer b where b.user_id = (select auth.uid()) and b.approved)) or (select public.is_ocean51_admin()));
create policy cost_insert on public.o51_furniture_cost for insert to authenticated with check ((select public.is_ocean51_admin()));
create policy cost_update on public.o51_furniture_cost for update to authenticated
  using ((select public.is_ocean51_admin())) with check ((select public.is_ocean51_admin()));
create policy cost_delete on public.o51_furniture_cost for delete to authenticated using ((select public.is_ocean51_admin()));

-- 신청 목록에 이메일을 함께 보여준다. 매니저 이상이 아니면 빈 목록이다.
create function public.o51_furniture_buyers()
returns table (user_id uuid, email text, company text, approved boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.user_id, u.email::text, b.company, b.approved, b.created_at
  from public.o51_furniture_buyer b join auth.users u on u.id = b.user_id
  where public.is_ocean51_admin()
  order by b.approved, b.created_at desc
$$;
revoke execute on function public.o51_furniture_buyers() from public, anon;
grant execute on function public.o51_furniture_buyers() to authenticated;

-- 메인 화면에 내보낼 사진: hero(첫 화면), slide(자동 슬라이드), intro(소개 페이지), pool(직접 올린 사진), panel(바탕색)
create table public.o51_furniture_page (
  id boolean primary key default true check (id),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
insert into public.o51_furniture_page default values;
alter table public.o51_furniture_page enable row level security;
revoke all on public.o51_furniture_page from anon, authenticated;
grant select on public.o51_furniture_page to anon, authenticated;
grant update (data) on public.o51_furniture_page to authenticated;
create policy page_read on public.o51_furniture_page for select to anon, authenticated using (true);
create policy page_staff on public.o51_furniture_page for update to authenticated
  using ((select public.is_ocean51_admin())) with check ((select public.is_ocean51_admin()));
create trigger o51_furniture_page_touch before update on public.o51_furniture_page
  for each row execute function public.o51_furniture_touch();
create trigger o51_furniture_cost_touch before insert or update on public.o51_furniture_cost
  for each row execute function public.o51_furniture_touch();
