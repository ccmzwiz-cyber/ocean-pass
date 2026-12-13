import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'vite'
import {JSDOM} from 'jsdom'
import {validTourPeriod,todayInSeoul,bestStats,mergeById} from '../src/utils/ocean51Helpers.js'

test('Korean midnight, true log maximum, realtime deduplication',()=>{
  assert.equal(validTourPeriod('2026.12.31 ~ 2027.01.03'),true)
  assert.equal(validTourPeriod('2026-02-30'),false)
  assert.equal(validTourPeriod('2027-01-01 ~ 2026-12-31'),false)
  assert.equal(todayInSeoul(new Date('2026-12-31T14:59:59Z')),'2026-12-31')
  assert.equal(todayInSeoul(new Date('2026-12-31T15:00:00Z')),'2027-01-01')
  assert.equal(bestStats([{statKey:'dyn',statValue:30},{statKey:'dyn',statValue:20}]).dyn,30)
  assert.deepEqual(mergeById([{id:1}],{id:1,status:'pending'}),[{id:1,status:'pending'}])
})

test('Guest, two accounts, persisted measurements, request failure, admin and logout',async t=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'https://ocean.test',runScripts:'outside-only',pretendToBeVisual:true})
  t.after(()=>dom.window.close())
  const w=dom.window,d=w.document
  const errors=[]
  w.addEventListener('error',e=>errors.push(e.message))
  let auth, user, failed=false
  const writes=[]
  w.localStorage.setItem('ocean51_v2_members',JSON.stringify([{nickname:'cachedSecret'}]))
  w.localStorage.setItem('ocean51_v2_freediving_logs',JSON.stringify([{note:'cachedNote'}]))
  let oauth, payment, credited=false, confirmed=false
  w.confirm=message=>confirmed && message.includes('10,000원')
  const member=()=>({id:user.id+'-id',auth_user_id:user.id,nickname:user.id,grade:'regular',ocean_pass:6,service_pass:credited && user.id==='DiverA'?3:2})
  const channel={on(){return channel},subscribe(){}}
  w.mockClient={
    auth:{
      signInWithOAuth:async params=>{oauth=params;return {}},
      signOut:async()=>{user=null;auth('SIGNED_OUT',null);return {}},
      onAuthStateChange(fn){auth=fn;queueMicrotask(()=>fn('INITIAL_SESSION',null));return {data:{subscription:{unsubscribe(){}}}}}},
    channel:()=>channel,removeChannel(){},
    rpc:async (name,args)=>{
      if(name==='approve_charge_request_atomic'){
        assert.equal(user.id,'staff')
        assert.equal(args.p_request_id,payment.id)
        assert.equal(credited,false)
        credited=true
        payment.status='approved'
        return {data:{charge_request:payment,member:{id:payment.member_id,auth_user_id:payment.auth_user_id,service_pass:3}}}
      }
      return {data:name==='is_ocean51_admin'?user?.id==='staff':name==='o51_lesson_slots'?[
      {day:todayInSeoul(),slot:'slot-1',state:'pending'},{day:todayInSeoul(),slot:'slot-2',state:'approved'}
    ]:[]}},
    from(table){
      let payload,owner
      const get=()=>{
        if(table==='members')return [member()]
        if(table==='dive_logs'){
          assert.equal(owner,user.id)
          return [{id:1,log_type:'freediving',stat_key:'sta',stat_value:200,log_date:'2025-01-01',record_label:'STA 200초',note:user.id+'-note'}]
        }
        if(table==='charge_requests' && payment && ['staff',payment.auth_user_id].includes(user.id))return [payment]
        return []
      }
      return {
        select(){return this},eq(k,v){if(k==='auth_user_id')owner=v;return this},order(){return this},
        limit:async()=>({data:[]}),range:async()=>({data:get()}),
        upsert:async row=>{assert.equal(row.ocean_pass,undefined);return {}},
        insert(row){payload=row;writes.push(row);if(table==='charge_requests')payment={...row,id:'created'};return this},
        single:async()=>failed?{error:{code:'FAIL'}}:{data:{...payload,id:'created'}}
      }
    }
  }
  const bundle=await build({configFile:false,logLevel:'silent',plugins:[{
    name:'test-client',enforce:'pre',
    resolveId(id){if(id.endsWith('/supabase'))return '\0fakeClient'},
    load(id){if(id==='\0fakeClient')return 'export const isSupabaseConfigured=true;export const supabase=window.mockClient'}
  }],define:{'process.env.NODE_ENV':'"production"'},build:{write:false,minify:false,lib:{entry:'src/main.jsx',formats:['iife'],name:'Ocean'}}})
  w.eval(bundle[0].output.find(f=>f.type==='chunk').code)
  const tick=()=>new Promise(r=>setTimeout(r,60))
  const text=()=>d.body.textContent
  const click=async label=>{
    const target=[...d.querySelectorAll('button')].find(b=>b.textContent.includes(label))
    assert.ok(target,'Missing '+label+' '+errors.join(' '))
    target.click()
    await tick()
  }
  const login=async id=>{
    user=id?{id,email:id+'@example.test'}:null
    auth(id?'SIGNED_IN':'SIGNED_OUT',user?{user}:null)
    await tick()
  }
  await tick()
  assert.match(text(),/Google로 로그인/)
  for(const label of ['코스등록','캘린더','투어','로그북','홈'])await click(label)
  assert.doesNotMatch(text(),/cachedSecret|cachedNote/)
  await click('Google로 로그인')
  assert.equal(oauth.provider,'google')
  assert.equal(oauth.options.redirectTo,'https://ocean.test/')
  await login('DiverA')
  assert.match(text(),/DiverA/)
  await click('로그북')
  assert.match(text(),/DiverA-note/)
  const form=d.querySelector('form')
  const input=form.querySelector('input[type=number]')
  const setValue=Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set
  setValue.call(input,'100')
  input.dispatchEvent(new w.Event('input',{bubbles:true}))
  await tick()
  failed=true
  await click('기록 저장 및 반영')
  assert.match(text(),/저장 결과를 확인/)
  assert.equal(writes.at(-1).stat_value,100)
  assert.doesNotMatch(text(),/저장 완료/)
  failed=false
  await click('기록 저장 및 반영')
  assert.match(text(),/최고 200/)
  await click('📆캘린더')
  for(const label of ['강습 신청 중','예약 마감']){
    const slot=[...d.querySelectorAll('button')].find(b=>b.textContent.includes(label) && b.textContent.includes('부'))
    assert.ok(slot?.disabled,label)
  }
  await click('SP 포인트 규칙')
  assert.match(text(),/잔여 패스/)
  assert.match(text(),/최초 가입 시 2 SP 지급/)
  assert.match(text(),/강습 예약 1일 전 취소 또는 변경 시 1SP 차감/)
  assert.match(text(),/당일 취소 시 2SP 차감/)
  assert.doesNotMatch(text(),/잔여 크레딧|4 SP 지급/)
  await click('SP 충전 (1SP')
  await click('관리자에게 충전 요청')
  assert.equal(writes.at(-1).charge_type,'sp')
  assert.equal(writes.at(-1).amount,10000)
  assert.equal(writes.at(-1).auth_user_id,'DiverA')
  assert.equal(writes.at(-1).member_id,'DiverA-id')
  await login('DiverB')
  await click('로그북')
  assert.match(text(),/DiverB-note/)
  assert.doesNotMatch(text(),/DiverA/)
  await login('staff')
  await click('관리자')
  assert.match(text(),/DiverA · \+1 SP/)
  await click('충전 수락')
  assert.equal(credited,false)
  confirmed=true
  await click('충전 수락')
  assert.equal(credited,true)
  assert.doesNotMatch(text(),/충전 수락/)
  await click('로그아웃')
  assert.match(text(),/Google로 로그인/)
  await login('DiverA')
  assert.match(text(),/3 SP/)
  await click('로그아웃')
  assert.doesNotMatch(text(),/staff|DiverA|DiverB|충전 수락/)
  assert.deepEqual(errors,[])
})
