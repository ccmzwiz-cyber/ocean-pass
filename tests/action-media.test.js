import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

const dir='supabase/migrations/'
const file=name=>readFileSync(dir+readdirSync(dir).find(f=>f.endsWith(name)),'utf8')
const id='00000000-0000-4000-8000-000000000001'

test('Action media accepts JPEG and PNG photos and review posts without loosening other rules',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const table=file('_ocean_action_and_notifications.sql').split('alter table public.o51_action enable')[0]
  await db.exec(table+`create table public.tours(id int, photo_webp text);
    alter table public.tours add constraint tour_photo_format check (true);
    insert into o51_action(title,category,object_path) values('기존 사진','투어','${id}.webp');`)
  await db.exec(file('_photo_formats_and_review_media.sql').split('-- HOSTED')[0])
  const add=(category,path,video=null)=>db.query('insert into o51_action(title,category,object_path,youtube_id) values ($1,$2,$3,$4)',['제목',category,path,video])
  const name=(n,ext)=>'00000000-0000-4000-8000-00000000001'+n+'.'+ext
  await add('사진',name(1,'jpg'))
  await add('사진',name(2,'png'))
  await add('후기',name(3,'jpg'))
  await add('후기',name(4,'mp4'))
  await add('후기',null,'abcdefghijk')
  await add('영상',name(5,'mp4'))
  await assert.rejects(add('사진',name(6,'mp4')))
  await assert.rejects(add('영상',name(7,'jpg')))
  await assert.rejects(add('사진',null,'abcdefghijk'))
  await assert.rejects(add('사진',name(8,'svg')))
  await assert.rejects(add('기타',name(9,'jpg')))
  const jpeg='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(60)]).toString('base64')
  const webp='data:image/webp;base64,'+Buffer.concat([Buffer.from('RIFF$\0\0\0WEBPVP8 ','binary'),Buffer.alloc(40)]).toString('base64')
  await db.query('insert into tours values (1,$1),(2,$2),(3,null)',[jpeg,webp])
  await assert.rejects(db.query('insert into tours values (4,$1)',['data:image/png;base64,'+Buffer.alloc(80).toString('base64')]))
  await assert.rejects(db.query('insert into tours values (5,$1)',['data:image/jpeg;base64,/9j/'+'A'.repeat(400000)]))
})
