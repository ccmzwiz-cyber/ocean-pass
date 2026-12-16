begin;

-- Preserve the deployed ownership check and the original function OID used by RLS.
do $$
declare
  original text := pg_get_functiondef('public.is_ocean51_admin()'::regprocedure);
begin
  if to_regprocedure('public.o51_original_admin()') is not null then
    raise exception 'Manager migration already installed';
  end if;
  execute replace(original, 'FUNCTION public.is_ocean51_admin()', 'FUNCTION public.o51_original_admin()');
end $$;
revoke all on function public.o51_original_admin() from public, anon, authenticated;

create table public.o51_managers (
  member_id uuid primary key references public.members(id) on delete cascade,
  user_id uuid unique not null references auth.users(id) on delete cascade
);
alter table public.o51_managers enable row level security;
revoke all on public.o51_managers from public, anon, authenticated;

create or replace function public.is_ocean51_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    public.o51_original_admin() is true or exists (
      select from public.o51_managers d join public.members m on m.id=d.member_id
      where d.user_id=auth.uid() and m.auth_user_id=d.user_id
    )
  )
$$;

create function public.o51_manager_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is not null and public.o51_original_admin() is true
    then array(select member_id from public.o51_managers) end
$$;

create function public.o51_set_manager(p_id uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  if auth.uid() is null or public.o51_original_admin() is not true then
    raise exception '기존 관리자 전용입니다.';
  end if;
  select auth_user_id into strict target from public.members where id=p_id for update;
  if target is null or target=auth.uid() or p_enabled is null then
    raise exception '대상 계정을 확인해 주세요.';
  end if;
  if p_enabled then
    insert into public.o51_managers values (p_id,target) on conflict (member_id) do nothing;
  else
    delete from public.o51_managers where member_id=p_id;
  end if;
end $$;
revoke all on function public.o51_manager_ids(), public.o51_set_manager(uuid,boolean) from public, anon;
grant execute on function public.o51_manager_ids(), public.o51_set_manager(uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
