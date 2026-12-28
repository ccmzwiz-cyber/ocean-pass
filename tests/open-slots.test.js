import test from 'node:test'
import assert from 'node:assert/strict'
import {week, worthShowing} from '../src/openSlots.js'

test('Open slots cover the next seven Korean days and stay hidden until the week fills up', () => {
  // 한국 시간 2026-12-29 00:30
  const now = new Date('2026-12-28T15:30:00Z')
  const row = (day, slot, state='closed') => ({day, slot, state})
  const days = week([row('2026-12-30','slot-1'), row('2027-01-05','slot-2','pending'), row('2027-01-06','slot-1')], now)
  assert.deepEqual([days[0].key, days[0].label, days[0].weekday, days[6].key], ['2026-12-30','12.30','수','2027-01-05'])
  assert.equal(days[0].slots[0].open, false)
  assert.equal(days[0].slots[1].open, true)
  assert.equal(days[6].slots[1].open, false)
  assert.equal(worthShowing(week([], now)), false)
  assert.equal(worthShowing(days), false)
  const busy = ['slot-1','slot-2','slot-3'].map(slot => row('2026-12-30', slot))
  assert.equal(worthShowing(week(busy, now)), true)
  const noDaytime = days.flatMap(day => ['slot-1','slot-2'].map(slot => row(day.key, slot)))
  assert.equal(worthShowing(week(noDaytime, now)), false)
})
