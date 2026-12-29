// 견적함. 내용은 이 기기에만 저장하고 서버로 보내지 않는다.
import {colors, contacts, el, icon, points, toast, track} from './data'

const key = 'o51-furniture-quote-2'
let list = []
const clamp = n => Math.min(9999, Math.max(1, Math.floor(Number(n)) || 1))
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    list = Array.isArray(saved) ? saved.filter(x => /^[A-Z]-\d{4}$/.test(x?.code) && typeof x.name === 'string').map(x => ({...x, n:clamp(x.n)})) : []
  } catch { list = [] }
}
const save = () => { try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* 저장이 막힌 브라우저 */ } }

export function optionText({color, tone, point}) {
  const c = colors.find(x => x.id === color), p = point && points.find(x => x.id === point)
  return (c ? c.name+(c.tones ? ` ${tone || 3}단계` : '') : '기본 색상')+(p ? ' + '+p.name : '')
}
const same = (a, b) => ['code','color','tone','point','memo'].every(k => (a[k] || '') === (b[k] || ''))

export function add(item, options = {}, n = 1) {
  load()
  const line = {code:item.code, name:item.name, thumb:item.thumb, memo:'', ...options, n:clamp(n)}
  const found = list.find(x => same(x, line))
  if (found) found.n = clamp(found.n+line.n); else list.push(line)
  save(); draw()
  document.querySelectorAll('[data-count]').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump') })
  track('가구 견적 담기', {model:item.code})
}

// 사진이 견적함으로 날아가 담긴 것을 보여준다.
export function fly(img) {
  const bag = [...document.querySelectorAll('[data-open-quote]')].find(b => b.offsetParent)
  if (!img || !bag || matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const a = img.getBoundingClientRect(), b = bag.getBoundingClientRect(), ghost = img.cloneNode()
  ghost.className = 'ghost'
  ghost.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`
  document.body.append(ghost)
  ghost.animate([{transform:'none', opacity:1}, {transform:`translate(${b.left+b.width/2-a.left-a.width/2}px,${b.top+b.height/2-a.top-a.height/2}px) scale(.08)`, opacity:.5}], {duration:620, easing:'cubic-bezier(.5,0,.3,1)'}).finished.finally(() => ghost.remove())
}

export function stepper(value, change) {
  const input = el('input', {inputmode:'numeric', maxlength:'4', value:String(value), 'aria-label':'수량'})
  const set = n => { input.value = clamp(n); change(clamp(n)) }
  input.addEventListener('input', () => change(clamp(input.value)))
  input.addEventListener('blur', () => { input.value = clamp(input.value) })
  return el('div', {class:'qty'}, el('button', {type:'button', 'aria-label':'수량 줄이기', onclick:() => set(clamp(input.value)-1)}, '−'), input,
    el('button', {type:'button', 'aria-label':'수량 늘리기', onclick:() => set(clamp(input.value)+1)}, '+'))
}

let dialog, lines, text, company, port, wa
function message() {
  const rows = list.map((x, i) => `${i+1}. ${x.name} ${x.code} / ${optionText(x)} / ${x.n}개${x.memo ? `\n   추가 주문: ${x.memo}` : ''}`)
  const extra = [['회사명', company], ['도착지', port]].map(([k, f]) => [k, f.value.trim()]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)
  return ['[디오션51 가구 견적 문의]', ...rows, ...extra].join('\n')
}
function refresh() {
  document.querySelectorAll('[data-count]').forEach(b => { b.textContent = list.length; b.hidden = !list.length })
  dialog.classList.toggle('none', !list.length)
  text.value = message()
  wa.href = contacts.whatsapp+'?text='+encodeURIComponent(text.value)
}
function draw() {
  lines.replaceChildren(...list.map(x => el('li', {},
    x.thumb ? el('img', {src:x.thumb, alt:''}) : el('span'),
    el('div', {}, el('b', {}, x.name), el('small', {}, x.code+'  '+optionText(x)), x.memo && el('small', {}, x.memo)),
    el('button', {type:'button', class:'x', 'aria-label':x.name+' 빼기', onclick:() => { list = list.filter(y => y !== x); save(); draw(); dialog.querySelector('.close').focus() }}, icon('close')),
    stepper(x.n, n => { x.n = n; save(); refresh() }))))
  refresh()
}
// WhatsApp은 내용을 채워 열고, 카카오톡과 LINE은 내용을 복사한 뒤 대화창을 연다.
export function send(to, label, read, fallback) {
  const a = el('a', {class:'send '+to, href:contacts[to], target:'_blank', rel:'noopener noreferrer'}, label)
  a.addEventListener('click', () => {
    track('가구 견적 보내기', {to, models:list.length})
    if (to === 'whatsapp') { a.href = contacts.whatsapp+'?text='+encodeURIComponent(read()); return }
    if (!navigator.clipboard) return fallback()
    navigator.clipboard.writeText(read()).then(() => toast('문의 내용을 복사했습니다. 대화창에 붙여넣어 주세요.'), fallback)
  })
  return a
}
export const paste = box => () => { const d = box.closest('details'); if (d) d.open = true; box.focus(); box.select(); toast('보낼 내용을 복사해 대화창에 붙여넣어 주세요.') }
export function open() { load(); draw(); dialog.showModal() }

export function setup() {
  lines = el('ul', {class:'lines'})
  text = el('textarea', {rows:'7', readonly:true, 'aria-label':'보낼 내용'})
  company = el('input', {placeholder:'회사명', 'aria-label':'회사명', autocomplete:'organization', maxlength:'80', oninput:refresh})
  port = el('input', {placeholder:'도착 국가 또는 항구', 'aria-label':'도착 국가 또는 항구', maxlength:'80', oninput:refresh})
  const to = (k, label) => send(k, label, message, paste(text))
  wa = to('whatsapp', 'WhatsApp')
  dialog = el('dialog', {class:'drawer', 'aria-label':'견적함'},
    el('header', {}, el('h2', {}, '견적함'), el('button', {type:'button', class:'close', 'aria-label':'닫기', onclick:() => dialog.close()}, icon('close'))),
    el('p', {class:'empty'}, '제품 사진의 + 버튼을 누르면 여기에 담깁니다.'),
    el('div', {class:'full'}, lines, el('div', {class:'who'}, company, port), el('details', {}, el('summary', {}, '보낼 내용 보기'), text)),
    el('footer', {class:'full'}, el('p', {}, '카카오톡과 LINE은 내용이 복사됩니다. 대화창에 붙여넣어 주세요.'), el('div', {}, to('line', 'LINE'), to('kakao', '카카오톡'), wa)))
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
  document.body.append(dialog)
  document.querySelectorAll('[data-open-quote]').forEach(b => b.addEventListener('click', open))
  window.addEventListener('storage', event => { if (event.key === key) { load(); draw() } })
  window.addEventListener('pageshow', () => { load(); draw() })
  load(); draw()
}
