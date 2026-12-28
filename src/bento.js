// 몬드리안식 사진 배치. 묶음마다 가로·세로로 나눈 여러 구도를 만들어 보고,
// 사진 비율을 거의 그대로 지키면서 크고 작은 칸이 섞이는 구도를 고른다. 바깥선은 항상 꽉 찬 사각형이다.
function random(seed) {
  let value = seed*7919 + 17
  return () => (value = value*16807 % 2147483647) / 2147483647
}

// 숫자는 사진 번호, {row, kids}는 나란히(row) 또는 위아래로 놓은 칸.
function split(ids, row, next) {
  if (ids.length === 1) return ids[0]
  const count = ids.length > 2 && next() < .45 ? 3 : 2
  const cuts = new Set()
  while (cuts.size < count-1) cuts.add(1 + Math.floor(next()*(ids.length-1)))
  const edges = [0, ...[...cuts].sort((a,b) => a-b), ids.length]
  return {row, kids:edges.slice(1).map((end,i) => split(ids.slice(edges[i],end), !row, next))}
}

// 각 칸의 너비를 '높이*a + b'로 나타내면 간격까지 포함해 한 번에 풀린다.
function measure(node, ratios, gap) {
  if (typeof node === 'number') return {a:ratios[node], b:0}
  const parts = node.parts = node.kids.map(kid => measure(kid,ratios,gap))
  const gaps = gap*(parts.length-1)
  if (node.row) return {a:parts.reduce((sum,p) => sum+p.a,0), b:parts.reduce((sum,p) => sum+p.b,gaps)}
  const inverse = parts.reduce((sum,p) => sum+1/p.a,0)
  return {a:1/inverse, b:(parts.reduce((sum,p) => sum+p.b/p.a,0)-gaps)/inverse}
}

function place(node, x, y, w, h, gap, boxes) {
  if (typeof node === 'number') { boxes[node] = {x,y,w,h}; return }
  node.kids.forEach((kid,i) => {
    const {a,b} = node.parts[i]
    if (node.row) {
      const width = a*h+b
      place(kid,x,y,width,h,gap,boxes)
      x += width+gap
    } else {
      const height = (w-b)/a
      place(kid,x,y,w,height,gap,boxes)
      y += height+gap
    }
  })
}

const shape = node => typeof node === 'number' ? '1' : (node.row ? 'R' : 'C')+'('+node.kids.map(shape)+')'

function band(ratios, width, gap, {narrow, target, avoid, seed}) {
  const next = random(seed)
  const minimum = width*(narrow ? .28 : .14)
  let best
  for (let trial=0; trial<900; trial++) {
    const ids = ratios.map((_,i) => i)
    for (let i=ids.length-1; i>0; i--) {
      const j = Math.floor(next()*(i+1))
      ;[ids[i],ids[j]] = [ids[j],ids[i]]
    }
    // 세로 사진은 조금만 낮추고 가로 사진은 조금만 좁혀 다양한 비율을 만든다.
    const used = ratios.map(ratio => {
      const roll = next()
      return roll < .5 ? ratio : ratio * (ratio < 1 ? 1+roll*.35 : 1.15-roll*.35)
    })
    const tree = split(ids, next() < .6, next)
    const {a,b} = measure(tree,used,gap)
    const height = (width-b)/a
    if (!(height > 0)) continue
    const boxes = []
    place(tree,0,0,width,height,gap,boxes)
    if (boxes.some(box => box.w <= 0 || box.h <= 0)) continue
    const areas = boxes.map(box => box.w*box.h)
    const contrast = Math.max(...areas)/Math.min(...areas)
    const code = shape(tree)
    let cost = 7*Math.log(width/height/target)**2
    cost += used.reduce((sum,ratio,i) => sum+Math.log(ratio/ratios[i])**2,0)*3
    cost += boxes.reduce((sum,box) => sum+Math.max(0,1-Math.min(box.w,box.h*1.3)/minimum)*6,0)
    if (ratios.length > 2) cost += contrast < 2.2 ? (2.2-contrast)*1.6 : contrast > 7 ? (contrast-7)*.3 : 0
    if (code === avoid) cost += 1.5
    if (!best || cost < best.cost) best = {cost,boxes,height,code}
  }
  return best
}

// 앞 묶음은 뒤에 사진이 더 붙어도 그대로라 '더 보기'를 눌러도 이미 본 사진이 움직이지 않는다.
export function groups(count, narrow) {
  const pattern = narrow ? [5,4,3] : [7,5]
  const list = []
  for (let left=count, i=0; left>0; i++) {
    const size = Math.min(left,pattern[i%pattern.length])
    if (size < 3 && list.length) list[list.length-1] += size
    else list.push(size)
    left -= size
  }
  return list
}

// fit을 주면 전체를 한 묶음으로 보고 그 높이에 정확히 맞춘다.
export function collage(ratios, width, gap, fit) {
  const narrow = width < 640
  const boxes = []
  let top = 0, start = 0, avoid
  for (const [index,size] of (fit ? [ratios.length] : groups(ratios.length,narrow)).entries()) {
    const set = ratios.slice(start,start+size)
    // 사진 한두 장은 비율대로, 여러 장은 화면에 알맞은 높이로 맞춘다.
    const target = fit ? width/fit : size < 3 ? set.reduce((sum,r) => sum+r,0) : narrow ? [.72,.95,.85][index%3] : [1.75,2.1][index%2]
    const found = band(set,width,gap,{narrow,target,avoid,seed:index*31+size})
    const scale = fit ? fit/found.height : 1
    for (const box of found.boxes) boxes.push({...box, y:top+box.y*scale, h:box.h*scale})
    top += found.height*scale + gap
    avoid = found.code
    start += size
  }
  return {boxes, height:Math.max(0,top-gap)}
}

// 계산한 자리에 놓는다. 위아래가 잘리는 사진은 얼굴이 있는 위쪽을 남긴다.
export function put(element, box, ratio) {
  Object.assign(element.style, {left:box.x+'px', top:box.y+'px', width:box.w+'px', height:box.h+'px'})
  element.style.setProperty('--focus', ratio < box.w/box.h ? '50% 28%' : '50% 50%')
}
