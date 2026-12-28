import test from 'node:test'
import assert from 'node:assert/strict'
import {mix, shuffle} from '../src/mix.js'

test('Gallery photos are shuffled and videos stay spread between them', () => {
  const photos = Array.from({length:24}, (_, i) => 'p' + i), videos = ['v0','v1','v2','v3']
  const rows = mix(photos, videos)
  assert.deepEqual([...rows].sort(), [...photos, ...videos].sort())
  assert.deepEqual(rows.filter(row => row[0] === 'v'), videos)
  for (let i = 0; i < 4; i++) assert.ok(rows.slice(0, 7*(i + 1) + 1).filter(row => row[0] === 'v').length >= i)
  assert.notDeepEqual(shuffle(photos), photos)
  assert.equal(photos[0], 'p0')
  assert.deepEqual(mix([], []), [])
})
