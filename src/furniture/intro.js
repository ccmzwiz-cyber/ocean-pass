// 첫 화면(회사 소개). 글은 HTML에 있고, 여기서는 사진과 움직임을 채운 뒤 카탈로그로 잇는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './furniture.css'
import {plan} from './bento'
import {colorBox, factoryBox, inquiryBox, processBox, why} from './boxes'
import {catalog, categories, chosen, el, load, order, paint, picture} from './data'
import {measure, setup} from './quote'
import {staff} from './staff'
import {strip} from './strip'

// 예전 주소(/furniture#B)로 들어오면 카탈로그의 같은 분류로 보낸다.
const forward = () => { if (/^#([A-Z]|all)$/.test(location.hash)) location.replace(catalog+location.hash) }
forward(); window.addEventListener('hashchange', forward)
const $ = s => document.querySelector(s), wide = matchMedia('(min-width:900px)')
let admin = null, items = []
setup()

function lines() {
  const goods = categories.map(([k, name]) => ({k, name, all:items.filter(x => x.code[0] === k)})).filter(x => x.all.length && x.k !== 'E')
  const cols = wide.matches ? 4 : 3
  const cards = goods.map(({k, name, all}) => ({k, name, n:all.length, photo:(all.find(x => x.photos[0]?.c) || all[0]).photos[0]}))
  $('#lines').style.setProperty('--cols', cols)
  $('#lines').replaceChildren(...plan(cards.map(x => x.photo?.r || 1), cols).map(({index, size}) => {
    const {k, name, n, photo} = cards[index]
    return el('article', {class:'card '+size}, el('a', {href:catalog+'#'+k}, el('div', {class:'pic panel'}, photo && picture(photo, size === 'one', '')), el('div', {class:'cap'}, el('h3', {}, name), el('small', {}, n+'종'))))
  }))
}
function render({rows, set}) {
  items = rows.filter(x => admin?.on || x.visible).sort(order)
  paint(set)
  measure(items)
  document.body.classList.remove('loading')
  const intro = chosen(set.intro, items, set)
  // 고른 사진이 없으면 앞 순서 제품으로 채운다.
  for (const item of items) if (intro.length < 7 && item.photos[0]?.c && !intro.some(x => x.item === item)) intro.push({item, photo:item.photos[0]})
  const main = intro[0]
  if (main) $('#cover').replaceChildren(picture(main.photo, false, '', true))
  document.querySelectorAll('.side-tile').forEach((tile, i) => { if (intro[5+i]) tile.replaceChildren(picture(intro[5+i].photo, true, '', true)) })
  $('#why').replaceChildren(why(intro.slice(1, 5)))
  lines()
  $('#slides').replaceChildren(...[strip(chosen(set.slide, items, set), 'IN DETAIL', '가까이에서 본 조각과 마감')].filter(Boolean))
  $('#make').replaceChildren(...[colorBox(items), processBox()].filter(Boolean))
  if (!$('#ask').childElementCount) $('#ask').append(factoryBox(), inquiryBox())
  // 구역이 채워진 뒤에 문의 주소로 들어온 사람을 제자리로 데려간다.
  if (location.hash === '#inquiry') $('#inquiry').scrollIntoView()
}
wide.addEventListener('change', () => items.length && lines())
async function start() {
  try { render(await load()) } catch {
    document.body.classList.remove('loading')
    if (!$('#ask').childElementCount) $('#ask').append(factoryBox(), inquiryBox())
  }
}
start().then(() => staff({refresh:render, ready:a => { admin = a }, category:() => '', trade:() => {}}))
