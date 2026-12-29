import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CookieJar,JSDOM} from 'jsdom'

const source = readFileSync('src/lib/siteSession.js','utf8').replaceAll('export ','')
const site = 'https://ocean-51.com/'
const pass = 'https://pass.ocean-51.com/'
const key = 'sb-test-auth-token'
const session = (id,extra='')=>JSON.stringify({user:{id,name:'다이버'+extra}})

function open(url, cookieJar) {
  const {window}=new JSDOM('',{url,cookieJar,runScripts:'outside-only'})
  Object.assign(window,{TextEncoder,TextDecoder,Uint8Array})
  return {window,storage:window.eval(source+'\nsharedStorage("'+key+'")')}
}

test('The website and the portal share one login even when their localStorage is separate',()=>{
  const jar=new CookieJar()
  const home=open(site,jar), portal=open(pass,jar)
  home.storage.setItem(key,session('diver'))
  assert.equal(portal.storage.getItem(key),session('diver'))
  // 긴 세션은 여러 쿠키로 나누고, 짧아지면 남은 조각을 지운다.
  const long=session('diver','가'.repeat(3000))
  portal.storage.setItem(key,long)
  assert.equal(home.storage.getItem(key),long)
  portal.storage.setItem(key,session('diver'))
  assert.equal(home.storage.getItem(key),session('diver'))
  assert.match(home.window.document.cookie,/o51_auth=1/)
  // 한쪽에서 로그아웃하면 다른 쪽의 사본으로 되살아나지 않는다.
  home.storage.removeItem(key)
  assert.equal(portal.storage.getItem(key),null)
  assert.equal(portal.window.localStorage.getItem(key),null)
  assert.doesNotMatch(home.window.document.cookie,/auth-token/)
})

test('Existing portal logins move to the shared session and unrelated keys stay local',()=>{
  const jar=new CookieJar()
  const portal=open(pass,jar)
  portal.window.localStorage.setItem(key,session('member'))
  assert.equal(portal.storage.getItem(key),session('member'))
  assert.equal(open(site,jar).storage.getItem(key),session('member'))
  portal.storage.setItem(key+'-code-verifier','local-only')
  assert.equal(portal.storage.getItem(key+'-code-verifier'),'local-only')
  assert.doesNotMatch(portal.window.document.cookie,/verifier/)
  const outsider=open('https://example.org/',jar)
  assert.equal(outsider.storage.getItem(key),null)
})

test('Returning to a page after the account changed elsewhere refreshes it once',()=>{
  const jar=new CookieJar()
  const home=open(site,jar), portal=open(pass,jar)
  let changes=0
  portal.window.changed=()=>changes++
  portal.window.eval(source+'\nwatchAccount(sharedStorage("'+key+'"),"'+key+'",window.changed)')
  Object.defineProperty(portal.window.document,'hidden',{value:false})
  home.storage.setItem(key,session('diver'))
  portal.window.dispatchEvent(new portal.window.Event('focus'))
  portal.window.dispatchEvent(new portal.window.Event('focus'))
  assert.equal(changes,1)
})

test('Every page refuses to be embedded',()=>{
  const {headers}=JSON.parse(readFileSync('vercel.json','utf8'))
  // 뒤에 오는 규칙(사진 캐시)은 보안 정책을 바꾸지 않아야 한다.
  assert.ok(headers.slice(1).every(rule=>rule.headers.every(h=>h.key==='Cache-Control')))
  assert.equal(headers[0].source,'/(.*)')
  assert.ok(headers[0].headers.find(h=>h.key==='Content-Security-Policy').value.includes("frame-ancestors 'none'"))
})
