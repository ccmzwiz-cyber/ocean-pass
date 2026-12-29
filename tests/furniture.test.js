import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import test from 'node:test'
import {plan} from '../src/furniture/bento.js'

const area = {one:1, wide:2, big:4}
test('bento shows every product once and always fills whole rows', () => {
  for (const cols of [3, 4]) for (let n = 1; n < 120; n++) {
    const cells = plan(Array.from({length:n}, (_, i) => .5+i%5/2), cols)
    assert.deepEqual(cells.map(c => c.index).sort((a, b) => a-b), Array.from({length:n}, (_, i) => i))
    const used = cells.reduce((sum, c) => sum+(c.size === 'full' ? cols : area[c.size]), 0)
    assert.equal(used%cols, 0, `${cols}열 ${n}개`)
  }
})

test('container estimate picks the smallest set and skips unknown volumes', async () => {
  const {each, fit, load} = await import('../src/furniture/container.js')
  assert.equal(fit(.2).name, '20ft 1대'); assert.equal(fit(28).percent, 100)
  assert.equal(fit(28.1).name, '40ft 1대'); assert.equal(fit(58).name, '40ft 1대')
  assert.equal(fit(60).name, '40ft 1대 + 20ft 1대'); assert.equal(fit(100).name, '40ft 2대'); assert.equal(fit(116).name, '40ft 2대')
  for (let n = .1; n < 400; n += .7) { const x = fit(n); assert.ok(x.space >= n && x.left >= 0 && x.percent <= 100) }
  const sum = load([{code:'A', n:3}, {code:'B', n:9}, {code:'B', n:1}], new Map([['A', .5]]))
  assert.equal(sum.cbm, 1.5); assert.equal(sum.unknown, 1); assert.equal(each(.224), 125)
})

test('factory prices never enter the public repository or the public query', () => {
  const data = readFileSync('src/furniture/data.js', 'utf8')
  assert.doesNotMatch(data, /furniture_cost|usd/)
  assert.doesNotMatch(readFileSync('supabase/migrations/20261230010000_furniture_trade.sql', 'utf8'), /insert into public\.o51_furniture_cost/)
})

test('furniture stays out of search until launch and routes product codes', () => {
  for (const file of ['furniture/index.html', 'furniture/catalog.html', 'furniture/item.html']) assert.match(readFileSync(file, 'utf8'), /name="robots" content="noindex"/)
  const {rewrites} = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const rule = rewrites.findIndex(r => r.destination === '/furniture/item.html')
  assert.ok(rule >= 0 && rule < rewrites.findIndex(r => r.destination === '/pass.html'))
  const list = rewrites.findIndex(r => r.destination === '/furniture/catalog.html')
  assert.ok(list >= 0 && list < rewrites.findIndex(r => r.destination === '/pass.html'))
  assert.ok(existsSync('public/furniture/p/B-0001-1.webp') && existsSync('public/furniture/p/B-0001-1-s.webp'))
})

test('furniture host serves its own short addresses and never falls back to the reservation app', () => {
  const {rewrites, redirects} = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const mine = x => x.has?.[0].value === 'furniture.ocean-51.com'
  assert.deepEqual(rewrites.filter(mine).map(r => [r.source, r.destination]), [['/', '/furniture/index.html'], ['/catalog', '/furniture/catalog.html'], ['/:code([A-Z]-\\d{4})', '/furniture/item.html']])
  assert.deepEqual(redirects.filter(mine).map(r => [r.source, r.destination]), [['/furniture', '/'], ['/furniture/catalog', '/catalog'], ['/furniture/:code([A-Z]-\\d{4})', '/:code']])
  assert.ok(rewrites.find(r => r.destination === '/pass.html').missing.some(m => m.value === 'furniture.ocean-51.com'))
})
