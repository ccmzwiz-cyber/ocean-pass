// 컨테이너 적재 어림. 실제로 실을 수 있는 부피를 보수적으로 잡는다(20ft 28CBM, 40ft 58CBM).
export const room = {small:28, large:58}
const near = 1e-6

export function fit(cbm) {
  let large = Math.floor((cbm+near)/room.large)
  const rest = Math.max(0, cbm-large*room.large)
  let small = 0
  if (rest > near || !large) { if (rest <= room.small+near) small = 1; else large++ }
  const space = large*room.large+small*room.small
  return {name:[large && `40ft ${large}대`, small && `20ft ${small}대`].filter(Boolean).join(' + '), space, left:Math.max(0, space-cbm), percent:Math.min(100, Math.max(1, Math.round(cbm/space*100)))}
}
// 담은 제품의 부피를 더한다. 부피를 모르는 제품은 빼고 몇 종인지 알려준다.
export function load(lines, volumes) {
  const known = lines.filter(x => volumes.get(x.code) > 0)
  return {cbm:known.reduce((sum, x) => sum+volumes.get(x.code)*x.n, 0), unknown:new Set(lines.filter(x => !(volumes.get(x.code) > 0)).map(x => x.code)).size}
}
export const each = cbm => Math.floor((room.small+near)/cbm)
export const cubic = n => (n < 1 ? n.toFixed(2) : n.toFixed(1))+' CBM'
