// 분류 이동 줄. 카탈로그와 상세 화면 위쪽에 같은 모양으로 놓는다.
import {catalog, categories, el, picture} from './data'

export function drawCats(nav, items, current, all) {
  const list = [['', '전체'], ...categories].filter(([k]) => !k || all || items.some(x => x.code[0] === k))
  nav.replaceChildren(...list.map(([k, name]) => {
    const sample = items.find(x => x.code[0] === k && x.photos[0]?.c) || items.find(x => x.code[0] === k)
    return el('a', {href:catalog+(k ? '#'+k : '#all'), 'aria-current':k === current ? 'true' : null}, el('i', {}, sample?.photos[0] ? picture(sample.photos[0], true) : el('b', {lang:'en'}, 'ALL')), name)
  }))
  const on = nav.querySelector('[aria-current]')
  if (on) nav.scrollLeft = on.offsetLeft-(nav.clientWidth-on.offsetWidth)/2
}
