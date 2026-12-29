// 홈페이지 IN ACTION처럼 가운데 사진이 크게 서고 저절로 넘어가는 슬라이드.
// 관리자가 '자동 슬라이드'로 체크한 사진만 나온다. 셋보다 적으면 구역을 만들지 않는다.
import {el, icon, photoUrl} from './data'

export function strip(list, title, note) {
  if (list.length < 3) return null
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  const all = [...list]
  while (all.length < 9) all.push(...list)
  const n = all.length, seat = []
  let at = 0, clock, paused = calm, near = false, held = false
  const cards = all.map(({photo, item}, i) => {
    const node = el(item ? 'a' : 'div', {class:'slide panel', href:item && '/furniture/'+item.code, 'aria-label':item && `${item.name} ${item.code}`, draggable:'false'}, el('img', {alt:'', class:photo.c ? 'cut'+(photo.w ? ' white' : '') : 'fill', draggable:'false', 'data-src':photoUrl(photo)}))
    node.addEventListener('click', event => { if (moved) return event.preventDefault(); if (i !== at) { event.preventDefault(); go(i) } })
    return node
  })
  const stage = el('div', {class:'slides'}, cards), name = el('p', {class:'slidename'})
  function go(next) {
    at = (next%n+n)%n
    cards.forEach((card, i) => {
      let d = ((i-at)%n+n)%n
      if (d > n/2) d -= n
      const far = Math.abs(d)
      // 끝에서 반대쪽 끝으로 옮겨 가는 카드는 보이지 않게 자리만 바꾼다.
      card.style.transition = seat[i] != null && Math.abs(seat[i]-d) > 2 ? 'none' : ''
      card.style.transform = `translateX(calc(-50% + ${d}*var(--step))) scale(${far ? Math.max(.6, .92-far*.08) : 1})`
      card.style.zIndex = 9-far
      card.style.opacity = far > 3 ? 0 : 1
      card.toggleAttribute('inert', far > 3)
      card.tabIndex = d ? -1 : 0
      seat[i] = d
    })
    const {item} = all[at]
    name.replaceChildren(...(item ? [el('b', {}, item.name), ' '+item.code] : []))
    run()
  }
  function run() {
    clearInterval(clock)
    if (!paused && near && !held) clock = setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) go(at+1) }, 2800)
  }
  let from = null, moved = false
  stage.addEventListener('pointerdown', e => { from = e.clientX; moved = false })
  stage.addEventListener('pointermove', e => { if (from != null && Math.abs(e.clientX-from) > 8) moved = true })
  stage.addEventListener('pointerup', e => { if (from != null && Math.abs(e.clientX-from) > 40) go(at+(e.clientX < from ? 1 : -1)); from = null; setTimeout(() => { moved = false }) })
  stage.addEventListener('pointercancel', () => { from = null; moved = false })
  stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { held = true; run() } })
  stage.addEventListener('pointerleave', () => { held = false; from = null; run() })
  const pause = el('button', {type:'button', onclick:() => { paused = !paused; show(); run() }})
  const show = () => { pause.replaceChildren(icon(paused ? 'play' : 'pause')); pause.setAttribute('aria-label', paused ? '자동 넘김 켜기' : '자동 넘김 멈추기') }
  const box = el('section', {class:'strip-box', 'aria-label':'사진 슬라이드'},
    el('header', {}, el('div', {}, el('h2', {class:'shout', lang:'en'}, title, el('i')), note && el('p', {}, note))), stage,
    el('footer', {}, name, el('div', {class:'arrows'}, pause, el('button', {type:'button', 'aria-label':'이전 사진', onclick:() => go(at-1)}, icon('left')), el('button', {type:'button', 'aria-label':'다음 사진', onclick:() => go(at+1)}, icon('right')))))
  new IntersectionObserver(([e]) => { near = e.isIntersecting; run() }).observe(box)
  // 가까이 왔을 때 한꺼번에 불러와 넘어가는 순간 빈 카드가 보이지 않게 한다.
  new IntersectionObserver(([e], watch) => { if (!e.isIntersecting) return; watch.disconnect(); box.querySelectorAll('[data-src]').forEach(x => { x.src = x.dataset.src }) }, {rootMargin:'700px'}).observe(box)
  show(); go(0)
  return box
}
