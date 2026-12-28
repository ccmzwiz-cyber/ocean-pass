import test from 'node:test'
import assert from 'node:assert/strict'
import {holes, plan} from '../src/bento.js'

test('Bento layouts always fill the rectangle and give portraits tall tiles', () => {
  assert.equal(holes([[2,2],[1,1],[1,1],[2,1]],4), 0)
  assert.equal(holes([[2,2],[1,1]],4), 3)
  let seed = 7
  const random = () => (seed = seed*16807 % 2147483647) / 2147483647
  for (const cols of [2,3,4]) for (let count=1; count<=40; count++) {
    const ratios = Array.from({length:count}, () => [.56,.75,1,1.33,1.5,1.78][Math.floor(random()*6)])
    const spans = plan(ratios,cols)
    assert.equal(spans.length, count)
    assert.ok(spans.every(([w]) => w<=cols))
    assert.equal(holes(spans,cols), 0, cols+'열 '+count+'장')
  }
  const spans = plan([1.5,.6,1.33,.6,1.33,1.33,1.33,.6,1.33,1.33],4)
  assert.ok(spans[0][0]*spans[0][1] >= 4)
  assert.ok([1,3,7].filter(index => spans[index][1] > spans[index][0]).length >= 2)
})
