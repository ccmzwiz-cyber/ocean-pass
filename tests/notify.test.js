import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('media RLS, push scope, ownership, rescheduling, expiry and cancellation',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const dir='supabase/migrations/'
  const sql=readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('_ocean_action_and_notifications.sql')),'utf8').split('-- HOSTED')[0]
  const one=async q=>(await db.query(q)).rows[0]
  const uid='00000000-0000-4000-8000-000000000001'
  await db.exec(`create role authenticated;create role anon;create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz);
    create function public.is_ocean51_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
    set test.admin='no';
    create table consultations(id uuid default gen_random_uuid());
    create table bookings(id uuid primary key default gen_random_uuid(),booking_date text,slot_id text,category text,status text,is_waitlist boolean default false,auth_user_id uuid,venue_id text);
    insert into auth.users values ('${uid}','example@example.org',now(),null), (gen_random_uuid(),'other@example.org',now(),null);
    ${sql}
    set role authenticated;`)
  const publish="insert into o51_action(title,category,youtube_id) values ('sample','영상','abcdefghijk')"
  await assert.rejects(db.exec(publish),/row-level security/)
  await assert.rejects(db.exec('select * from o51_notify.devices'),/permission denied/)
  await db.exec(`set test.admin='yes';${publish};reset role;
    insert into o51_notify.devices(uid,endpoint,subscription,registered) select id,id::text,'{}',now()-interval '1 day' from auth.users;
    insert into consultations default values;
    insert into bookings(booking_date,slot_id,category,status,auth_user_id,venue_id)
    values ('2099-11-02','slot-1','freediving','pending','${uid}','suwon');
    update bookings set status='approved';
    select o51_notify.plan(b) from bookings b;`)
  const n=async cond=>(await one("select count(*)::int n from o51_notify.events where state='queued' and "+cond)).n
  assert.equal(await n("kind='consult'"),1)
  assert.equal(await n("kind in ('6','24')"),2)
  assert.equal(await n("kind='24' and due='2099-11-01 01:00:00Z'"),1)
  const eligible=async kind=>(await one(`select count(*)::int n from o51_notify.events e cross join o51_notify.devices d where e.kind='${kind}' and o51_notify.eligible(e,d)`)).n
  assert.equal(await eligible('consult'),2)
  await db.exec("set test.admin='no'")
  assert.equal(await eligible('consult'),0)
  assert.equal(await eligible('approved'),1)
  assert.equal(await eligible('6'),0)
  await db.exec("update bookings set slot_id='slot-2'; update o51_notify.events set due=now() where kind='6' and state='queued'")
  assert.equal(await eligible('6'),1)
  await db.exec("update o51_notify.devices set reminders=false")
  assert.equal(await eligible('6'),0)
  await db.exec("update bookings set status='declined';insert into bookings(booking_date,slot_id,category,status,auth_user_id) values('2099-11-03','slot-3','freediving','pending','"+uid+"')")
  assert.equal(await n("kind='cancel'"),0)
  assert.equal(await n("kind in ('6','24')"),0)
  await db.exec("update bookings set status='approved',lesson_time='19:30' where status='pending'")
  assert.equal(await n("kind='6' and clock='19:30'"),1)
  await db.exec("delete from bookings where status='approved'")
  assert.equal(await eligible('cancel'),1)
  assert.equal(await n("kind in ('6','24')"),0)
  await db.exec("insert into bookings(booking_date,slot_id,category,status,auth_user_id) values('2001-01-01','slot-2','freediving','approved','"+uid+"')")
  assert.equal(await n("kind in ('6','24')"),0)
  await db.exec("insert into bookings(booking_date,category,status,auth_user_id) select '2099-02-03',name,'approved','"+uid+"' from (values('training'),('tour')) t(name)")
  assert.equal(await n("kind='apply' and staff and category in ('training','tour')"),2)
  assert.equal(await n("kind in ('6','24')"),0)
})

test('push opens same-origin booking details and ignores off-site URLs',async()=>{
  const {runInNewContext}=await import('node:vm')
  const events={}, opens=[]
  let notification
  const self={location:{origin:'https://pass.ocean-51.com'},clients:{openWindow:url=>opens.push(url)},
    registration:{showNotification:(title,options)=>{notification={title,...options,close(){}}}},
    addEventListener:(name,fn)=>events[name]=fn}
  runInNewContext(readFileSync('public/ocean-sw.js','utf8'),{self,URL})
  for (const url of ['/?view=mine-home&notice=own','https://example.org/']){
    events.push({data:{json:()=>({title:'OCEAN PASS',url})},waitUntil(){}})
    events.notificationclick({notification,waitUntil(){}})
  }
  assert.deepEqual(opens,['https://pass.ocean-51.com/?view=mine-home&notice=own'])
})
