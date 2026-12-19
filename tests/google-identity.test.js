import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash, webcrypto} from 'node:crypto'
import {build} from 'vite'
import {JSDOM} from 'jsdom'

test('GIS submits the raw nonce once and uses a redirect on iOS', async t => {
  const dom = new JSDOM('', {url: 'https://pass.ocean-51.com/', runScripts: 'outside-only'})
  t.after(() => dom.window.close())
  const {window} = dom
  Object.defineProperty(window, 'crypto', {value: webcrypto})
  window.TextEncoder = TextEncoder
  const calls = []
  window.testAuth = {signInWithIdToken: async params => {
    calls.push(params)
    return {data: {session: {}}, error: null}
  }}
  const [built] = await build({
    configFile: false,
    logLevel: 'silent',
    define: {'import.meta.env.VITE_GOOGLE_AUTH_MODE': '"gis"'},
    plugins: [{
      name: 'mock-auth',
      enforce: 'pre',
      resolveId(id) { if (id === './supabase') return '\0mock-auth' },
      load(id) { if (id === '\0mock-auth') return 'export const supabase = {auth: window.testAuth}' }
    }],
    build: {write: false, lib: {entry: 'src/lib/googleIdentity.js', formats: ['iife'], name: 'GIS'}}
  })
  const gis = window.eval(built.output.find(item => item.type === 'chunk').code + '\nGIS')
  const {nonce, hashedNonce} = await gis.createGoogleNonce()
  assert.equal(hashedNonce, createHash('sha256').update(nonce).digest('hex'))
  assert.notEqual((await gis.createGoogleNonce()).nonce, nonce)
  assert.equal(gis.needsGoogleRedirect({userAgent: 'iPhone', maxTouchPoints: 5}), true)
  assert.equal(gis.needsGoogleRedirect({userAgent: 'Macintosh', maxTouchPoints: 5}), true)
  assert.equal(gis.needsGoogleRedirect({userAgent: 'Macintosh', maxTouchPoints: 0}), false)
  gis.saveGoogleChallenge(nonce)
  window.sessionStorage.setItem('o51:google-credential', 'mock.id.token')
  window.history.replaceState(null, '', '/?google-result=received')
  await gis.finishGoogleRedirect()
  await gis.finishGoogleRedirect()
  assert.equal(calls.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), {provider: 'google', token: 'mock.id.token', nonce})
  assert.equal(window.sessionStorage.getItem('o51:google-challenge'), null)
  assert.equal(window.sessionStorage.getItem('o51:google-credential'), null)
  assert.equal(window.location.search, '')
})
