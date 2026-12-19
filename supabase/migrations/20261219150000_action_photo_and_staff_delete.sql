-- IN ACTION: '사진' 카테고리 추가, 관리자·위임 매니저 삭제 권한
alter table public.o51_action drop constraint if exists o51_action_category_check;
alter table public.o51_action add constraint o51_action_category_check
  check (category in ('사진','투어','강습','영상'));
grant delete on public.o51_action to authenticated;
create policy staff_delete on public.o51_action for delete to authenticated
  using ((select public.is_ocean51_admin()));
create policy o51_staff_media_delete on storage.objects for delete to authenticated
  using (bucket_id='o51-action' and (select public.is_ocean51_admin()));
