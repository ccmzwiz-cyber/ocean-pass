import postgres from 'npm:postgres@3.4.7'
import push from 'npm:web-push@3.6.7'

const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {prepare:false,max:1,idle_timeout:10,connect_timeout:8})
const venues: Record<string,string> = {suwon:'수원 스포츠아일랜드',osan:'오산 테마잠수풀',yongin:'용인 딥스테이션'}
type Device = {endpoint:string,keys:{auth:string,p256dh:string}}
type Keys = {publicKey:string,privateKey:string}
type Message = {title:string,body:string,tag:string,url:string}

function valid(sub:Device) {
  try {
    const u = new URL(sub.endpoint)
    return sub.endpoint.length<=2048 && u.protocol==='https:' && !u.port && !u.username && !u.password && !u.hash &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)+push\.apple\.com|(?:[\w-]+\.)+notify\.windows\.com)$/.test(u.hostname) &&
      u.pathname.length>1 && /^[\w-]{87}$/.test(sub.keys.p256dh) && /^[\w-]{22}$/.test(sub.keys.auth)
  } catch {return false}
}

// The private key never leaves the server. Serialize the first initialization.
function keys():Promise<Keys> {
  return db.begin(async sql=>{
    await sql`select pg_advisory_xact_lock(hashtext('o51_vapid'))`
    const [secret]=await sql`select decrypted_secret from vault.decrypted_secrets where name='o51_vapid'`
    if (secret) return JSON.parse(secret.decrypted_secret)
    const pair=push.generateVAPIDKeys()
    await sql`select vault.create_secret(${JSON.stringify(pair)},'o51_vapid')`
    return pair
  })
}

function message(e:postgres.Row):Message {
  const category=e.category==='training'?'정기 트레이닝':e.category==='tour'?'투어':'강습'
  const titles:Record<string,string>={apply:category+' 참여 신청',consult:'새 상담 접수',approved:category+' 예약 승인',
    change:category+' 예약 변경',cancel:category+' 예약 취소','24':'내일은 다이빙하는 날! 🌊','6':'오늘은 새로운 한계에 도전하는 날!'}
  const reminder=e.kind==='24'||e.kind==='6'
  const tab=e.kind==='consult'?'consult':e.category==='training'?'pass':e.category==='tour'?'tours':'home'
  const detail=[e.day,e.clock,venues[e.venue]].filter(Boolean).join(' · ')
  return {title:titles[e.kind],tag:e.id,
    body:e.staff?'OCEAN PASS 관리자 화면에서 확인하세요.':(e.category==='tour'?'투어에서 확인해 주세요.':detail)+
      (reminder?'\n준비물 · 수영복, 수건, 개별 안내 장비':''),
    url:'/?view='+(e.staff?'admin-':'mine-')+tab+'&notice='+(e.booking||e.id)+'&event='+e.kind}
}

async function send(sub:Device, msg:Message, vapid:Keys) {
  if (!valid(sub)) return 400
  try {
    const req=push.generateRequestDetails(sub, JSON.stringify(msg), {
      TTL:['24','6'].includes(msg.url.split('=').pop()!)?180:600,
      urgency:'high',vapidDetails:{...vapid,subject:'https://ocean-51.com'}
    })
    const headers=new Headers(req.headers)
    headers.delete('content-length')
    const response=await fetch(sub.endpoint,{method:'POST',headers,body:req.body,redirect:'error',signal:AbortSignal.timeout(6000)})
    await response.body?.cancel().catch(()=>{})
    return response.status
  } catch {
    // Unknown delivery state. Do not repeat a possibly accepted notification.
    return 0
  }
}

async function drain(vapid:Keys) {
  const until=Date.now()+22000
  const jobs=await db`select * from o51_notify.events where state='queued' and due<=now() and expires>now() order by due limit 50`
  for (const job of jobs) {
    if (Date.now()>until) break
    const targets=await db`select id from o51_notify.devices where ${job.staff} or uid=${job.owner_id}`
    for (const target of targets) {
      if (Date.now()>until) return
      const [device]=await db`with claim as (
        insert into o51_notify.delivery(event_id,device)
          select e.id,d.id from o51_notify.events e,o51_notify.devices d
          where e.id=${job.id} and d.id=${target.id} and o51_notify.eligible(e,d)
        on conflict(event_id,device) do update set attempts=delivery.attempts+1,result=null,attempted_at=now()
          where delivery.result in (429,500,502,503,504) and delivery.attempts<3
            and delivery.attempted_at<now()-interval '40 seconds'
        returning device
      ) select d.subscription from claim c join o51_notify.devices d on d.id=c.device`
      if (!device) continue
      const code=await send(device.subscription,message(job),vapid)
      await db`update o51_notify.delivery set result=${code} where event_id=${job.id} and device=${target.id}`
      if (code===404||code===410) await db`delete from o51_notify.devices where id=${target.id}`
    }
    await db`update o51_notify.events e set state=case when exists(
      select from o51_notify.delivery where event_id=e.id and (result is null or result not between 200 and 299)
    ) then 'error' else 'processed' end where id=${job.id} and state='queued' and not exists(
      select from o51_notify.delivery where event_id=e.id and result in (429,500,502,503,504) and attempts<3)`
  }
}

Deno.serve(async req=>{
  const origin=req.headers.get('Origin')||''
  const headers={'Access-Control-Allow-Origin':'https://pass.ocean-51.com','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers})
  if (origin && origin!==headers['Access-Control-Allow-Origin']) return reply({},403)
  if (req.method==='OPTIONS') return new Response(null,{headers})
  if (req.method!=='POST'||Number(req.headers.get('content-length'))>8192) return reply({},400)
  try {
    const body=await req.json().catch(()=>null)
    if (!body) return reply({},400)
    // The cron worker authenticates using a random short-lived single-use ticket.
    if (typeof body.ticket==='string' && /^[a-f0-9-]{36}$/.test(body.ticket)) {
      const [claimed]=await db`delete from o51_notify.tickets where id::text=${body.ticket} and issued>now()-interval '2 minutes' returning id`
      if (!claimed) return reply({},403)
      await drain(await keys())
      return reply({ok:true})
    }
    const token=req.headers.get('Authorization')
    if (!token?.startsWith('Bearer ')) return reply({},401)
    const auth=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{headers:{Authorization:token,apikey:Deno.env.get('SUPABASE_ANON_KEY')!}})
    if (!auth.ok) return reply({},401)
    const {id}=await auth.json()
    if (!id) return reply({},401)
    const {action,subscription,reminders}=body
    if (subscription && !valid(subscription)) return reply({},400)
    const endpoint=subscription?.endpoint||''
    const vapid=await keys()
    if (action==='enable' && subscription) {
      const [ok]=await db`insert into o51_notify.devices(uid,endpoint,subscription)
        select ${id},${endpoint},${db.json(subscription)}
        where (select count(*) from o51_notify.devices where uid=${id})<10
        on conflict(endpoint) do update set subscription=excluded.subscription
          where devices.uid=excluded.uid returning id`
      if (!ok) return reply({},409)
    } else if (action==='disable') {
      await db`delete from o51_notify.devices where uid=${id} and endpoint=${endpoint}`
    } else if (action==='reminders' && typeof reminders==='boolean') {
      await db`update o51_notify.devices set reminders=${reminders} where uid=${id} and endpoint=${endpoint}`
    } else if (action==='test') {
      const [d]=await db`update o51_notify.devices set last_test=now() where uid=${id} and endpoint=${endpoint}
        and (last_test is null or last_test<now()-interval '30 seconds') returning id,subscription`
      if (!d) return reply({error:'wait'},429)
      const code=await send(d.subscription,{title:'OCEAN PASS',body:'테스트 알림이 도착했습니다.',url:'/',tag:'o51-test'},vapid)
      if (code===410||code===404) await db`delete from o51_notify.devices where id=${d.id}`
      if (code<200||code>=300) return reply({error:'delivery'},502)
    } else if (action!=='status') return reply({},400)
    const [device]=await db`select reminders from o51_notify.devices where uid=${id} and endpoint=${endpoint}`
    return reply({publicKey:vapid.publicKey,enabled:!!device,reminders:device?.reminders??true})
  } catch (err) {
    console.error('push processing failed',err instanceof Error ? err.name : 'unknown')
    return reply({error:'processing'},500)
  }
})
