// Read-only smoke check of the same public APIs used by the guest calendar.
import assert from 'node:assert/strict'
import {loadEnv} from 'vite'
import {readFileSync} from 'node:fs'

const env=loadEnv('production',process.cwd(),'VITE_')
const url=new URL(env.VITE_SUPABASE_URL)
assert.equal(url.origin,'https://wleyjyonpxtcridwubzq.supabase.co','Unexpected production project')
const key=env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY
assert.ok(key.startsWith('sb_publishable_') || JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon')
const headers={apikey:key}
if (!key.startsWith('sb_publishable_')) headers.Authorization='Bearer '+key
for(const route of ['o51_action?select=id&limit=1','rpc/o51_lesson_slots','rpc/o51_closures','tours?select=id,period,deposit_label,recruitment_notice,total_fee_label,has_photo&limit=1','trainings?select=id,training_date&limit=1']){
  const response=await fetch(new URL('/rest/v1/'+route,url),{headers,redirect:'error',signal:AbortSignal.timeout(15000)})
  assert.equal(response.status,200,route+' returned '+response.status)
  const rows=await response.json()
  assert.ok(Array.isArray(rows))
  if(route==='rpc/o51_lesson_slots')for(const row of rows){
    assert.deepEqual(Object.keys(row).sort(),['day','slot','state'])
    assert.ok(['pending','approved','training','closed'].includes(row.state))
  }
}
const hosts=await fetch(new URL('/rest/v1/training_hosts?select=training_id&limit=0',url),{headers,redirect:'error',signal:AbortSignal.timeout(15000)})
assert.ok([401,403].includes(hosts.status),'Host details must not be available to guests')
const html=readFileSync('dist/index.html','utf8')
assert.ok(!html.includes('cdn.tailwindcss.com'))
const assets=[...html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].map(m=>readFileSync('dist'+m[1],'utf8'))
assert.ok(assets.length>=4 && assets.some(s=>s.includes(url.origin)))
// The SDK itself contains the literal prefix when classifying key types.
for(const asset of assets){
  assert.ok(!/sb_secret_[a-zA-Z0-9_-]+/.test(asset),'Secret key in bundle')
  for(const [,payload] of asset.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)){
    assert.ok(!Buffer.from(payload,'base64url').toString().includes('service_role'),'Service role in bundle')
  }
}
assert.ok(assets.some(s=>s.includes(key)), 'The build does not use the checked public key')
console.log('Public schedule and schema, target project and generated assets verified.')

for (const [body,status] of [[{action:'status'},401],[{ticket:'00000000-0000-4000-8000-000000000000'},403]]) {
  const response=await fetch(new URL('/functions/v1/ocean-push',url),{
    method:'POST',headers:{'Content-Type':'application/json',Origin:'https://pass.ocean-51.com'},body:JSON.stringify(body)})
  assert.equal(response.status,status)
  assert.equal(response.headers.get('access-control-allow-origin'),'https://pass.ocean-51.com')
}
console.log('Push rejects anonymous calls and invalid worker tickets')
