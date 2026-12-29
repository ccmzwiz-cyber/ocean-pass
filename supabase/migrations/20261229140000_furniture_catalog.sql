-- 가구 카탈로그: 상품 표와 사진 보관함. 누구나 공개 상품을 보고, 매니저 이상(is_ocean51_admin)만 고친다.
-- 2026-12-29 운영 DB에 적용했다. 다시 실행하지 않는다. 상품 107개는 운영 DB에서 직접 관리한다.
create table public.o51_furniture (
  code text primary key check (code ~ '^[A-Z]-[0-9]{4}$'),
  name text not null check (char_length(name) between 1 and 60),
  sort integer not null default 100,
  price integer check (price between 0 and 1000000000),
  material text not null default '' check (char_length(material) <= 100),
  size text not null default '' check (char_length(size) <= 200),
  about text not null default '' check (char_length(about) <= 600),
  photos jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 60),
  hero boolean not null default false,
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.o51_furniture enable row level security;
revoke all on public.o51_furniture from anon, authenticated;
grant select on public.o51_furniture to anon, authenticated;
grant insert, update, delete on public.o51_furniture to authenticated;

create policy furniture_read on public.o51_furniture for select to anon, authenticated using (visible);
create policy furniture_staff on public.o51_furniture for all to authenticated
  using ((select public.is_ocean51_admin())) with check ((select public.is_ocean51_admin()));

create function public.o51_furniture_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger o51_furniture_touch before insert or update on public.o51_furniture
  for each row execute function public.o51_furniture_touch();
revoke execute on function public.o51_furniture_touch() from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('o51-furniture', 'o51-furniture', true, 5242880, array['image/webp']);
create policy o51_furniture_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'o51-furniture' and name ~ '^[a-f0-9-]{36}(-s)?\.webp$' and (select public.is_ocean51_admin()));
create policy o51_furniture_media_read on storage.objects for select to authenticated
  using (bucket_id = 'o51-furniture' and (select public.is_ocean51_admin()));
create policy o51_furniture_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'o51-furniture' and (select public.is_ocean51_admin()));
