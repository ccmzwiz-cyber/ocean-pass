-- 사진 업로드 형식 확대(JPEG·PNG)와 수강 후기 게시물('후기') 추가.
-- 기존 행은 모두 새 조건을 만족하며 회원·예약·패스 데이터는 바꾸지 않는다.
alter table public.o51_action drop constraint o51_action_category_check;
alter table public.o51_action add constraint o51_action_category_check
  check (category in ('사진','투어','강습','영상','후기'));
alter table public.o51_action drop constraint o51_action_check1;
alter table public.o51_action add constraint o51_action_check1
  check (youtube_id is null or (category in ('영상','후기') and youtube_id ~ '^[A-Za-z0-9_-]{11}$'));
alter table public.o51_action drop constraint o51_action_check2;
alter table public.o51_action add constraint o51_action_check2
  check (object_path is null or (object_path ~ '^[a-f0-9-]{36}\.(webp|jpg|png|mp4|webm)$'
    and (category='후기' or (category='영상')=(object_path ~ '\.(mp4|webm)$'))));

alter table public.tours drop constraint tour_photo_format;
alter table public.tours add constraint tour_photo_format check (photo_webp is null or (
  length(photo_webp) between 55 and 400000 and (
    (photo_webp like 'data:image/webp;base64,UklGR%' and
      substring(decode(substr(photo_webp,24),'base64') from 9 for 8) in
        ('WEBPVP8 '::bytea,'WEBPVP8L'::bytea,'WEBPVP8X'::bytea))
    or (photo_webp like 'data:image/jpeg;base64,/9j/%' and
      substring(decode(substr(photo_webp,24),'base64') from 1 for 3) = '\xffd8ff'::bytea)
  )));

-- HOSTED
update storage.buckets
  set allowed_mime_types=array['image/webp','image/jpeg','image/png','video/mp4','video/webm']
  where id='o51-action';
drop policy o51_staff_media on storage.objects;
create policy o51_staff_media on storage.objects for insert to authenticated
with check (bucket_id='o51-action' and name ~ '^[a-f0-9-]{36}\.(webp|jpg|png|mp4|webm)$' and (select public.is_ocean51_admin()));
