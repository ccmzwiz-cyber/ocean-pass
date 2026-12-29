// 첫 화면(회사 소개). 글은 HTML에 있고, 여기서는 사진과 움직임을 채운 뒤 카탈로그로 잇는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './furniture.css'
import {plan} from './bento'
import {boxBanner, colorBox, fabricBox, fade, factoryBox, inquiryBox, processBox, roomBanner, seaBanner, tradeBanner, why} from './boxes'
import {backdrop, catalog, categories, chosen, el, load, order, paint, picture, staged} from './data'
import {measure, setup} from './quote'
import {askTrade, staff} from './staff'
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
  const cards = goods.map(({k, name, all}) => ({k, name, n:all.length, item:all.find(staged) || all[0]})).map(x => ({...x, photo:x.item.photos[0]}))
  $('#lines').style.setProperty('--cols', cols)
  $('#lines').replaceChildren(...plan(cards.map(x => x.photo), cols).map(({index, size}) => {
    const {k, name, n, photo, item} = cards[index]
    return el('article', {class:'card '+size}, el('a', {href:catalog+'#'+k}, el('div', {class:'pic '+backdrop(photo, item.code)}, photo && picture(photo, size === 'one', '')), el('div', {class:'cap'}, el('h3', {}, name), el('small', {}, n+'종'))))
  }))
}
function render({rows, set}) {
  items = rows.filter(x => admin?.on || x.visible).sort(order)
  paint(set)
  measure(items)
  document.body.classList.remove('loading')
  $('#total').firstChild.data = items.length
  const pick = key => chosen(set[key], items, set)
  const put = (id, ...nodes) => $(id).replaceChildren(...nodes.filter(Boolean))
  put('#cover', fade(pick('intro'), 4200, true))
  put('#why', why(pick))
  put('#grain', ...pick('wood').slice(3, 9).map(({photo}) => el('i', {}, picture(photo, true, ''))))
  put('#cloth', fabricBox(pick('fabric')))
  put('#slides', strip(pick('slide')))
  put('#sea', seaBanner(pick('sea')))
  put('#space', roomBanner(pick('room')))
  lines()
  put('#make', colorBox(items))
  put('#steps', processBox())
  put('#deal', boxBanner(pick('plant')), tradeBanner(() => askTrade(page)))
  if (!$('#ask').childElementCount) $('#ask').append(factoryBox(pick('plant')[0]), inquiryBox())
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
const page = {refresh:render, ready:a => { admin = a }, category:() => '', trade:() => {}}
$('#trade').addEventListener('click', () => askTrade(page))
start().then(() => staff(page))
