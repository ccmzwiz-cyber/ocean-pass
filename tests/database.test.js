import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

// Synthetic, isolated baseline matching the production columns used in the migrations.
test('DB migrations, roles, debits, charge approvals and reservation invariants', async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const exec=sql=>db.exec(sql)
  const one=async sql=>(await db.query(sql)).rows[0]
  const a='00000000-0000-4000-8000-000000000001'
  const b='00000000-0000-4000-8000-000000000002'
  await exec(`
  create role authenticated;create role anon;create role service_role;
  create schema auth;
  create table auth.users(id uuid primary key);
  insert into auth.users values ('${a}'),('${b}');
  create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
  create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
  create function is_ocean51_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
  set test.admin='no'; set test.uid='${a}';
  create table members(id uuid primary key default gen_random_uuid(),auth_user_id uuid unique,ocean_pass int,service_pass int,granted_courses jsonb,email text,nickname text,name text,joined_at date,created_at timestamptz);
  insert into members(id,auth_user_id,ocean_pass,service_pass,granted_courses,nickname) values ('${a}','${a}',12,4,'["a"]','original');
  create table bookings(id uuid primary key default gen_random_uuid(),member_id uuid,auth_user_id uuid,training_id uuid,booking_date text,category text,slot_id text,status text,applicant_name text,tour_id uuid,op_spent int,people_count int,custom_title text,is_special boolean,venue_id text,consult_required boolean,created_at timestamptz default now());
  create table charge_requests(id uuid primary key default gen_random_uuid(),auth_user_id uuid,member_id uuid,status text,count int,amount int);
  create table trainings(id uuid primary key,enrolled int,participants jsonb,title text,training_date date,capacity int,is_open bool,unlimited bool,venue_id text);
  create table tours(id uuid primary key,enrolled int,capacity int,status text,unlimited bool,period text);
  create table dive_logs(auth_user_id uuid,log_date date,log_type text,stat_key text,stat_value numeric);
  create table consultations(auth_user_id uuid,user_email text,analog_text text,is_guest bool,status text,admin_reply text);
  create function apply_lesson_rule_atomic(p_booking_id uuid,p_mode_type text,p_change_date text default null) returns jsonb language sql as $$select '{}'::jsonb$$;
  create function adjust_member_passes_atomic(p_member_id text,p_delta_op integer default 0,p_delta_sp integer default 0,p_course_note text default null) returns members language sql as $$select * from members limit 1$$;
  create function approve_charge_request_atomic(p_request_id uuid) returns jsonb language sql as $$select '{}'::jsonb$$;
  create function cancel_training_atomic(p_training_id uuid,p_participant_name text default null) returns jsonb language sql as $$select '{}'::jsonb$$;
  create function join_training_atomic(p_training_id uuid,p_participant_name text,p_custom_title text default null) returns jsonb language sql as $$select '{}'::jsonb$$;
  grant usage on schema auth to authenticated;
  grant select,insert,update,delete on all tables in schema public to authenticated;
  `)
  for(const file of ['supabase/20261213_v1_applied.sql','supabase/migrations/202612130002_ocean51.sql','supabase/migrations/202612130003_ocean51.sql','supabase/migrations/202612160001_managers.sql']) await exec(readFileSync(file,'utf8'))
  await exec(`insert into trainings values ('${a}',0,'[]','Dive','2099-02-12',2,true,false,'site');
  set role authenticated;
  insert into members(auth_user_id,nickname,ocean_pass,service_pass,granted_courses) values('${a}','',0,4,'[]')
    on conflict(auth_user_id) do update set nickname=excluded.nickname,ocean_pass=excluded.ocean_pass,service_pass=excluded.service_pass,granted_courses=excluded.granted_courses;`)
  const check=async (op,sp)=>{
    const m=await one(`select * from members where id='${a}'`)
    assert.deepEqual([m.ocean_pass,m.service_pass,m.nickname,m.granted_courses],[op,sp,'original',['a']])
  }
  await check(12,4)
  await assert.rejects(exec(`select adjust_member_passes_atomic('${a}',1,1)`),/관리자/)
  await assert.rejects(exec(`select o51_set_grade('${a}','regular')`),/관리자/)
  await exec(`set test.admin='yes'; select o51_set_grade('${a}','associate'); set test.admin='no'`)
  const join=`select join_training_atomic('${a}','nick','title')`
  await exec(join)
  await assert.rejects(exec(join),/duplicate key/)
  await check(12,3)
  await exec(`set test.uid='${b}';insert into members(id,auth_user_id) values('${b}','${b}')`)
  assert.equal((await one("select service_pass from members where auth_user_id=auth.uid()")).service_pass,2)
  await assert.rejects(exec(`select cancel_training_atomic('${a}')`),/no rows/)
  assert.equal((await one('select count(*)::int n from o51_pass_history')).n,1)
  await exec(`set test.uid='${a}';select cancel_training_atomic('${a}');set test.admin='yes';select o51_set_grade('${a}','regular');set test.admin='no';`)
  await assert.rejects(exec(`select cancel_training_atomic('${a}')`),/no rows/)
  await exec(join)
  await exec(`select cancel_training_atomic('${a}')`)
  await check(12,4)
  await exec(`insert into charge_requests(auth_user_id,status,count,amount) values ('${a}','pending',2,20000),('${a}','pending',3,150000)`)
  await assert.rejects(exec(`insert into charge_requests(auth_user_id,status,count,amount,charge_type) values ('${a}','pending',3,30000,'op')`),/check constraint/)
  const approve='select approve_charge_request_atomic(id) from charge_requests'
  await assert.rejects(exec(approve),/Admin required/)
  await exec("set test.admin='yes';"+approve)
  await check(15,6)
  await assert.rejects(exec(approve),/already processed/)
  const lesson=(id,date)=>`insert into bookings(member_id,auth_user_id,category,op_spent,status,booking_date,slot_id,people_count) values ('${id}','${id}','freediving',1,'pending','${date}','slot-1',1)`
  await exec('reset role')
  await assert.rejects(exec(lesson(a,'2001-01-01')),/지난 날짜/)
  await exec(lesson(a,'2099-01-01'))
  await assert.rejects(exec(lesson(b,'2099-01-01')),/duplicate key/)
  assert.equal((await one('select * from o51_lesson_slots()')).state,'pending')
  assert.equal((await one('select * from o51_closures()')).day,'2099-01-01')
  await exec("set role authenticated;update bookings set status='declined' where status='pending'")
  await check(16,6)
  await assert.rejects(exec("update bookings set status='declined' where category='freediving'"),/Invalid decision/)
  await exec(`reset role;insert into tours(id,enrolled,capacity,status,unlimited,period) values('${a}',0,1,'published',false,'2099.04.01 ~ 2099.04.05')`)
  await assert.rejects(exec(lesson(a,'2099-04-03')),/투어 기간/)
  const tour=id=>`insert into bookings(auth_user_id,category,status,op_spent,people_count,tour_id,booking_date) values('${id}','tour','pending',0,1,'${a}','2099-04-01')`
  await exec('set role authenticated;'+tour(a))
  await exec(`set test.uid='${b}'`)
  await assert.rejects(exec(tour(b)),/Tour unavailable/)
  await exec(`set test.uid='${a}';delete from bookings where category='tour'`)
  assert.equal((await one('select enrolled from tours')).enrolled,0)
  await assert.rejects(exec(`insert into dive_logs values ('${a}',current_date,'freediving','sta',-1)`),/check constraint/)
  await exec('reset role;'+lesson(a,'2099-10-01')+";set role authenticated;update bookings set status='approved' where status='pending'")
  const cancel="select apply_lesson_rule_atomic(id,'simple') from bookings where booking_date='2099-10-01'"
  await assert.rejects(exec(cancel.replace('simple','sameDay')),/취소 날짜/)
  await exec(cancel)
  await assert.rejects(exec(cancel),/no rows/)
  await check(17,5)
  // Only a new signup receives the bonus. Changing grades never replenishes spent SP.
  await exec(`set test.uid='${b}';set test.admin='no'`)
  await exec(join)
  assert.equal((await one("select service_pass from members where auth_user_id=auth.uid()")).service_pass,1)
  await exec(`set test.admin='yes';select o51_set_grade('${b}','regular');select cancel_training_atomic('${a}')`)
  assert.equal((await one("select service_pass from members where auth_user_id=auth.uid()")).service_pass,2)
  await exec(`insert into charge_requests(auth_user_id,status,count,amount) values ('${b}','pending',3,30000);
    select approve_charge_request_atomic(id) from charge_requests where status='pending';
    select o51_end_course('${b}',(now() at time zone 'Asia/Seoul')::date)`)
  await exec("reset role")
  assert.equal((await one(`select remaining from ocean51_history_20261213.free_sp where member_id='${b}' and valid_until=((now() at time zone 'Asia/Seoul')::date+interval '3 months')::date`)).remaining,2)
  await exec("update ocean51_history_20261213.free_sp set valid_until=current_date-2")
  assert.equal((await one("select ocean51_history_20261213.expire_sp() n")).n,2)
  assert.equal((await one("select ocean51_history_20261213.expire_sp() n")).n,0)
  const bal=()=>one("select service_pass sp,ocean_pass op from members where auth_user_id=auth.uid()")
  assert.equal((await bal()).sp,3)
  await exec(`select adjust_member_passes_atomic('${b}',2,-3); select o51_set_grade('${b}','associate')`)
  assert.equal((await bal()).sp,0)
  const now=(await one("select to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD') d")).d
  const approved=async(day)=>{
    await exec("reset role;"+lesson(b,day)+";set role authenticated;update bookings set status='approved' where status='pending' and category='freediving'")
    return (await one("select id from bookings where status='approved' and booking_date='"+day+"'")).id
  }
  for(const sp of [0,1,2]){
    await exec(`select adjust_member_passes_atomic('${b}',0,${sp} - (select service_pass from members where id='${b}'))`)
    const id=await approved(now)
    const before=await bal()
    const fee=(await one(`select apply_lesson_rule_atomic('${id}','sameDay') fee`)).fee
    assert.equal(fee.used_op,sp<2?1:0)
    assert.equal(fee.used_sp,sp<2?0:2)
    assert.deepEqual(await bal(),{sp:sp<2?sp:0,op:before.op+(sp<2?0:1)})
  }
  const move=await approved('2099-11-01')
  await approved('2099-11-02')
  assert.equal((await one("select state from o51_lesson_slots() where day='2099-11-01'")).state,'approved')
  const beforeMove=await bal()
  await assert.rejects(exec(`select o51_move_lesson('${move}','2099-11-02','slot-1')`),/duplicate key/)
  assert.deepEqual(await bal(),beforeMove)
  await exec(`select o51_move_lesson('${move}','2099-11-03','slot-2')`)
  assert.equal((await one("select state from o51_lesson_slots() where day='2099-11-03'")).state,'pending')
  assert.equal((await bal()).op,beforeMove.op-1)
  const missed=await approved('2099-11-04')
  await exec(`reset role;update bookings set booking_date='2000-01-01' where id='${missed}';set role authenticated;set test.admin='no'`)
  await assert.rejects(exec(`select o51_finish_lesson('${missed}','no_show')`),/관리자/)
  await assert.rejects(exec(`select o51_end_course('${b}',current_date)`),/관리자/)
  await exec(`set test.admin='yes';select adjust_member_passes_atomic('${b}',0,2,'course')`)
  const prior=await bal()
  await exec(`select o51_finish_lesson('${missed}','no_show')`)
  assert.deepEqual(await bal(),{sp:0,op:prior.op+1})
  await assert.rejects(exec(`select o51_finish_lesson('${missed}','no_show')`),/no rows/)
  await exec(`set test.uid='${a}'; select o51_set_manager('${b}',true); set test.admin='no'; set test.uid='${b}'`)
  assert.equal((await one('select is_ocean51_admin() as allowed')).allowed,true)
  await exec(`select adjust_member_passes_atomic('${a}',5,0,null)`)
  assert.equal((await one('select o51_manager_ids() as ids')).ids,null)
  await assert.rejects(exec(`select o51_set_manager('${a}',true)`),/관리자/)
  await assert.rejects(exec('delete from o51_managers'),/permission denied/)
  await exec(`set test.admin='yes'; set test.uid='${a}'; select o51_set_manager('${b}',false); set test.admin='no'; set test.uid='${b}'`)
  await assert.rejects(exec(`select adjust_member_passes_atomic('${a}',5,0,null)`),/관리자/)
  await exec('set role anon')
  await assert.rejects(exec("select ocean51_history_20261213.expire_sp()"),/permission denied/)
  await exec("select * from o51_lesson_slots()")
  await assert.rejects(exec(join),/permission denied/)
  const c='00000000-0000-4000-8000-000000000003'
  await exec(`reset role;
    -- Mirror the tour policies that predate the repository migrations.
    alter table tours enable row level security;
    create policy read_tours on tours for select using (true);
    create policy write_tours on tours for all using (is_ocean51_admin()) with check (is_ocean51_admin());
    alter table auth.users add column email text;
    alter table bookings add column if not exists is_waitlist boolean default false;
    update auth.users set email='staff@example.test' where id='${a}';
    create or replace function public.o51_original_admin() returns boolean language sql
    as $$select current_setting('test.admin')='yes' and 'staff@example.test'<>''$$;
    insert into trainings values ('${b}',1,'[]','Second','2099-03-12',2,true,false,'site');
    update trainings set enrolled=1 where id='${a}';
    insert into bookings(training_id,auth_user_id,member_id,booking_date,category,status)
      select id,'${a}','${a}',training_date::text,'training','approved' from trainings t
      where not exists(select from bookings where training_id=t.id and auth_user_id='${a}' and status='approved');
  `)
  await exec(readFileSync('supabase/migrations/20261218082519_training_hosts_and_tour_photos.sql','utf8'))
  await exec(`set test.admin='yes'; set test.uid='${a}';set role authenticated`)
  assert.equal((await one('select count(*)::int n from training_hosts')).n,2)
  await assert.rejects(exec(`select cancel_training_atomic('${b}')`),/개설자/)
  await exec(`insert into trainings values ('${c}',0,'[]','New','2099-04-12',2,true,false,'site')`)
  const seats = async()=> (await one(`select enrolled from trainings where id='${c}'`)).enrolled
  assert.equal(await seats(),1)
  const reserve=`select join_training_atomic('${c}','member')`
  await assert.rejects(exec(reserve),/개설자/)
  await exec(`select o51_set_grade('${b}','regular'); set test.admin='no';set test.uid='${b}'`)
  assert.equal((await one('select count(*)::int n from training_hosts')).n,0)
  await exec(reserve)
  assert.equal(await seats(),2)
  await assert.rejects(exec(reserve),/마감/)
  await exec(`select cancel_training_atomic('${c}')`)
  assert.equal(await seats(),1)
  const photo='data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'
  await exec(`set test.admin='yes';insert into tours(id,photo_webp) values ('${c}','${photo}')`)
  await assert.rejects(exec(`update tours set photo_webp='bad' where id='${c}'`),/tour_photo_format/)
  await exec(`set test.admin='no'; update tours set photo_webp=null where id='${c}'`)
  assert.equal((await one(`select has_photo from tours where id='${c}'`)).has_photo,true)
  await exec(`set test.admin='yes';update tours set photo_webp=null where id='${c}'`)
  assert.equal((await one(`select has_photo from tours where id='${c}'`)).has_photo,false)
})
