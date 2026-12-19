import test from 'node:test'
import assert from 'node:assert/strict'
import {googleRedirect} from '../api/google-redirect.js'

test('GIS redirect relays only a CSRF-checked credential in an uncached same-origin document', async () => {
  const url = 'https://pass.ocean-51.com/api/google-redirect'
  const credential = 'mock.header.signature'
  const submit = (cookie, token, value = credential) => googleRedirect(new Request(url, {
    method: 'POST',
    headers: {cookie},
    body: new URLSearchParams({g_csrf_token: token, credential: value})
  }))
  assert.equal((await googleRedirect(new Request(url))).status, 405)
  for (const [cookie, token, value] of [
    ['g_csrf_token=valid', 'wrong'], ['', 'valid'], ['g_csrf_token=valid', 'valid', '<invalid>']
  ]) {
    const rejected = await submit(cookie, token, value)
    assert.equal(rejected.status, 303)
    assert.equal(rejected.headers.get('location'), '/?google-result=failed')
    assert.equal(await rejected.text(), '')
  }
  const response = await submit('g_csrf_token=valid', 'valid')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.match(await response.text(), /src="\/google-redirect.js"/)
})
