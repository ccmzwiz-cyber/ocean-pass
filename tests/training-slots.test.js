import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('Unverified writes fail, training closes only overlapping lessons in both directions',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const dir='supabase/migrations/'
  const migration=readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('_verified_members_training_slots.sql')),'utf8')
  const exec=q=>db.exec(q)
  await exec(`create role anon;create role authenticated; create schema auth;
  create table auth.users(id uuid primary key,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
  create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
  insert into auth.users(id) values(auth.uid());
  create table public.members(id uuid);
  create table public.charge_requests(id uuid);
  create table public.bookings(category text,booking_date text,slot_id text,status text);
  create table public.trainings(training_date date,time_label text,is_open boolean default true);
  ${migration}`)
  const book="insert into bookings values('freediving','2099-01-01','slot-1','pending')"
  for(const sql of [book,'insert into members default values','insert into charge_requests default values']){
    await assert.rejects(exec(sql),/이메일 인증/)
  }
  await exec('update auth.users set email_confirmed_at=now()')
  const slots=async()=> (await db.query('select * from o51_lesson_slots()')).rows.map(r=>r.slot+' '+r.state)
  await exec("insert into trainings values('2099-01-01','오전 10시',false)")
  assert.deepEqual(await slots(),['slot-1 training'])
  await assert.rejects(exec(book),/정기 트레이닝/)
  await exec("update trainings set time_label='12:45~14:30'")
  assert.deepEqual(await slots(),['slot-1 training','slot-2 training'])
  await exec("update trainings set time_label='오후 8시'")
  assert.deepEqual(await slots(),['slot-3 training'])
  await exec(book)
  await assert.rejects(exec("update trainings set time_label='10:00'"),/신청 또는 승인/)
  await assert.rejects(exec("update bookings set slot_id='slot-3'"),/정기 트레이닝/)
  await exec("delete from trainings")
  assert.deepEqual(await slots(),['slot-1 pending'])
})
