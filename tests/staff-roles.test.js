import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const uid=n=>'00000000-0000-4000-8000-00000000000'+n
const [owner,deputy,manager,member]=[1,2,3,4].map(uid)

test('Managers deduct, deputies grant, only the owner appoints, and training edits follow the attendees',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const exec=sql=>db.exec(sql)
  const one=async sql=>(await db.query(sql)).rows[0]
  const guarded=(name,args,returns,body)=>`create function public.${name}(${args}) returns ${returns} language plpgsql security definer set search_path to '' as $$
    begin if auth.uid() is null or public.is_ocean51_admin() is not true then raise exception '관리자 전용입니다.'; end if; ${body} end $$;`
  await exec(`create role anon; create role authenticated; create schema auth; create schema o51_schedule;
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('t.uid',true),'')::uuid $$;
    create table public.members(id uuid primary key,auth_user_id uuid unique,ocean_pass int default 5,service_pass int default 5,grade text default 'associate',granted_courses jsonb default '[]');
    insert into public.members(id,auth_user_id) values ('${owner}','${owner}'),('${deputy}','${deputy}'),('${manager}','${manager}'),('${member}','${member}');
    create table public.o51_managers(member_id uuid primary key,user_id uuid unique not null);
    alter table public.o51_managers enable row level security;
    create function public.o51_original_admin() returns boolean language sql security definer as $$ select auth.uid()='${owner}' $$;
    create function public.is_ocean51_admin() returns boolean language sql security definer as $$
      select auth.uid() is not null and (public.o51_original_admin() or exists(select from public.o51_managers where user_id=auth.uid())) $$;
    create function public.o51_set_grade(p_id uuid,p_grade text) returns public.members language sql as $$ select * from public.members limit 1 $$;
    create function public.adjust_member_passes_atomic(p_member_id text,p_delta_op integer default 0,p_delta_sp integer default 0,p_course_note text default null) returns public.members language sql as $$ select * from public.members limit 1 $$;
    ${guarded('approve_charge_request_atomic','p_request_id uuid','jsonb',"return '{}'::jsonb;")}
    ${guarded('o51_end_course','p_id uuid,p_end date','jsonb',"return '{}'::jsonb;")}
    create function public.o51_charge_guard() returns trigger language plpgsql as $$ begin if public.is_ocean51_admin() is not true then raise exception 'x'; end if; return new; end $$;
    create table public.trainings(id int primary key,training_date date,time_label text,venue_id text,title text);
    create table public.bookings(id int primary key,training_id int,tour_id int,booking_date text,venue_id text,custom_title text,category text,status text,lesson_time time);
    create table public.tours(id int primary key,enrolled int default 0,capacity int,unlimited boolean default true,status text default 'published');
    create function public.o51_booking_effect() returns trigger language plpgsql security definer set search_path to '' as $$ begin
      if tg_op='INSERT' and new.category='tour' then
        update public.tours set enrolled=enrolled+1 where id=new.tour_id and status='published' and (unlimited or enrolled<capacity);
        if not found then raise exception 'Tour unavailable'; end if;
      end if; return null; end $$;
    create trigger effect after insert on public.bookings for each row execute function public.o51_booking_effect();
    create table public.o51_action(title text not null,constraint o51_action_title_check check(length(trim(title)) between 1 and 90));
    grant select,insert,update on all tables in schema public to authenticated;
    revoke all on public.o51_managers from authenticated;`)
  const minutes=readFileSync('supabase/migrations/20261218182709_verified_members_training_slots.sql','utf8')
    .match(/create function o51_schedule\.minutes[\s\S]+?end \$\$;/)[0]
  await exec(minutes)
  await exec(readFileSync('supabase/migrations/20261228190000_staff_roles_training_edits.sql','utf8'))
  await exec('set role authenticated')
  const as=id=>exec(`set t.uid='${id}'`)
  const rank=(id,value)=>exec(`select o51_set_rank('${id}','${value}')`)
  const adjust=(op,sp,note='null')=>exec(`select adjust_member_passes_atomic('${member}',${op},${sp},${note})`)
  const role=async()=>(await one('select o51_staff_role() r')).r

  await as(owner)
  assert.equal(await role(),'admin')
  await rank(deputy,'deputy')
  await rank(manager,'manager')
  await assert.rejects(rank(owner,'manager'),/대상 계정/)
  await assert.rejects(rank(member,'admin'),/회원 분류/)
  assert.deepEqual((await one('select o51_staff_roles() r')).r,{[deputy]:'deputy',[manager]:'manager'})
  assert.equal((await one(`select grade from members where id='${manager}'`)).grade,'regular')

  await as(manager)
  assert.equal(await role(),'manager')
  await adjust(-1,-1)
  for(const grant of [()=>adjust(1,0),()=>adjust(-1,1),()=>adjust(0,0,"'AIDA 1'")]) await assert.rejects(grant(),/패스 지급은 부운영자/)
  await assert.rejects(exec(`select approve_charge_request_atomic('${member}')`),/관리자 전용/)
  await assert.rejects(exec(`select o51_end_course('${member}',current_date)`),/관리자 전용/)
  await assert.rejects(exec(`select o51_set_grade('${member}','regular')`),/부운영자 이상/)
  await assert.rejects(rank(manager,'deputy'),/관리자만/)
  await assert.rejects(exec("update o51_managers set role='deputy'"),/permission denied/)
  assert.equal((await one('select o51_staff_roles() r')).r,null)

  await as(deputy)
  assert.equal(await role(),'deputy')
  await adjust(2,1)
  await exec(`select o51_set_grade('${member}','regular'); select approve_charge_request_atomic('${member}')`)
  await assert.rejects(exec(`select o51_set_grade('${manager}','associate')`),/운영진의 분류/)
  await assert.rejects(rank(member,'manager'),/관리자만/)

  await as(member)
  assert.equal(await role(),null)
  await assert.rejects(adjust(-1,0),/관리자 전용/)
  await assert.rejects(rank(member,'manager'),/관리자만/)
  assert.deepEqual(await one(`select ocean_pass op,service_pass sp from members where id='${member}'`),{op:6,sp:5})

  await as(owner)
  await rank(deputy,'associate')
  await as(deputy)
  assert.equal(await role(),null)
  await assert.rejects(adjust(1,0),/관리자 전용/)

  await exec(`reset role; insert into trainings values(1,'2099-01-01','20:00','suwon','프리다이빙 정기 트레이닝');
    insert into bookings(id,training_id,booking_date,category,status) values(1,1,'2099-01-01','training','approved'),(2,1,'2099-01-01','training','declined');
    update trainings set training_date='2099-01-03',time_label='오후 6시',venue_id='osan',title='스쿠버 정기 트레이닝'`)
  assert.deepEqual(await one('select booking_date,venue_id,custom_title,lesson_time::text from bookings where id=1'),
    {booking_date:'2099-01-03',venue_id:'osan',custom_title:'스쿠버 정기 트레이닝',lesson_time:'18:00:00'})
  assert.equal((await one('select booking_date from bookings where id=2')).booking_date,'2099-01-01')

  await exec("insert into tours(id) values(1); insert into bookings(id,tour_id,category,status) values(3,1,'tour','pending'); update tours set is_open=false")
  await assert.rejects(exec("insert into bookings(id,tour_id,category,status) values(4,1,'tour','pending')"),/Tour unavailable/)
  await exec("insert into o51_action default values")
  await assert.rejects(exec("insert into o51_action values(repeat('가',91))"),/check constraint/)
})
