// 빈칸이 남지 않는 벤토 배치. 칸 크기 순서를 정하고, 넓은 칸에는 가로로 긴 사진을 넣는다.
const sets = {
  4:{cycle:[['big','one','one','one','one'], ['one','one','wide'], ['one','one','big','one','one'], ['wide','one','one']], rest:{1:['full'], 2:['wide','wide'], 3:['one','one','wide'], 4:['one','one','one','one']}},
  3:{cycle:[['big','one','one'], ['one','one','one'], ['one','big','one'], ['one','one','one'], ['wide','one']], rest:{1:['full'], 2:['wide','one'], 3:['one','one','one']}}
}
export function plan(ratios, cols) {
  const {cycle, rest} = sets[cols], out = []
  let at = 0
  for (let turn = 0; at < ratios.length; turn++) {
    const left = ratios.length-at
    let shape = cycle[turn%cycle.length]
    if (left < shape.length) shape = rest[left] || cycle.find(s => s.length === left) || rest[Math.max(...Object.keys(rest).map(Number).filter(n => n <= left))]
    const ids = shape.map((_, i) => at+i)
    const main = shape.findIndex(s => s !== 'one')
    if (main >= 0) {
      const widest = ids.reduce((a, b) => ratios[b] > ratios[a]*1.15 ? b : a, ids[main])
      const i = ids.indexOf(widest)
      ;[ids[main], ids[i]] = [ids[i], ids[main]]
    }
    shape.forEach((size, i) => out.push({index:ids[i], size}))
    at += shape.length
  }
  return out
}
