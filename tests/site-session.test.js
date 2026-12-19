import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'

const source = readFileSync('src/lib/siteSession.js','utf8').replaceAll('export ','')
const site = 'https://ocean-51.com'
const pass = 'https://pass.ocean-51.com'
const key = 'sb-test-auth-token'
const session = id=>JSON.stringify({user:{id}})

test('Portal storage accepts only its parent on the official site and only the configured session key', async t=>{
  const {window:host}=new JSDOM('<body></body>',{url:site,runScripts:'outside-only'})
  t.after(()=>host.close())
  const {window:frame}=new JSDOM('',{url:pass+'/portal-session.html',runScripts:'outside-only'})
  t.after(()=>frame.close())
  Object.defineProperty(frame,'parent',{value:host})
  frame.eval(source+'\nservePortalStorage("'+key+'")')
  const send=(origin,from,data,port)=>frame.dispatchEvent(new frame.MessageEvent('message',{origin,source:from,ports:[port],data}))
  let replies=0
  const probe={postMessage(){replies++},close(){}}
  const write={operation:'write',value:session('other')}
  send('https://example.org',host,write,probe)
  send(site,frame,write,probe)
  assert.equal(replies,0)
  assert.equal(frame.localStorage.length,0)
  frame.localStorage.setItem('unrelated','untouched')
  host.localStorage.setItem(key,session('diver'))
  host.MessageChannel=MessageChannel
  const storage=host.eval(source+'\nportalStorage("'+key+'")')
  const iframe=host.document.querySelector('iframe')
  assert.equal(iframe.src,pass+'/portal-session.html')
  iframe.contentWindow.postMessage=(data,target,ports)=>{
    assert.equal(target,pass)
    send(site,host,data,ports[0])
  }
  iframe.onload()
  assert.equal(await storage.getItem(key),session('diver'))
  assert.equal(host.localStorage.getItem(key),null)
  assert.equal(frame.localStorage.getItem(key),session('diver'))
  send(site,host,{operation:'migrate',value:session('old')},probe)
  assert.equal(frame.localStorage.getItem(key),session('diver'))
  await storage.setItem(key,session('new'))
  assert.equal(frame.localStorage.getItem(key),session('new'))
  await storage.removeItem(key)
  assert.equal(frame.localStorage.getItem(key),null)
  assert.equal(frame.localStorage.getItem('unrelated'),'untouched')
})

test('Only the isolated storage frame can be embedded and the portal serves it directly',()=>{
  const {headers,rewrites}=JSON.parse(readFileSync('vercel.json','utf8'))
  const path='/portal-session.html'
  assert.ok(!new RegExp('^'+headers[0].source+'$').test(path))
  assert.ok(!new RegExp('^'+rewrites.find(rule=>rule.destination==='/pass.html').source+'$').test(path))
  const csp=rule=>rule.headers.find(h=>h.key==='Content-Security-Policy').value
  assert.ok(csp(headers[0]).includes("frame-ancestors 'none'"))
  assert.ok(csp(headers.find(rule=>rule.source===path)).includes("frame-ancestors "+site+";"))
})
