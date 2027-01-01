// 가구 카탈로그 공용: 분류, 색상 선택지, 상품 읽기, 사진 주소, 견적함
export const categories = [
  ['B','침대'],['S','소파·벤치'],['T','탁자·식탁'],['C','콘솔'],['D','단스'],['N','협탁'],['A','장식장·거실장'],['M','거울'],['E','여러가지']
]
export const categoryOf = code => categories.find(([k]) => k === code[0])?.[1] || ''
export const colors = [
  {id:'antique', name:'앤티크', tones:['#cdb898','#ad906c','#87694b','#604835','#3f3129']},
  {id:'white', name:'화이트', hex:'#f7f7f4'}, {id:'black', name:'블랙', hex:'#15181d'},
  {id:'oil', name:'오일', hex:'#b9956a'}, {id:'nordic', name:'북유럽 빈티지', hex:'#b7bbb6'}
]
export const points = [{id:'', name:'없음'}, {id:'gold', name:'금장', hex:'#c4a45c'}, {id:'silver', name:'은장', hex:'#bcc3cc'}]
export const contacts = {whatsapp:'https://wa.me/821071288253', kakao:'https://pf.kakao.com/_jPddn/chat', line:'https://line.me/ti/p/EaSnWXEeYj'}

export const url = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()
export const bucket = 'o51-furniture'

// p/… 와 f/… 는 저장소에 함께 배포한 제품·공장 사진, u/… 는 관리자가 올린 사진. 다른 주소는 쓰지 않는다.
export function photoUrl(photo, small) {
  const end = (small ? '-s' : '')+'.webp', path = String(photo?.p || '')
  if (/^p\/[A-Z]-\d{4}-\d+$/.test(path)) return '/furniture/'+path+end
  if (/^f\/[a-z]+-\d+$/.test(path)) return '/furniture/'+path+end
  if (/^u\/[a-f0-9-]{36}$/.test(path)) return `${url}/storage/v1/object/public/${bucket}/${path.slice(2)}${end}`
  return ''
}
// 가구 전용 주소(furniture.ocean-51.com)에서는 앞의 /furniture를 떼고, 예전 주소에서는 그대로 쓴다. 사진 경로는 두 주소가 같다.
const own = location.hostname === 'furniture.ocean-51.com'
export const at = path => own && /^\/furniture(?=$|[#?]|\/catalog|\/[A-Z]-\d{4})/.test(path) ? path.slice(10).replace(/^(?!\/)/, '/') : path
export const brand = 'OCEAN 51 FURNITURE'
export const home = at('/furniture'), catalog = at('/furniture/catalog')
document.querySelectorAll('a[href^="/furniture"]').forEach(a => a.setAttribute('href', at(a.getAttribute('href'))))
export const won = n => Number(n).toLocaleString('ko-KR')+'원'
export const order = (a, b) => a.sort-b.sort || a.code.localeCompare(b.code)

async function get(path) {
  const response = await fetch(`${url}/rest/v1/${path}`, {headers:{apikey:key}})
  if (!response.ok) throw new Error('목록을 불러오지 못했습니다.')
  return response.json()
}
// 사진을 골라 넣는 자리. 관리자 모드의 '메인 사진'과 같은 순서다.
export const spots = ['slide', 'hero', 'intro', 'wood', 'hand', 'make', 'plant', 'fabric', 'room', 'sea']
// 관리자가 고른 메인 사진. 설정을 읽지 못해도 제품은 그대로 보여준다.
export function settings(data) {
  const list = k => Array.isArray(data?.[k]) ? data[k].filter(x => x && typeof x.p === 'string') : []
  return {...Object.fromEntries(spots.map(k => [k, list(k)])), pool:list('pool'), panel:/^#[0-9a-f]{6}$/i.test(data?.panel) ? data.panel : '#dce3ef'}
}
export async function load() {
  const [rows, page] = await Promise.all([get('o51_furniture?select=code,name,sort,price,material,size,cbm,about,photos,visible,updated_at&order=sort,code'), get('o51_furniture_page?select=data').catch(() => [])])
  return {rows, set:settings(page[0]?.data)}
}
export const paint = set => document.documentElement.style.setProperty('--panel', set.panel)
// 고른 사진을 실제 제품·사진과 잇는다. 그 사이 지워졌거나 숨긴 제품의 사진은 건너뛴다.
export function chosen(list, items, set) {
  return list.map(({code, p}) => {
    const item = code && items.find(x => x.code === code)
    return {item, photo:(code ? item?.photos : set.pool)?.find(x => x.p === p)}
  }).filter(x => x.photo)
}

export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v)
    else if (k === 'class') node.className = v
    else if (k === 'href') node.setAttribute(k, at(v))
    else if (k === 'style') node.style.cssText = v
    else if (k in node && k !== 'list' && typeof v !== 'string') node[k] = v
    else node.setAttribute(k, v === true ? '' : v)
  }
  node.append(...kids.flat().filter(x => x != null && x !== false))
  return node
}
const paths = {
  top:'M5 4h14M6 14l6-6 6 6M12 8v12', home:'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6', form:'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5',
  plus:'M12 5v14M5 12h14', check:'M5 12.5l4.5 4.5L19 7', close:'M6 6l12 12M18 6L6 18', down:'M6 9l6 6 6-6', left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7',
  pause:'M9 6v12M15 6v12', play:'M8 5l11 7-11 7z', edit:'M4 20l1-4L16 5l3 3L8 19z', star:'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z', trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
}
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', paths[name]); svg.append(path)
  return svg
}
// 배경이 없는 제품은 벽과 바닥이 있는 방에 세우고(거울은 벽에 건다), 실제 공간 사진은 칸을 가득 채운다.
// 전시장이나 공간에서 찍은 사진이 첫 장인 제품. 목록에서 먼저 보여주고, 배경 없는 제품은 아래로 모은다.
export const staged = item => !!item.photos[0] && !item.photos[0].c
// 전시 사진이 있는 제품의 상세 화면에는 배경을 지운 사진을 섞지 않는다. 사진은 지우지 않고 감추기만 한다.
export const gallery = item => staged(item) ? item.photos.filter(p => !p.c) : item.photos
const stands = ['M-0011', 'M-0012', 'M-0013', 'M-0014']
export const backdrop = (photo, code = '') => !photo?.c ? 'panel' : code[0] === 'M' && !stands.includes(code) ? 'scene hang' : 'scene'
export function picture(photo, small, alt = '', eager) {
  return el('img', {src:photoUrl(photo, small), alt, class:photo.c ? 'cut'+(photo.w ? ' white' : '') : 'fill', loading:eager ? null : 'lazy', decoding:'async', draggable:'false'})
}

export function track(name, data) {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
  window.va('event', {name, data})
}

let timer, box
// 알림은 열린 창 안으로 옮겨 띄운다. 창이 닫히며 함께 떨어져 나가도 다시 쓸 수 있게 잡아 둔다.
export function toast(message, action) {
  box ||= document.getElementById('toast')
  ;(document.querySelector('dialog[open]') || document.body).append(box)
  box.replaceChildren(message, ...(action ? [action] : []))
  box.classList.add('on')
  clearTimeout(timer)
  timer = setTimeout(() => box.classList.remove('on'), 3800)
}
