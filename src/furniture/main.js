import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './furniture.css'
import {plan} from './bento'
import {categories, el, icon, load, order, panel, photoUrl, picture, toast, won} from './data'
import {add, fly, open, setup} from './quote'
import {staff} from './staff'

const $ = s => document.querySelector(s)
const grid = $('#grid'), cats = $('#cats'), stage = $('#stage'), wide = matchMedia('(min-width:900px)'), calm = matchMedia('(prefers-reduced-motion:reduce)')
let items = [], category = '', admin = null
setup()

// ── 첫 화면: 다섯 칸이 자리를 바꾸며 가운데 제품이 바뀐다 ──
let tiles = [], current = 0, clock, paused = calm.matches
function go(next) {
  current = (next+tiles.length)%tiles.length
  tiles.forEach((t, i) => {
    const slot = (i-current+tiles.length)%tiles.length
    t.dataset.slot = slot
    t.setAttribute('aria-label', slot ? t.item.name+' 크게 보기' : t.item.name+' 자세히')
  })
  stage.parentElement.dataset.tone = tiles[current].dataset.panel
  restart()
}
function restart() {
  clearInterval(clock)
  if (!paused && tiles.length > 1) clock = setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) go(current+1) }, 4800)
}
function hero() {
  const chosen = items.filter(x => x.hero && x.photos[0]), pool = [...chosen, ...items.filter(x => !x.hero && x.photos[0]?.c)].slice(0, 5)
  tiles = pool.map((item, i) => {
    const tile = el('a', {href:'/furniture/'+item.code, class:'tile', 'data-panel':panel(item.photos[0], i === 2 ? 1 : 0)}, picture(item.photos[0], true, '', true))
    tile.item = item
    // 작은 사진을 먼저 띄우고 큰 사진이 준비되면 바꾼다.
    const sharp = new Image()
    sharp.src = photoUrl(item.photos[0])
    sharp.decode().then(() => { tile.querySelector('img').src = sharp.src }, () => {})
    tile.addEventListener('click', event => { if (tile.dataset.slot !== '0') { event.preventDefault(); go(i) } })
    return tile
  })
  stage.replaceChildren(...tiles)
  if (tiles.length) go(0)
}
stage.addEventListener('pointermove', event => {
  if (calm.matches || event.pointerType === 'touch') return
  const box = stage.getBoundingClientRect()
  stage.style.setProperty('--x', ((event.clientX-box.left)/box.width-.5).toFixed(3))
  stage.style.setProperty('--y', ((event.clientY-box.top)/box.height-.5).toFixed(3))
})
let startX = null
stage.addEventListener('touchstart', e => { startX = e.touches[0].clientX }, {passive:true})
stage.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX-startX; if (Math.abs(d) > 46) go(current+(d < 0 ? 1 : -1)) }, {passive:true})
const pause = $('#pause')
function showPause() { pause.replaceChildren(icon(paused ? 'play' : 'pause')); pause.setAttribute('aria-label', paused ? '자동 넘김 켜기' : '자동 넘김 멈추기') }
pause.addEventListener('click', () => { paused = !paused; showPause(); restart() })
showPause()

// ── 분류 ──
function drawCats() {
  const list = [['', '전체'], ...categories].filter(([k]) => !k || admin?.on || items.some(x => x.code[0] === k))
  cats.replaceChildren(...list.map(([k, name]) => {
    const sample = items.find(x => (!k || x.code[0] === k) && x.photos[0]?.c) || items.find(x => !k || x.code[0] === k)
    return el('a', {href:k ? '#'+k : '#all', 'aria-current':k === category ? 'true' : null}, el('i', {}, sample?.photos[0] && k ? picture(sample.photos[0], true) : el('b', {lang:'en'}, 'ALL')), name)
  }))
}

// ── 제품 ──
function card(item, size, i) {
  const first = item.photos[0], second = item.photos[1]
  const pic = el('div', {class:'pic '+panel(first, i)}, first ? picture(first, size === 'one', item.name, i < 4) : el('span', {class:'nophoto'}, '사진 준비 중'))
  if (second && matchMedia('(hover:hover)').matches) pic.append(el('div', {class:'second '+panel(second, i)}, picture(second, size === 'one')))
  const plus = el('button', {type:'button', class:'plus', 'aria-label':item.name+' 견적 추가'}, icon('plus'))
  plus.addEventListener('click', () => {
    add({...item, thumb:first && photoUrl(first, true)})
    fly(pic.querySelector('img'))
    plus.replaceChildren(icon('check')); plus.classList.add('done')
    setTimeout(() => { plus.replaceChildren(icon('plus')); plus.classList.remove('done') }, 1400)
    toast(item.name+' 견적 추가', el('button', {type:'button', onclick:open}, '견적함 보기'))
  })
  return el('article', {class:'card '+size+(item.visible ? '' : ' off'), 'data-code':item.code},
    el('a', {href:'/furniture/'+item.code}, pic, el('div', {class:'cap'}, el('h2', {}, item.name), el('small', {}, item.code), item.price != null && el('b', {}, won(item.price)))),
    plus, admin?.on && el('button', {type:'button', class:'pen', 'aria-label':item.name+' 수정', onclick:() => admin.edit(item)}, icon('edit')))
}
function shown() {
  if (category) return items.filter(x => x.code[0] === category)
  // 전체 보기는 분류를 번갈아 섞어 다양한 제품이 먼저 보이게 한다.
  // 첫 화면에 나온 제품은 조금 뒤로 미룬다.
  const lanes = categories.map(([k]) => items.filter(x => x.code[0] === k).sort((a, b) => a.hero-b.hero || order(a, b))), out = []
  for (let i = 0; out.length < items.length; i++) for (const lane of lanes) if (lane[i]) out.push(lane[i])
  return out
}
function drawGrid() {
  const list = shown(), cols = wide.matches ? 4 : 2
  grid.style.setProperty('--cols', cols)
  grid.replaceChildren(...plan(list.map(x => x.photos[0]?.r || 1), cols).map(({index, size}, i) => card(list[index], size, i)))
  if (!list.length) grid.append(el('p', {class:'none'}, '등록된 제품이 없습니다.'))
}
function choose() {
  const next = location.hash.slice(1), k = categories.some(([c]) => c === next) ? next : ''
  const changed = k !== category
  category = k
  drawCats()
  const update = () => { drawGrid(); if (changed || next === 'all') $('#list').scrollIntoView({block:'start'}) }
  if (changed && document.startViewTransition && !calm.matches) document.startViewTransition(update); else update()
}
window.addEventListener('hashchange', choose)
wide.addEventListener('change', drawGrid)

function render(rows) {
  items = rows.filter(x => admin?.on || x.visible).sort(order)
  document.body.classList.remove('loading')
  hero(); drawCats(); drawGrid()
}
async function start() {
  try {
    const rows = await load()
    render(rows)
    category = ''; if (location.hash.length > 1) choose()
  } catch {
    document.body.classList.remove('loading')
    grid.replaceChildren(el('p', {class:'none'}, '제품을 불러오지 못했습니다. ', el('button', {type:'button', onclick:start}, '다시 시도')))
  }
}
start().then(() => staff({refresh:rows => render(rows), ready:a => { admin = a }, category:() => category}))
