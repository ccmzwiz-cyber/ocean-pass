import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './furniture.css'
import {plan} from './bento'
import {boxBanner, colorBox, factoryBox, fabricBox, inquiryBox, processBox, tradeBanner} from './boxes'
import {drawCats} from './cats'
import {backdrop, categories, chosen, el, icon, load, order, paint, photoUrl, picture, settings, staged, toast, won} from './data'
import {quick} from './quick'
import {add, fly, measure, open, setup} from './quote'
import {askTrade, staff} from './staff'
import {strip} from './strip'

const $ = s => document.querySelector(s)
const list = $('#list'), cats = $('#cats'), stage = $('#stage'), wide = matchMedia('(min-width:900px)'), calm = matchMedia('(prefers-reduced-motion:reduce)')
let items = [], set = settings(), category = '', admin = null, costs = new Map(), boxes = {}
setup()
const watchForm = quick()

// ── 첫 화면: 다섯 칸이 자리를 바꾸며 가운데 제품이 바뀐다 ──
let tiles = [], current = 0, clock, paused = calm.matches
function go(next) {
  current = (next+tiles.length)%tiles.length
  tiles.forEach((t, i) => {
    const slot = (i-current+tiles.length)%tiles.length
    t.dataset.slot = slot
    t.setAttribute('aria-label', slot ? t.item.name+' 크게 보기' : t.item.name+' 자세히')
  })
  stage.parentElement.classList.toggle('onphoto', 'room' in tiles[current].dataset)
  restart()
}
function restart() {
  clearInterval(clock)
  if (!paused && tiles.length > 1) clock = setInterval(() => { if (!document.hidden && !document.querySelector('dialog[open]')) go(current+1) }, 4800)
}
function hero() {
  // 관리자가 고른 사진이 먼저. 다섯 장이 안 되면 앞 순서 제품으로 채운다.
  const pool = chosen(set.hero, items, set)
  for (const item of items) if (pool.length < 5 && item.photos[0] && !pool.some(x => x.item === item)) pool.push({item, photo:item.photos[0]})
  tiles = pool.slice(0, 5).map(({item, photo}, i) => {
    const tile = el('a', {href:item ? '/furniture/'+item.code : '#all', class:'tile '+backdrop(photo, item?.code), 'data-room':photo.c ? null : ''}, picture(photo, true, '', true))
    tile.item = item || {name:'사진'}
    // 작은 사진을 먼저 띄우고 큰 사진이 준비되면 바꾼다.
    const sharp = new Image()
    sharp.src = photoUrl(photo)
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

// ── 제품 ──
function card(item, size, i) {
  const first = item.photos[0], second = staged(item) ? item.photos.slice(1).find(p => !p.c) : item.photos[1]
  const pic = el('div', {class:'pic '+backdrop(first, item.code)}, first ? picture(first, size === 'one', item.name, i < 4) : el('span', {class:'nophoto'}, '사진 준비 중'))
  if (second && matchMedia('(hover:hover)').matches) pic.append(el('div', {class:'second '+backdrop(second, item.code)}, picture(second, size === 'one')))
  const plus = el('button', {type:'button', class:'plus', 'aria-label':item.name+' 견적 추가'}, icon('plus'))
  plus.addEventListener('click', () => {
    add({...item, thumb:first && photoUrl(first, true)})
    fly(pic.querySelector('img'))
    plus.replaceChildren(icon('check')); plus.classList.add('done')
    setTimeout(() => { plus.replaceChildren(icon('plus')); plus.classList.remove('done') }, 1400)
    toast(item.name+' 견적 추가', el('button', {type:'button', onclick:open}, '견적함 보기'))
  })
  return el('article', {class:'card '+size+(item.visible ? '' : ' off'), 'data-code':item.code},
    el('a', {href:'/furniture/'+item.code}, pic, el('div', {class:'cap'}, el('h2', {}, item.name), el('small', {}, item.code), item.price != null && el('b', {}, won(item.price)), costs.has(item.code) && el('b', {class:'cost'}, '$'+costs.get(item.code)))),
    plus, admin?.on && el('button', {type:'button', class:'pen', 'aria-label':item.name+' 수정', onclick:() => admin.edit(item)}, icon('edit')))
}
const first = item => set.hero.some(x => x.code === item.code)
function shown() {
  if (category) return items.filter(x => x.code[0] === category)
  // 전체 보기는 분류를 번갈아 섞어 다양한 제품이 먼저 보이게 한다.
  // 첫 화면에 나온 제품은 조금 뒤로 미룬다.
  const lanes = categories.map(([k]) => items.filter(x => x.code[0] === k).sort((a, b) => first(a)-first(b) || order(a, b))), out = []
  for (let i = 0; out.length < items.length; i++) for (const lane of lanes) if (lane[i]) out.push(lane[i])
  return out
}
function rows(part, cols) {
  const grid = el('div', {class:'grid', style:`--cols:${cols}`})
  grid.append(...plan(part.map(x => x.photos[0]), cols).map(({index, size}, i) => card(part[index], size, i)))
  return grid
}
// 제품 사이사이에 슬라이드와 안내 구역을 끼운다. 분류를 고르면 슬라이드와 문의만 남긴다.
// 배경 없는 제품은 맨 아래에 작은 칸으로 모은다. 두세 줄만 보이고 버튼을 누르면 모두 펼친다.
function moreGoods(goods) {
  if (!goods.length) return null
  const cards = goods.map(x => card(x, 'one', 9)), grid = el('div', {class:'grid', style:`--cols:${wide.matches ? 6 : 3}`}, cards)
  const limit = wide.matches ? 12 : 9
  if (cards.length <= limit+3 || spread) return el('section', {class:'rest'}, el('h2', {}, '더 많은 제품'), grid)
  cards.slice(limit).forEach(x => { x.hidden = true })
  const act = el('div', {class:'act'}, el('button', {type:'button', class:'btn', onclick:() => { spread = true; cards.forEach(x => { x.hidden = false }); act.remove(); cards[limit].querySelector('a').focus({preventScroll:true}) }}, `더 많은 제품 보기 (${cards.length-limit}종)`))
  return el('section', {class:'rest'}, el('h2', {}, '더 많은 제품'), grid, act)
}
let spread = false
function drawGrid() {
  const all = shown(), goods = all.filter(staged), rest = moreGoods(all.filter(x => !staged(x))), cols = wide.matches ? 4 : 3
  if (!all.length) return list.replaceChildren(el('p', {class:'none'}, '등록된 제품이 없습니다.'), boxes.inquiry)
  // 배치 한 바퀴(PC 16개, 휴대폰 14개)가 끝나는 자리에서 끊어 빈칸이 생기지 않게 한다.
  const cuts = category ? (goods.length > 11 ? [8] : []) : wide.matches ? [13, 29, 45] : [14, 28, 42]
  const between = category ? [boxes.strip] : [boxes.strip, boxes.fabric, boxes.fill]
  const out = []
  let at = 0
  cuts.filter(n => n < goods.length).forEach((n, i) => { out.push(rows(goods.slice(at, n), cols), between[i]); at = n })
  if (goods.length > at) out.push(rows(goods.slice(at), cols))
  out.push(...(category && !cuts.length ? [boxes.strip] : []), ...(category ? [] : [boxes.color, boxes.process, boxes.factory]), rest, boxes.trade, boxes.inquiry)
  list.replaceChildren(...out.filter(Boolean))
  watchForm()
}
function choose(quiet) {
  const next = location.hash.slice(1), k = categories.some(([c]) => c === next) ? next : ''
  const changed = k !== category
  category = k; spread = false
  drawCats(cats, items, category, admin?.on)
  if (quiet === true) return
  const update = () => { drawGrid(); if (changed || next === 'all') list.scrollIntoView({block:'start'}) }
  if (changed && document.startViewTransition && !calm.matches) document.startViewTransition(update); else update()
}
window.addEventListener('hashchange', choose)
wide.addEventListener('change', drawGrid)

function render(data) {
  items = data.rows.filter(x => admin?.on || x.visible).sort(order)
  set = data.set
  paint(set)
  measure(items)
  boxes = {strip:strip(chosen(set.slide, items, set)), fabric:fabricBox(chosen(set.fabric, items, set)), fill:boxBanner(chosen(set.plant, items, set)), color:colorBox(items), process:processBox(), factory:factoryBox(chosen(set.plant, items, set)[0]), trade:tradeBanner(() => askTrade(page)), inquiry:inquiryBox()}
  document.body.classList.remove('loading')
  hero(); drawCats(cats, items, category, admin?.on); drawGrid()
}
const place = 'o51-furniture-place'
const recall = () => { try { const x = JSON.parse(sessionStorage.getItem(place)); return x?.hash === location.hash ? x : null } catch { return null } }
window.addEventListener('pagehide', () => { try { sessionStorage.setItem(place, JSON.stringify({hash:location.hash, y:scrollY, spread})) } catch { /* 저장이 막힌 브라우저 */ } })
history.scrollRestoration = 'manual'
async function start() {
  try {
    render(await load())
    // 제품을 보고 뒤로 돌아오면 보던 분류와 자리를 그대로 되살린다.
    const seen = performance.getEntriesByType('navigation')[0]?.type === 'back_forward' && recall()
    if (seen) { choose(true); spread = seen.spread; drawGrid(); scrollTo({top:seen.y, behavior:'instant'}) } else { category = ''; if (location.hash.length > 1) choose() }
  } catch {
    document.body.classList.remove('loading')
    list.replaceChildren(el('p', {class:'none'}, '제품을 불러오지 못했습니다. ', el('button', {type:'button', onclick:start}, '다시 시도')))
  }
}
const page = {refresh:render, ready:a => { admin = a }, category:() => category, trade:state => { costs = state.costs; if (items.length) drawGrid() }}
start().then(() => staff(page))
