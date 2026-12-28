import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('Only staff close lesson slots by day, and closed slots reject new lessons but not other bookings',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema o51_schedule;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('t.uid',true),'')::uuid $$;
    create function public.is_ocean51_admin() returns boolean language sql as $$ select current_setting('t.admin',true)='1' $$;
    create function o51_schedule.blocked(l text) returns setof text language sql as $$ select 'slot-3' where l='20:00' $$;
    create table public.trainings(training_date date,time_label text);
    create table public.bookings(booking_date text,slot_id text,status text,category text);
    create function public.o51_lesson_slots() returns table(day text,slot text,state text) language sql as $$ select '','','' $$;`)
  await db.exec(readFileSync('supabase/migrations/20261228173000_admin_slot_closures.sql','utf8'))
  const day='2099-05-01', uid='00000000-0000-4000-8000-000000000001'
  const act=(admin,id=uid)=>db.exec(`set t.admin='${admin}'; set t.uid='${id}';`)
  const close=(slots,closed=true,d=day)=>db.query('select o51_set_slots_closed($1,$2,$3)',[d,slots,closed])
  const book=(slot,category='freediving')=>db.query("insert into bookings values ($1,$2,'pending',$3)",[day,slot,category])
  const states=async()=>Object.fromEntries((await db.query('select * from o51_lesson_slots()')).rows.map(r=>[r.slot,r.state]))
  await act(0)
  await assert.rejects(close(['slot-1']),/관리자 전용/)
  await act(1,'')
  await assert.rejects(close(['slot-1']),/관리자 전용/)
  await act(1)
  await assert.rejects(close(['slot-9']),/확인해/)
  await assert.rejects(close(['slot-1'],true,'2020-01-01'),/확인해/)
  await book('slot-2')
  await close(['slot-1','slot-2'])
  await close(['slot-1'])
  assert.deepEqual(await states(),{'slot-1':'closed','slot-2':'pending'})
  await assert.rejects(book('slot-1'),/예약이 마감된/)
  await book('slot-1','tour')
  await db.query("update bookings set status='approved' where slot_id='slot-2'")
  await close(['slot-1'],false)
  await book('slot-1')
  await db.exec('set role authenticated')
  await assert.rejects(db.query('select * from o51_slot_closures'),/permission denied/)
  await db.exec('set role anon')
  await assert.rejects(close(['slot-1']),/permission denied/)
})
