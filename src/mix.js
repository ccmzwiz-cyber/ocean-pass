// 매번 다른 순서로 섞는다. 원래 목록은 바꾸지 않는다.
export function shuffle(list, random = Math.random) {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// 사진은 무작위로, 영상은 그 사이에 고르게 끼워 넣어 한쪽에 몰리지 않게 한다.
export function mix(photos, videos, random = Math.random) {
  const spread = list => list.map((row, i) => ({row, at:(i + random()) / list.length}))
  return [...spread(shuffle(photos, random)), ...spread(videos)].sort((a, b) => a.at - b.at).map(item => item.row)
}
