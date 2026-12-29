// 빈칸이 남지 않는 벤토 배치. 칸 크기 순서를 정하고, 큰 칸에는 비율이 가장 잘 맞아 덜 잘리는 사진을 넣는다.
const sets = {
  4:{cycle:[['big','one','one','one','one'], ['one','one','wide'], ['one','one','big','one','one'], ['wide','one','one']], rest:{1:['full'], 2:['wide','wide'], 3:['one','one','wide'], 4:['one','one','one','one']}},
  3:{cycle:[['big','one','one'], ['one','one','one'], ['one','big','one'], ['one','one','one'], ['wide','one']], rest:{1:['full'], 2:['wide','one'], 3:['one','one','one']}}
}
const target = {big:.95, wide:1.95, full:3.1}
// 배경 없는 제품은 잘리지 않으므로 비율 차이를 덜 따지되, 비슷하면 실제 공간 사진을 앞세운다.
const miss = (photo, size) => { const gap = Math.abs(Math.log((photo?.r || 1)/target[size])); return photo && !photo.c ? gap : gap*.4+.15 }
export function plan(photos, cols) {
  const {cycle, rest} = sets[cols], out = []
  let at = 0
  for (let turn = 0; at < photos.length; turn++) {
    const left = photos.length-at
    let shape = cycle[turn%cycle.length]
    if (left < shape.length) shape = rest[left] || cycle.find(s => s.length === left) || rest[Math.max(...Object.keys(rest).map(Number).filter(n => n <= left))]
    const ids = shape.map((_, i) => at+i)
    const main = shape.findIndex(s => s !== 'one')
    if (main >= 0) {
      const best = ids.reduce((a, b) => miss(photos[b], shape[main]) < miss(photos[a], shape[main])-.05 ? b : a, ids[main])
      const i = ids.indexOf(best)
      ;[ids[main], ids[i]] = [ids[i], ids[main]]
    }
    shape.forEach((size, i) => out.push({index:ids[i], size}))
    at += shape.length
  }
  return out
}
