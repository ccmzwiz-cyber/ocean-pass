import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import {renderTraining, trainingNow} from '../src/trainingNow.js'

const now = new Date('2027-01-01T10:00:00Z')
const row = (id, date, enrolled, more={}) => ({id, date, timeLabel:'17:00', venueId:'osan', unlimited:false, capacity:8, enrolled, isOpen:true, ...more})
const season = [row('a','2026-12-20',2,{timeLabel:'오후 5시'}), row('b','2026-12-27',1,{timeLabel:'오후 8시'}), row('c','2027-01-03',3)]

test('Training banner shows the nearest joinable session and only real numbers', () => {
  const info = trainingNow(season, now)
  assert.deepEqual([info.id, info.count, info.left, info.countdown, info.label], ['c',3,5,'D-2','이번 주 정기 트레이닝'])
  assert.equal(info.when, '1월 3일(일) 오후 5시')
  assert.equal(info.seats.filter(Boolean).length, 3)
  assert.equal(info.together, 0) // 2명 미만인 날은 빼고, 적은 누적은 숨긴다.
  assert.equal(trainingNow([...season, row('d','2026-12-13',8)], now).together, 10)
  assert.equal(trainingNow(season, new Date('2027-01-03T07:59:00Z')).countdown, '오늘')
  assert.equal(trainingNow(season, new Date('2027-01-03T08:01:00Z')), null)
  assert.equal(trainingNow([row('x','2027-01-03',8), row('y','2027-01-10',2)], now).id, 'y')
  assert.equal(trainingNow([row('x','2027-01-03',3,{isOpen:false})], now), null)
  const label = date => trainingNow([row('x',date,3)], now).label
  assert.deepEqual(['2027-01-03','2027-01-04','2027-01-10','2027-01-11'].map(label), ['이번 주 정기 트레이닝','다음 주 정기 트레이닝','다음 주 정기 트레이닝','다가오는 정기 트레이닝'])
  assert.deepEqual(trainingNow([row('x','2027-01-03',20,{unlimited:true,capacity:null})], now).seats, [])
})

test('Training banner and hero pill open the same session in the portal', t => {
  const dom = new JSDOM(readFileSync('public/hub.html','utf8'))
  const before = globalThis.document
  globalThis.document = dom.window.document
  t.after(() => { globalThis.document = before; dom.window.close() })
  const banner = document.querySelector('.hero + #training-now[hidden]'), pill = document.querySelector('.now-pill[hidden]')
  renderTraining(banner, pill, trainingNow(season, now))
  assert.equal(banner.hidden || pill.hidden, false)
  assert.equal(banner.querySelector('a').href, 'https://pass.ocean-51.com/?training=c')
  assert.equal(pill.href, banner.querySelector('a').href)
  assert.equal(pill.textContent, '이번 주 정기 트레이닝3명 참여 중')
  assert.equal(banner.querySelectorAll('.now-seats i').length, 8)
  renderTraining(banner, pill, trainingNow([row('n','2027-01-03',1)], now))
  assert.equal(banner.querySelector('h2').textContent, '함께할 버디를 기다립니다')
})
