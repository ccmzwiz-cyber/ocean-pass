import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import test from 'node:test'
import {plan} from '../src/furniture/bento.js'

const area = {one:1, wide:2, big:4}
test('bento shows every product once and always fills whole rows', () => {
  for (const cols of [2, 4]) for (let n = 1; n < 120; n++) {
    const cells = plan(Array.from({length:n}, (_, i) => .5+i%5/2), cols)
    assert.deepEqual(cells.map(c => c.index).sort((a, b) => a-b), Array.from({length:n}, (_, i) => i))
    // 휴대폰(2열)의 큰 칸은 한 줄을 모두 쓴다.
    const used = cells.reduce((sum, c) => sum+(c.size === 'full' || (cols === 2 && c.size === 'big') ? cols : area[c.size]), 0)
    assert.equal(used%cols, 0, `${cols}열 ${n}개`)
  }
})

test('furniture stays out of search until launch and routes product codes', () => {
  for (const file of ['furniture/index.html', 'furniture/item.html']) assert.match(readFileSync(file, 'utf8'), /name="robots" content="noindex"/)
  const {rewrites} = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const rule = rewrites.findIndex(r => r.destination === '/furniture/item.html')
  assert.ok(rule >= 0 && rule < rewrites.findIndex(r => r.destination === '/pass.html'))
  assert.ok(existsSync('public/furniture/p/B-0001-1.webp') && existsSync('public/furniture/p/B-0001-1-s.webp'))
})
