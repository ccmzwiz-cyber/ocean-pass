// 비대칭 벤토 그리드. 사진 비율에 맞는 칸 크기를 고르되, grid-auto-flow:dense로 채웠을 때 빈칸이 없도록 맞춘다.
export const cell = 1.2 // 한 칸의 가로/세로 비율
const sizes = [[1,1],[1,2],[2,1],[2,2],[2,3]]

// CSS의 dense 배치와 같은 순서(왼쪽 위부터 처음 들어가는 자리)로 채우고 남는 칸을 센다.
export function holes(spans, cols) {
  const rows = []
  const free = (x,y,w,h) => {
    for (let j=y; j<y+h; j++) for (let i=x; i<x+w; i++) if (rows[j]?.[i]) return false
    return true
  }
  let first = 0
  for (const [w,h] of spans) {
    while (rows[first] && rows[first].every(Boolean)) first++
    place: for (let y=first; ; y++) for (let x=0; x+w<=cols; x++) {
      if (!free(x,y,w,h)) continue
      for (let j=y; j<y+h; j++) {
        rows[j] ??= Array(cols).fill(false)
        for (let i=x; i<x+w; i++) rows[j][i] = true
      }
      break place
    }
  }
  return rows.flat().filter(used => !used).length
}

function cost(ratio, index, [w,h]) {
  const crop = Math.log((w*cell/h) / ratio)
  const area = w*h
  // 첫 사진은 크게, 가로 사진은 일곱 장마다 한 번 크게 둔다.
  const accent = index === 0 ? (area < 4 ? 2 : 0) : area < 4 ? 0 : index%7 === 5 && ratio > 1 ? -.4 : area*.2
  return crop*crop*4 + accent
}

export function plan(ratios, cols) {
  if (!ratios.length) return []
  const pick = ratios.map((ratio,index) => sizes.reduce((best,size) => cost(ratio,index,size) < cost(ratio,index,best) ? size : best))
  let empty = holes(pick,cols)
  for (let pass=0; empty && pass<4; pass++) {
    for (let i=pick.length-1; empty && i>=0; i--) {
      let score = empty*6 + cost(ratios[i],i,pick[i])
      for (const size of sizes) {
        const before = pick[i]
        pick[i] = size
        const left = holes(pick,cols)
        const next = left*6 + cost(ratios[i],i,size)
        if (next < score) { score = next; empty = left } else pick[i] = before
      }
    }
  }
  if (!empty) {
    // 빈칸 없이 맞았으면 이웃한 두 장의 칸을 함께 바꿔 보며 많이 잘리는 사진을 줄인다.
    const recent = Math.max(0, pick.length-48)
    for (let i=recent; i<pick.length; i++) for (let j=i+1; j<Math.min(pick.length,i+7); j++) {
      const at = index => cost(ratios[index],index,pick[index])
      if (at(i)+at(j) < .8) continue
      for (const a of sizes) for (const b of sizes) {
        const [x,y] = [pick[i],pick[j]], score = at(i)+at(j)
        pick[i] = a
        pick[j] = b
        if (at(i)+at(j) >= score || holes(pick,cols)) { pick[i] = x; pick[j] = y }
      }
    }
    return pick
  }
  // 맞는 조합이 없으면 같은 크기로 놓고 마지막 사진을 줄 끝까지 늘린다.
  const rest = ratios.length % cols
  return ratios.map((_,index) => [rest && index === ratios.length-1 ? cols-rest+1 : 1, 1])
}
