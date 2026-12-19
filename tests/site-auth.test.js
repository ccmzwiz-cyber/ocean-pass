import test from 'node:test'
import assert from 'node:assert/strict'
import {webcrypto} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {setTimeout as pause} from 'node:timers/promises'
import {build} from 'vite'
import react from '@vitejs/plugin-react'
import {JSDOM} from 'jsdom'

test('Site login stays in place and IN ACTION checks staff permissions before showing the publisher', async t=>{
  const url='https://ocean-51.com/in-action.html'
  const {window:w}=new JSDOM(readFileSync('in-action.html','utf8'),{url,runScripts:'outside-only',pretendToBeVisual:true})
  t.after(()=>w.close())
  const d=w.document
  w.HTMLDialogElement.prototype.showModal=function(){ this.open=true }
  w.HTMLDialogElement.prototype.close=function(){ this.open=false; this.dispatchEvent(new w.Event('close')) }
  Object.defineProperty(w,'crypto',{value:webcrypto})
  w.TextEncoder=TextEncoder
  let listener, staff=false, google, posted, refreshed=0, uploaded
  const session=id=>({user:{id,email_confirmed_at:'verified'}})
  const publisher=d.querySelector('#action-publisher')
  publisher.addEventListener('published',()=>refreshed++)
  w.google={accounts:{id:{
    initialize(options){google=options},
    renderButton(){}
  }}}
  w.mock={
    auth:{
      onAuthStateChange(callback){listener=callback; listener('INITIAL_SESSION',null)},
      async signInWithPassword(){listener('SIGNED_IN',session('student'));return {}},
      async signInWithIdToken(){listener('SIGNED_IN',session('staff')); return {data:{session:session('staff')}}},
      async signOut({scope}){assert.equal(scope,'local');listener('SIGNED_OUT',null);return {}}
    },
    rpc:async name=>{assert.equal(name,'is_ocean51_admin');return {data:staff}},
    storage:{from(bucket){assert.equal(bucket,'o51-action');return {upload:async path=>{uploaded=path;return {}}}}},
    from(table){
      if(table==='members') return {
        select(){return this},
        eq(key,id){assert.equal(key,'auth_user_id');assert.ok(id);return this},
        maybeSingle:async()=>({data:{nickname:'테스트 다이버'}})
      }
      assert.equal(table,'o51_action');return {insert:async row=>{posted=row;return {}}}}
  }
  const [bundle]=await build({
    configFile:false,logLevel:'silent',plugins:[react(),{
      name:'fake-public-client', enforce:'pre',
      resolveId(id){if(id.endsWith('/supabase'))return '\0fake'},
      load(id){if(id==='\0fake')return 'export const isSupabaseConfigured=true; export const supabase=window.mock'}
    }],
    define:{'import.meta.env.VITE_GOOGLE_AUTH_MODE':'"gis"','process.env.NODE_ENV':'"production"'},
    build:{write:false,lib:{entry:'site-auth.js',name:'SiteAccount',formats:['iife']}}
  })
  const site=w.eval(bundle.output.find(item=>item.type==='chunk').code+'\nSiteAccount')
  async function until(condition){
    for(let i=0;i<100;i++){
      if(condition())return
      await pause(10)
    }
    assert.fail('Timed out waiting for '+condition)
  }
  await site.handleAccount(false)
  await until(()=>d.querySelector('.auth-submit') && google)
  assert.equal(google.ux_mode,'popup')
  const input=d.querySelector('[type=email]')
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,'mock@example.test')
  input.dispatchEvent(new w.Event('input',{bubbles:true}))
  d.querySelector('[name=password]').value='mock-only'
  d.querySelector('.auth-submit').click()
  await until(()=>!d.querySelector('dialog'))
  assert.equal(w.location.href,url)
  assert.equal(d.querySelector('[data-site-login]').textContent,'로그아웃')
  await pause(20)
  assert.equal(publisher.childElementCount,0)
  assert.equal(d.querySelector('[data-nickname]').textContent,'테스트 다이버')
  await site.editNickname()
  await until(()=>d.querySelector('[name=nickname]'))
  assert.equal(d.querySelector('[name=nickname]').value,'테스트 다이버')
  d.querySelector('dialog').close()
  await site.handleAccount(true)
  google=null
  await site.handleAccount(false)
  await until(()=>google)
  staff=true
  await google.callback({credential:'fake.jwt.value'})
  await until(()=>publisher.querySelector('details'))
  assert.equal(w.location.href,url)
  const change=value=>{
    const select=publisher.querySelector('select')
    select.value=value
    select.dispatchEvent(new w.Event('change',{bubbles:true}))
  }
  publisher.querySelector('summary').click()
  change('YouTube')
  await until(()=>publisher.querySelector('[name=url]'))
  publisher.querySelector('[name=title]').value='테스트'
  publisher.querySelector('[name=url]').value='https://youtu.be/12345678901'
  publisher.querySelector('button').click()
  await until(()=>refreshed===1)
  assert.equal(posted.youtube_id,'12345678901')
  await until(()=>!publisher.querySelector('fieldset').disabled)
  change('영상')
  await until(()=>publisher.querySelector('[type=file]')?.accept.includes('video/mp4'))
  const form=publisher.querySelector('form')
  w.FormData=class extends w.FormData {
    constructor(el){super(el);this.set('file',new w.File(['mock'],'clip.mp4',{type:'video/mp4'}))}
  }
  publisher.querySelector('[name=title]').value='파일'
  form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}))
  await until(()=>refreshed===2)
  assert.match(uploaded,/\.mp4$/)
  assert.equal(posted.object_path,uploaded)
  staff=false
  listener('TOKEN_REFRESHED', session('staff'))
  await until(()=>publisher.hidden && !publisher.childElementCount)
  await site.handleAccount(true)
  assert.equal(d.querySelector('[data-site-login]').textContent,'로그인')
  assert.equal(w.location.href,url)
})
