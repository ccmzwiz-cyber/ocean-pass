import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './furniture.css'
import {cubic, each} from './container'
import {boxBanner, fabricBox, factoryBox, processBox, tradeBanner} from './boxes'
import {drawCats} from './cats'
import {backdrop, brand, catalog, categoryOf, chosen, colors, el, icon, load, order, paint, photoUrl, picture, staged, points, settings, toast, won} from './data'
import {add, fly, measure, open, optionText, setup, stepper} from './quote'
import {askTrade, staff} from './staff'
import {strip} from './strip'

const root = document.getElementById('item')
const code = (location.pathname.match(/[A-Z]-\d{4}/) || new URLSearchParams(location.search).get('code')?.match(/^[A-Z]-\d{4}$/) || [''])[0]
let items = [], set = settings(), item, admin = null, trade = {state:'', costs:new Map()}
setup()

// ── 사진 크게 보기 ──
function zoom(start) {
  const strip = el('div', {class:'strip', tabindex:'0'}, item.photos.map(p => el('div', {}, picture(p, false, item.name))))
  const count = el('span')
  const at = () => Math.round(strip.scrollLeft/strip.clientWidth)
  const show = () => { count.textContent = `${at()+1} / ${item.photos.length}` }
  const move = d => strip.scrollTo({left:(at()+d)*strip.clientWidth, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'})
  const box = el('dialog', {class:'zoom', 'aria-label':item.name+' 사진'}, strip,
    el('div', {class:'tools'}, count, item.photos.length > 1 && el('button', {type:'button', 'aria-label':'이전 사진', onclick:() => move(-1)}, icon('left')),
      item.photos.length > 1 && el('button', {type:'button', 'aria-label':'다음 사진', onclick:() => move(1)}, icon('right')),
      el('button', {type:'button', 'aria-label':'닫기', onclick:() => box.close()}, icon('close'))))
  strip.addEventListener('scroll', show, {passive:true})
  box.addEventListener('keydown', e => { const d = {ArrowLeft:-1, ArrowRight:1}[e.key]; if (d) { e.preventDefault(); move(d) } })
  box.addEventListener('click', e => { if (e.target.parentElement === strip) box.close() })
  box.addEventListener('close', () => box.remove())
  document.body.append(box)
  box.showModal()
  strip.scrollTo({left:start*strip.clientWidth, behavior:'instant'})
  show(); strip.focus()
}
// 큰 사진 한 장과 작은 사진 줄. 작은 사진을 누르거나 큰 사진을 밀면 바뀐다.
function gallery() {
  const n = item.photos.length
  if (!n) return el('div', {class:'gallery'}, el('div', {class:'shot panel'}, el('span', {class:'nophoto'}, '사진 준비 중')))
  let at = 0, from = null
  const main = el('button', {type:'button', class:'shot', onclick:() => zoom(at)}), count = el('span', {class:'count'})
  const thumbs = item.photos.map((p, i) => el('button', {type:'button', class:'thumb '+backdrop(p, item.code), 'aria-label':`${item.name} 사진 ${i+1}`, onclick:() => show(i)}, picture(p, true)))
  const rail = el('div', {class:'thumbs'}, thumbs)
  function show(i) {
    at = (i+n)%n
    main.className = 'shot '+backdrop(item.photos[at], item.code)
    main.setAttribute('aria-label', `${item.name} 사진 ${at+1} 크게 보기`)
    main.replaceChildren(picture(item.photos[at], false, item.name, true))
    count.textContent = `${at+1} / ${n}`
    thumbs.forEach((t, j) => { if (j === at) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current') })
    rail.scrollTo({left:thumbs[at].offsetLeft-(rail.clientWidth-thumbs[at].offsetWidth)/2, behavior:'smooth'})
  }
  main.addEventListener('touchstart', e => { from = e.touches[0].clientX }, {passive:true})
  main.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX-from; if (n > 1 && Math.abs(d) > 46) { e.preventDefault(); show(at+(d < 0 ? 1 : -1)) } })
  show(0)
  return el('div', {class:'gallery'+(item.photos[0].r < 1 ? ' tall' : '')}, el('div', {class:'stagebox'}, main, n > 1 && count), n > 1 && rail)
}

// ── 주문 선택: 네이버 쇼핑처럼 펼쳐 고르면 아래에 한 줄씩 쌓인다 ──
function chooser() {
  let color = '', tone = 0, lines = []
  const list = el('ul', {class:'picked'}), total = el('p', {class:'total'}), memo = el('textarea', {rows:'2', maxlength:'300', placeholder:'추가 주문 사항 (안 적어도 괜찮습니다)', 'aria-label':'추가 주문 사항'})
  function fold(title, empty) {
    const value = el('b', {}, empty), body = el('div', {class:'body', hidden:true})
    const head = el('button', {type:'button', class:'head', 'aria-expanded':'false'}, el('span', {}, title), value, icon('down'))
    const toggle = on => { body.hidden = !on; head.setAttribute('aria-expanded', String(on)) }
    head.addEventListener('click', () => { const on = body.hidden; folds.forEach(f => f.toggle(false)); toggle(on) })
    return {box:el('div', {class:'fold'}, head, body), body, toggle, set:t => { value.textContent = t || empty; value.classList.toggle('on', !!t) }}
  }
  const first = fold('색상', '기본 색상'), second = fold('포인트', '없음'), folds = [first, second]
  function push(point) {
    const same = lines.find(x => x.color === color && x.tone === tone && x.point === point)
    if (same) same.n++; else lines.push({color, tone, point, n:1})
    color = ''; tone = 0
    first.set(''); second.set('')
    folds.forEach(f => f.toggle(false))
    draw()
  }
  function picked(id, t = 0) {
    color = id; tone = t
    first.set(optionText({color, tone})); first.toggle(false); second.toggle(true)
    draw()
    second.body.querySelector('button')?.focus({preventScroll:true})
  }
  const dot = (hex, cls = '') => el('i', {class:'dot '+cls, style:hex ? 'background:'+hex : null})
  first.body.append(...colors.map(c => {
    if (!c.tones) return el('button', {type:'button', class:'row', onclick:() => picked(c.id)}, dot(c.hex), c.name)
    const tones = el('div', {class:'tones', hidden:true}, el('span', {}, '옅은'), ...c.tones.map((hex, i) => el('button', {type:'button', 'aria-label':`${c.name} ${i+1}단계`, onclick:() => picked(c.id, i+1)}, dot(hex), String(i+1))), el('span', {}, '진한'))
    const row = el('button', {type:'button', class:'row', 'aria-expanded':'false', onclick:() => { tones.hidden = !tones.hidden; row.setAttribute('aria-expanded', String(!tones.hidden)) }}, dot(`linear-gradient(135deg,${c.tones[0]},${c.tones[4]})`), c.name, el('small', {}, '5단계'))
    return el('div', {}, row, tones)
  }))
  second.body.append(...points.map(p => el('button', {type:'button', class:'row', onclick:() => push(p.id)}, dot(p.hex, p.hex ? '' : 'no'), p.name)))
  function draw() {
    list.replaceChildren(...lines.map(x => el('li', {}, el('span', {}, optionText(x)),
      el('button', {type:'button', class:'x', 'aria-label':optionText(x)+' 빼기', onclick:() => { lines = lines.filter(y => y !== x); draw() }}, icon('close')),
      stepper(x.n, n => { x.n = n; sum() }))))
    sum()
  }
  function sum() {
    const n = lines.reduce((s, x) => s+x.n, 0)
    total.hidden = !n
    total.replaceChildren(`총 ${n}개`, ...(item.price != null && n ? [el('b', {}, won(item.price*n))] : []))
  }
  function put() {
    if (color) push('')
    const send = lines.length ? lines : [{color:'', tone:0, point:'', n:1}]
    const thumb = item.photos[0] && photoUrl(item.photos[0], true)
    for (const x of send) add({...item, thumb}, {color:x.color, tone:x.tone, point:x.point, memo:memo.value.trim()}, x.n)
    fly(root.querySelector('.shot img'))
    toast(`${item.name} ${send.reduce((s, x) => s+x.n, 0)}개 견적 추가`, el('button', {type:'button', onclick:open}, '견적함 보기'))
    lines = []; memo.value = ''; draw()
  }
  draw()
  return el('div', {class:'choose'}, first.box, second.box, list, memo, total, el('div', {class:'act'}, el('button', {type:'button', class:'btn', onclick:put}, '견적 추가')),
    el('p', {class:'hint'}, item.code[0] === 'S' || item.code[0] === 'B' ? '크기, 색, 가죽과 천을 모두 바꿔 주문할 수 있습니다.' : '크기와 색을 바꿔 주문할 수 있습니다.'))
}

// 승인된 바이어에게만 공장가를 보인다. 숫자는 권한이 있을 때만 서버에서 내려온다.
function tradeLine() {
  const usd = trade.costs.get(item.code)
  if (usd) return el('p', {class:'usd'}, '공장가 ', el('b', {}, '$'+usd))
  if (trade.state === 'ok') return null
  if (trade.state === 'wait') return el('p', {class:'usd'}, '공장가 승인을 기다리고 있습니다')
  return el('p', {class:'usd'}, el('button', {type:'button', onclick:() => askTrade(page)}, '바이어 공장가 보기', icon('right')))
}
let boxes = {}
function draw() {
  document.title = `${item.name} ${item.code} | ${brand}`
  const near = items.filter(x => x.code[0] === item.code[0] && x.code !== item.code)
  const from = near.findIndex(x => order(x, item) > 0), more = [...near.slice(from < 0 ? 0 : from), ...near.slice(0, from < 0 ? 0 : from)].sort((a, b) => staged(b)-staged(a)).slice(0, 24)
  const specs = [['규격', item.size], ['부피', item.cbm > 0 && `${cubic(Number(item.cbm))}, 20ft에 약 ${each(item.cbm).toLocaleString('ko-KR')}개`], ['재질', item.material]].filter(([, v]) => v)
  root.replaceChildren(...[
    gallery(),
    el('div', {class:'side'}, el('div', {class:'stick'},
      el('p', {class:'code'}, item.code), el('h1', {}, item.name), el('p', {class:'price'}, item.price != null ? won(item.price) : '견적 문의'), tradeLine(),
      item.about && el('p', {class:'about'}, item.about), specs.length > 0 && el('dl', {}, specs.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))),
      chooser(), admin?.on && el('div', {class:'act'}, el('button', {type:'button', class:'btn line', onclick:() => admin.edit(item)}, icon('edit'), '제품 수정')))),
    more.length > 0 && el('section', {class:'more'}, el('h2', {}, '함께 보는 '+categoryOf(item.code)), el('div', {class:'rail'}, more.map(x => el('a', {href:'/furniture/'+x.code}, el('div', {class:'pic '+backdrop(x.photos[0], x.code)}, x.photos[0] && picture(x.photos[0], true, x.name)), x.name)))),
    item.code[0] === 'S' || item.code[0] === 'B' ? boxes.fabric : boxes.fill, boxes.strip, boxes.trade, boxes.process, boxes.factory].filter(Boolean))
}
function render(data) {
  items = data.rows.filter(x => admin?.on || x.visible).sort(order)
  set = data.set
  paint(set)
  measure(items)
  item = items.find(x => x.code === code)
  drawCats(document.getElementById('cats'), items, code[0], admin?.on)
  document.body.classList.remove('loading')
  const plant = chosen(set.plant, items, set)
  boxes = {strip:strip(chosen(set.slide, items, set).filter(x => !x.item || x.item !== item)), fabric:fabricBox(chosen(set.fabric, items, set)), fill:boxBanner(plant), trade:trade.state === 'ok' ? null : tradeBanner(() => askTrade(page)), process:processBox(), factory:factoryBox(plant[0])}
  if (item) draw(); else root.replaceChildren(el('div', {class:'none'}, '찾으시는 제품이 없습니다. ', el('a', {href:catalog}, '전체 제품 보기')))
}
async function start() {
  try { render(await load()) } catch {
    document.body.classList.remove('loading')
    root.replaceChildren(el('p', {class:'none'}, '제품을 불러오지 못했습니다. ', el('button', {type:'button', onclick:start}, '다시 시도')))
  }
}
const page = {refresh:render, ready:a => { admin = a }, category:() => code[0], trade:state => { trade = state; root.querySelector('.usd')?.replaceWith(tradeLine() || ''); if (item && state.costs.has(item.code) && !root.querySelector('.usd')) root.querySelector('.price').after(tradeLine()) }}
start().then(() => staff(page))
