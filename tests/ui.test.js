import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'vite'
import {JSDOM} from 'jsdom'
import {restoreSpecialties} from '../src/utils/specialties.js'

test('Bilingual specialty catalog preserves the original progress by id',()=>{
  const all=restoreSpecialties([{id:'sp-2',cleared:true,koName:'old'},null,{id:'sp-3',cleared:false}])
  assert.equal(all.length,26)
  assert.equal(new Set(all.map(row=>row.id)).size,26)
  assert.deepEqual(all.filter(row=>row.cleared).map(row=>row.koName),['딥 다이버'])
  assert.ok(all.every(row=>row.koName && row.enName))
  assert.equal(restoreSpecialties(null).some(row=>row.cleared),false)
})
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
  // 저녁에 돌려도 '오늘 3부'가 마감되지 않도록 화면의 시계를 오늘 아침 9시에서 시작한다.
  const realNow=w.Date.now,morning=Date.parse(todayInSeoul()+'T09:00:00+09:00')-realNow()
  w.Date.now=()=>realNow()+morning
  const errors=[]
  w.addEventListener('error',e=>errors.push(e.message))
  let auth, user, failed=false
  const writes=[], closures=[], ranks=[]
  let role='admin'
  w.localStorage.setItem('ocean51_v2_members',JSON.stringify([{nickname:'cachedSecret'}]))
  w.localStorage.setItem('ocean51_v2_freediving_logs',JSON.stringify([{note:'cachedNote'}]))
  w.localStorage.setItem('ocean51_v3_DiverA_specialties',JSON.stringify([{id:'sp-1',cleared:true}]))
  let oauth, payment, credited=false, confirmed=false
  w.confirm=message=>confirmed && message.includes('10,000원')
  const member=()=>({id:user.id+'-id',auth_user_id:user.id,nickname:user.id,grade:'regular',ocean_pass:6,service_pass:credited && user.id==='DiverA'?3:2})
  const channel={on(){return channel},subscribe(){}}
  const authRequests=[]
  const fakeAuth=method=>async (args,options)=>{
    authRequests.push([method,args?.options?.emailRedirectTo??options?.redirectTo])
    return {data:{},error:null}
  }
  const pushes=[]
  let device
  w.Notification={requestPermission:async()=>'granted'}
  w.PushManager=class{}
  const registration={pushManager:{
    getSubscription:async()=>device,
    subscribe:async()=>device={toJSON:()=>({endpoint:'mock'}),unsubscribe:async()=>{device=null}}
  }}
  w.navigator.serviceWorker={ready:Promise.resolve(registration),register:async()=>registration,getRegistration:async()=>registration}
  w.mockClient={
    functions:{invoke:async(name,{body})=>{
      assert.equal(name,'ocean-push')
      pushes.push(body.action)
      return {data:{enabled:body.action!=='disable' && !!device,reminders:body.reminders??true,publicKey:'AQID'}}
    }},
    auth:{
      signUp:fakeAuth('signup'),resend:fakeAuth('resend'),signInWithPassword:fakeAuth('login'),
      resetPasswordForEmail:fakeAuth('forgot'),updateUser:fakeAuth('reset'),
      signInWithOAuth:async params=>{oauth=params;return {}},
      signOut:async()=>{user=null;auth('SIGNED_OUT',null);return {}},
      onAuthStateChange(fn){auth=fn;queueMicrotask(()=>fn('INITIAL_SESSION',null));return {data:{subscription:{unsubscribe(){}}}}}},
    channel:()=>channel,removeChannel(){},
    rpc:async (name,args)=>{
      if(name==='o51_set_rank'){ranks.push(args);return {data:null}}
      if(name==='o51_staff_roles')return {data:{'GUEST-id':'manager'}}
      if(name==='o51_set_slots_closed'){closures.push(args);return {data:null}}
      if(name==='approve_charge_request_atomic'){
        assert.equal(user.id,'staff')
        assert.equal(args.p_request_id,payment.id)
        assert.equal(credited,false)
        credited=true
        payment.status='approved'
        return {data:{charge_request:payment,member:{id:payment.member_id,auth_user_id:payment.auth_user_id,service_pass:3}}}
      }
      return {data:name==='o51_staff_role'?(user?.id==='staff'?role:null):name==='o51_lesson_slots'?[
      {day:todayInSeoul(),slot:'slot-1',state:'pending'},{day:todayInSeoul(),slot:'slot-2',state:'approved'}
    ]:[]}},
    from(table){
      let payload,owner
      const get=()=>{
        if(table==='members')return user.id==='staff' ? [member(),{id:'GUEST-id',auth_user_id:'GUEST',nickname:'GUEST',grade:'regular'}] : [member()]
        if(table==='trainings')return [{id:'session',training_date:'2099-02-01',enrolled:2,capacity:8,is_open:true,time_label:'18:00',venue_id:'osan',title:'스쿠버 정기 트레이닝'}]
        if(table==='training_hosts'){assert.equal(user.id,'staff');return [{training_id:'session',user_id:'staff',host_name:'HOST'}]}
        if(table==='bookings' && user.id==='staff')return ['HOST','GUEST','WAIT'].map((name,i)=>({
          id:name,booking_date:'2099-02-01',training_id:'session',category:'training',status:'approved',is_waitlist:i===2,applicant_name:name,auth_user_id:i?name:'staff'
        }))
        if(table==='bookings' && user.id==='DiverA')return [{
          id:'old',auth_user_id:'DiverA',booking_date:todayInSeoul(),category:'freediving',slot_id:'slot-2',
          status:'approved',custom_title:'[강습 신청] 2부 · 14:00 ~ 17:00 · 1 OP 사용'
        }]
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
        update(row){payload=row;writes.push(row);return this},
        single:async()=>failed?{error:{code:'FAIL'}}:{data:{...payload,id:'created'}}
      }
    }
  }
  const bundle=await build({configFile:false,logLevel:'silent',plugins:[{
    name:'test-client',enforce:'pre',
    resolveId(id){if(id.endsWith('/supabase'))return '\0fakeClient'},
    load(id){if(id==='\0fakeClient')return 'export const isSupabaseConfigured=true;export const supabase=window.mockClient'}
  }],define:{
    'process.env.NODE_ENV':'"production"',
    'import.meta.env.VITE_GOOGLE_AUTH_MODE':'"legacy"'
  },build:{write:false,minify:false,lib:{entry:'src/main.jsx',formats:['iife'],name:'Ocean'}}})
  w.eval(bundle[0].output.find(f=>f.type==='chunk').code)
  const tick=()=>new Promise(r=>setTimeout(r,60))
  const text=()=>d.body.textContent
  const click=async label=>{
    const target=[...d.querySelectorAll('.fixed.inset-0 button'),...d.querySelectorAll('.portal-column button')].find(b=>b.textContent.includes(label))
    assert.ok(target,'Missing '+label+' '+errors.join(' '))
    target.click()
    await tick()
  }
  const tab=async label=>{
    [...d.querySelectorAll('.tabbar button')].find(b=>b.textContent===label).click()
    await tick()
  }
  const login=async id=>{
    user=id?{id,email:id+'@example.test',email_confirmed_at:'2026-01-01'}:null
    auth(id?'SIGNED_IN':'SIGNED_OUT',user?{user}:null)
    await tick()
  }
  for(let attempt=0;attempt<15 && !text().includes('Google로 계속하기');attempt++) await tick()
  assert.match(text(),/Google로 계속하기/)
  assert.equal(d.querySelector('[type=email]').required,true)
  await click('회원가입')
  assert.ok(d.querySelector('input[name=terms]').required)
  assert.equal(d.querySelectorAll('input[type=password]').length,2)
  await click('표시')
  assert.equal(d.querySelectorAll('input[type=password]').length,0)
  const setInput=(selector,value)=>{
    const input=d.querySelector(selector)
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(input,value)
    input.dispatchEvent(new w.Event('input',{bubbles:true}))
  }
  setInput('[type=email]','test@example.test')
  setInput('[name=password]','mock-password')
  setInput('[name=confirm]','other-password')
  d.querySelector('[name=terms]').click()
  const submit=async()=>{
    d.querySelector('.auth-submit').click()
    await tick()
  }
  await submit()
  assert.match(text(),/서로 다릅니다/)
  assert.equal(authRequests.length,0)
  setInput('[name=confirm]','mock-password')
  await submit()
  assert.deepEqual(authRequests.at(-1),['signup','https://pass.ocean-51.com/'])
  await submit()
  assert.equal(authRequests.length,1)
  assert.match(text(),/초 후/)
  const clock=w.Date.now
  try {
    w.Date.now=()=>clock()+61000
    await submit()
    assert.deepEqual(authRequests.at(-1),['resend','https://pass.ocean-51.com/'])
    w.Date.now=()=>clock()+122000
    await click('비밀번호 찾기')
    await submit()
    assert.deepEqual(authRequests.at(-1),['forgot','https://pass.ocean-51.com/'])
    assert.match(text(),/재설정 링크/)
  } finally {w.Date.now=clock}
  await click('로그인')
  setInput('[name=password]','mock-password')
  await submit()
  assert.equal(authRequests.at(-1)[0],'login')
  auth('SIGNED_IN',{user:{id:'staff',email:'staff@example.test',email_confirmed_at:null}})
  await tick()
  assert.ok(d.querySelector('[type=email]'))
  assert.doesNotMatch(text(),/강습 신청자 승인|관리자 화면/)
  // 상단은 홈페이지와 같은 메뉴·로고 구성이며 첫 카테고리가 펼쳐진 채 열린다.
  const menu=()=>d.querySelector('.site-header .menu')
  assert.equal(d.querySelector('.site-header .site-brand').textContent,'THE OCEAN 51')
  assert.equal(d.querySelector('.site-header .portal'),null)
  assert.ok(d.querySelector('#sections>a[href="https://ocean-51.com/"]'))
  menu().click()
  await tick()
  assert.equal(menu().getAttribute('aria-expanded'),'true')
  assert.match(d.querySelector('.why-menu.expanded').textContent,/WHY THE OCEAN 51/)
  assert.ok(d.querySelector('#sections a[href="https://ocean-51.com/people.html"]'))
  menu().click()
  await tick()
  assert.doesNotMatch(text(),/성장의 속도를 바꿔드립니다|스마트 스토어|다이빙 커뮤니티/)
  await tab('신규 등록')
  assert.equal(d.querySelectorAll('.portal-rates details:not([open])').length,3)
  assert.match(text(),/AIDA 4.*이론 1회 . 다이빙 풀 강습 4회.*590,000원/)
  assert.match(text(),/PADI Master Freediver.*이론 1회 . 다이빙 풀 강습 4회.*625,000원/)
  assert.doesNotMatch(text(),/가능한 일정과 코스 둘러|예약 홈|코스 등록/)
  assert.match(text(),/강습 가능 다이빙 풀.*함께할수록, 더 큰 혜택/)
  const slots=()=>[...d.querySelectorAll('.course-slot')]
  slots()[0].click()
  await tick()
  assert.match(d.querySelector('.toast').textContent,/마감되었습니다/)
  assert.equal(d.querySelector('.slot-cta'),null)
  slots()[2].click()
  await tick()
  assert.match(d.querySelector('.toast.done').textContent,/지금 바로 신청 가능합니다/)
  assert.match(slots()[2].textContent,/지금 바로 신청 가능!/)
  await click('이 시간으로 등록 상담하기')
  assert.match(d.querySelector('textarea').value,/희망 일정: .*3부/)
  await click('닫기')
  assert.doesNotMatch(text(),/1:1 프라이빗으로 안전하게|개인 등록 전용/)
  assert.match(text(),/스쿠버 체험.*1인 개인 등록 [+]30,000원/)
  assert.match(text(),/AIDA 1[+]2.*패키지 할인! 60,000원2인 등록 추가 할인! 50,000원/)
  await tab('강습 신청')
  assert.doesNotMatch(text(),/최소 2인|평생 무료/)
  assert.match(text(),/2월 1일[(]일[)] 오후 6시테마잠수풀 · 스쿠버 정기 트레이닝/)
  assert.doesNotMatch(text(),/강습 신청하기|콤보/)
  await click('정기 트레이닝 일정')
  assert.match(text(),/펼치기 ▼/)
  await click('정기 트레이닝 일정')
  assert.ok(d.querySelector('[inert]:not(.fold)')?.textContent.includes('강습 신청 (1 DP)'))
  assert.ok(!d.querySelector('[inert]:not(.fold)').textContent.includes('이용권 안내'))
  assert.match(d.querySelector('[role=dialog]').textContent,/회원 가입 후 신청 가능합니다/)
  await click('로그인 또는 회원가입')
  await click('Google로 계속하기')
  await click('닫기')
  assert.equal(oauth.provider,'google')
  const year=Number(todayInSeoul().slice(0,4))
  d.querySelector('[aria-label="다음 연도"]').click()
  await tick()
  assert.ok(text().includes((year+1)+'년'))
  d.querySelector('[aria-label^="오늘 "]').click()
  await tick()
  assert.ok(text().includes(year+'년'))
  for(const label of ['투어','로그북','강습 신청'])await tab(label)
  assert.doesNotMatch(text(),/cachedSecret|cachedNote/)
  await click('Google로 계속하기')
  assert.equal(oauth.provider,'google')
  assert.equal(oauth.options.redirectTo,'https://ocean.test/')
  w.history.replaceState({},'','/?view=mine-home&notice=old&event=approved')
  await login('DiverA')
  assert.match(text(),/DiverA/)
  assert.match(d.querySelector('[aria-label="예약 알림"]').textContent,/내 예약 상세/)
  d.querySelector('[aria-label="예약 알림"] button').click()
  await tick()
  assert.doesNotMatch(text(),/현장 소식 게시/)
  assert.equal(d.querySelector('main details.pass-settings'),null)
  await click('계정 관리')
  d.querySelector('details.pass-settings summary').click()
  await tick()
  await click('이 기기 알림 켜기')
  await click('테스트 알림')
  d.querySelector('details.pass-settings input').click()
  await tick()
  await click('이 기기 알림 끄기')
  assert.deepEqual(pushes,['status','enable','test','reminders','disable'])
  await click('탈퇴')
  assert.match(text(),/모두 사라집니다/)
  await click('취소')
  await click('닫기')
  assert.doesNotMatch(text(),/@example.test|1 OP 사용/)
  assert.match(text(),/17:00 · 1 DP/)
  // 남은 일정이 있으면 펼치고 강조한다.
  assert.equal(d.querySelectorAll('.has-upcoming').length,2)
  assert.match(text(),/나의 예약 현황 [(]1건[)] 예정 1건/)
  // 정기 트레이닝을 고르면 안내와 참가 신청 버튼으로 바뀐다.
  d.querySelector('.training-row>button').click()
  await tick()
  d.querySelector('.training-choice').click()
  await tick()
  assert.match(d.querySelector('.training-choice').textContent,/2월 1일[(]일[)] 오후 6시 테마잠수풀스쿠버 정기 트레이닝/)
  assert.match(d.querySelector('.training-apply').textContent,/최소 2인.*정기 트레이닝 참가 신청 [(]1BP · 정회원 무료[)]/)
  assert.doesNotMatch(d.querySelector('.lesson-card').textContent,/강습 신청 [(]1 DP[)]/)
  d.querySelector('[aria-label^="오늘 "]').click()
  await tick()
  assert.equal(d.querySelector('.training-apply'),null)
  await tab('로그북')
  await click('스쿠버')
  assert.equal(d.querySelectorAll('[lang=en]').length,26)
  assert.match(text(),/좀비 아포칼립스 디스팅티브Zombie Apocalypse/)
  assert.equal(d.querySelector('[aria-label^="엔리치드"]').getAttribute('aria-pressed'),'true')
  d.querySelector('[aria-label^="좀비 아포칼립스"]').click()
  await tick()
  assert.ok(JSON.parse(w.localStorage.getItem('ocean51_v3_DiverA_specialties')).find(row=>row.id==='zombie').cleared)
  await click('프리')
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
  await tab('강습 신청')
  assert.equal(d.querySelector('[inert]:not(.fold)'),null)
  assert.doesNotMatch(text(),/회원 가입 후 신청 가능합니다|1 OP 사용/)
  for(const label of ['강습 신청 중','예약 마감']){
    const slot=[...d.querySelectorAll('button')].find(b=>b.textContent.includes(label) && b.textContent.includes('부'))
    assert.ok(slot?.disabled,label)
  }
  await click('이용권 안내')
  assert.match(text(),/이용권 제도 안내.*취소 정책.*연속 강습 특별 할인.*유료 충전 BP는 만료되지 않습니다/)
  assert.match(text(),/패스 충전 계좌: 케이뱅크 100-300-142951/)
  assert.match(text(),/잔여 패스/)
  assert.doesNotMatch(text(),/\b(?:OP|SP)\b|서비스 ?패스|토큰/)
  assert.match(text(),/최초 가입 시 2 BP 지급/)
  assert.match(text(),/강습 예약 1일 전 취소 또는 변경 시 1BP 차감/)
  assert.match(text(),/당일 취소 시 2BP 차감/)
  assert.doesNotMatch(text(),/잔여 크레딧|4 BP 지급/)
  await click('BP 충전1 BP')
  assert.equal(text().split('100-300-142951').length-1,2)
  await click('관리자에게 충전 요청')
  assert.equal(writes.at(-1).charge_type,'sp')
  assert.equal(writes.at(-1).amount,10000)
  assert.equal(writes.at(-1).auth_user_id,'DiverA')
  assert.equal(writes.at(-1).member_id,'DiverA-id')
  w.history.replaceState({},'','/?view=admin-home&notice=old')
  await login('DiverB')
  assert.doesNotMatch(text(),/강습 신청자 승인|현장 소식 게시/)
  await tab('로그북')
  assert.match(text(),/DiverB-note/)
  assert.doesNotMatch(text(),/DiverA/)
  w.history.replaceState({},'','/?view=admin-home&notice=old')
  await login('staff')
  assert.match(text(),/IN ACTION · 현장 소식 게시/)
  assert.match(text(),/회원 코인 지급.*강습 신청자 승인.*정기 트레이닝 참여 인원/)
  assert.match(text(),/확정 · HOST [(]개설자[)], GUEST대기 · WAIT/)
  assert.equal((text().match(/HOST/g)||[]).length,1)
  assert.match(d.querySelector('.slot-manager').textContent,/강습 신청 중.*강습 확정.*예약 마감/)
  // 종목을 고르면 제목이 바뀌고, 게시된 일정도 고칠 수 있다.
  await click('스쿠버')
  assert.equal(d.querySelector('.training-form input').value,'스쿠버 정기 트레이닝')
  await click('트레이닝 등록')
  assert.equal(writes.at(-1).title,'스쿠버 정기 트레이닝')
  assert.equal(writes.at(-1).training_date,todayInSeoul())
  const lastRow=[...d.querySelectorAll('.training-row')].at(-1)
  lastRow.querySelector(':scope>div button').click()
  await tick()
  await click('수정 저장')
  assert.deepEqual([writes.at(-1).training_date,writes.at(-1).time_label,writes.at(-1).capacity],['2099-02-01','18:00',8])
  await click('이 날짜 전체 마감')
  assert.equal(JSON.stringify(closures.at(-1)),JSON.stringify({p_day:todayInSeoul(),p_slots:['slot-3'],p_closed:true}))
  assert.match(text(),/3부 예약 마감 완료/)
  await click('회원 코인 지급')
  assert.deepEqual([...d.querySelectorAll('.grid-cols-3 button')].slice(0,3).map(b=>b.textContent),['+1','+5','+10'])
  assert.ok(![...d.querySelectorAll('button')].some(b=>/^-\d+$/.test(b.textContent)))
  const picker=()=>d.querySelector('.rank-picker')
  assert.equal(picker().querySelectorAll('button').length,2)
  const people=d.querySelector('.portal-column select')
  Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(people,'GUEST-id')
  people.dispatchEvent(new w.Event('change',{bubbles:true}))
  await tick()
  assert.equal(picker().querySelector('[aria-pressed=true]').firstChild.data,'매니저')
  w.confirm=message=>/부운영자/.test(message)
  await click('부운영자')
  assert.equal(JSON.stringify(ranks),JSON.stringify([{p_id:'GUEST-id',p_rank:'deputy'}]))
  w.confirm=message=>confirmed && message.includes('10,000원')
  assert.match(text(),/다이브 마스터 [(]수량 직접 입력[)]/)
  assert.match(text(),/AIDA 1[+]2[+]3 .*[(]6 DP · 2 BP[)]/)
  await click('회원 코인 지급')
  assert.match(text(),/DiverA · [+]1 BP/)
  await click('충전 수락')
  assert.equal(credited,false)
  confirmed=true
  await click('충전 수락')
  assert.equal(credited,true)
  assert.doesNotMatch(text(),/충전 수락/)
  // 매니저는 차감만 할 수 있고 지급·충전 승인·회원 분류는 보이지 않는다.
  await login(null)
  role='manager'
  await login('staff')
  await click('관리자 화면으로 전환')
  await click('회원 코인 차감')
  assert.match(text(),/차감 DP/)
  assert.doesNotMatch(text(),/지급 DP|회원 분류|종료 등록|충전 수락/)
  await click('로그아웃')
  assert.match(text(),/Google로 계속하기/)
  await login('DiverA')
  assert.match(text(),/3 BP/)
  await click('로그아웃')
  assert.doesNotMatch(text(),/staff|DiverA|DiverB|충전 수락/)
  w.history.replaceState(null,'','/lessons')
  await login('DiverB')
  assert.match(text(),/정기 트레이닝 일정/)
  await login(null)
  await click('로그인 또는 회원가입')
  await click('Google로 계속하기')
  await click('닫기')
  w.history.replaceState(null,'','/')
  await login('DiverA')
  assert.match(text(),/나의 예약 현황/)
  assert.equal(w.sessionStorage.getItem('o51:lessonReturnUntil'),null)
  auth('PASSWORD_RECOVERY',{user})
  await tick()
  assert.equal(d.querySelector('.reset-shell button[type=submit]').textContent,'비밀번호 변경')
  setInput('[name=password]','new-password')
  setInput('[name=confirm]','new-password')
  await submit()
  assert.equal(authRequests.at(-1)[0],'reset')
  assert.deepEqual(errors,[])
})
