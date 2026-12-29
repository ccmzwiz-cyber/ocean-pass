-- 가구: 컨테이너 적재 계산에 쓰는 포장 부피. 2026-12-30 운영 DB에 적용했다. 다시 실행하지 않는다.
alter table public.o51_furniture add column cbm numeric(7,3) check (cbm > 0 and cbm < 100);
comment on column public.o51_furniture.cbm is '한 개를 포장해 실을 때의 부피(세제곱미터). 비어 있으면 컨테이너 계산에서 빼고 따로 알린다.';
