import test from 'node:test'
import assert from 'node:assert/strict'
import {collage, groups} from '../src/bento.js'

const near = (a,b) => Math.abs(a-b) < .5

function filled({boxes,height}, width, gap, slack=.001) {
  // 칸이 서로 겹치지 않고, 간격까지 더하면 바깥 사각형을 빈틈없이 채운다.
  for (const [i,a] of boxes.entries()) {
    assert.ok(a.x > -.5 && a.y > -.5 && a.x+a.w < width+.5 && a.y+a.h < height+.5)
    for (const b of boxes.slice(i+1)) assert.ok(
      a.x+a.w < b.x+.5 || b.x+b.w < a.x+.5 || a.y+a.h < b.y+.5 || b.y+b.h < a.y+.5)
  }
  assert.ok(boxes.some(b => near(b.x,0) && near(b.y,0)))
  assert.ok(boxes.some(b => near(b.x+b.w,width) && near(b.y+b.h,height)))
  const area = boxes.reduce((sum,b) => sum+(b.w+gap)*(b.h+gap),0)
  assert.ok(Math.abs(area/((width+gap)*(height+gap))-1) < slack)
}

test('Collages fill the frame with mixed sizes and barely crop any photo', () => {
  let seed = 7
  const random = () => (seed = seed*16807 % 2147483647) / 2147483647
  for (const width of [350,800,1180]) for (let count=1; count<=30; count++) {
    const ratios = Array.from({length:count}, () => [.56,.56,.75,1,1.33,1.78][Math.floor(random()*6)])
    const layout = collage(ratios,width,8)
    assert.equal(layout.boxes.length,count)
    filled(layout,width,8)
    layout.boxes.forEach((box,i) => assert.ok(Math.abs(Math.log(box.w/box.h/ratios[i])) < .35))
    if (count > 4) {
      const areas = layout.boxes.map(box => box.w*box.h)
      assert.ok(Math.max(...areas)/Math.min(...areas) > 2)
    }
  }
  filled(collage([.56,.56,.75,.56,1.33],350,8,430),350,8,.02)
  assert.equal(Math.round(collage([.56,.56,.75,.56,1.33],350,8,430).height),430)
  assert.deepEqual(groups(12,true),[5,4,3])
  assert.deepEqual(groups(13,true),[5,4,4])
  assert.deepEqual(groups(1,true),[1])
  // 더 불러와도 앞의 사진은 움직이지 않는다.
  const all = Array(24).fill(.56)
  assert.deepEqual(collage(all.slice(0,12),350,8).boxes, collage(all,350,8).boxes.slice(0,12))
})
