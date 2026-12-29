// 메인·상세 화면 사이사이에 놓는 구역: 공장의 장점, 색 바꿔 보기, 수출 절차, 공장 위치, 견적 문의.
import {categories, el, picture} from './data'
import {paste, send} from './quote'

export const reasons = [
  ['원목 건조 관리', '수입국 기후에 맞춰 건조해 뒤틀림과 갈라짐을 줄입니다.'],
  ['장인의 손 마감', '제파라 목수가 조각부터 샌딩, 도장까지 손으로 마무리합니다.'],
  ['OEM·ODM 제작', '소량 맞춤부터 20ft·40ft 컨테이너 단위까지 만듭니다.'],
  ['단계별 검수 공유', '생산, 마감, 포장 때마다 사진과 영상을 보내드립니다.']
]
export const why = photos => el('div', {class:'why'}, reasons.map(([title, text], i) => el('article', {}, el('div', {class:'pic panel'}, photos[i] && picture(photos[i].photo, true, '')), el('h3', {}, title), el('p', {}, text))))

// 같은 제품을 실제로 다른 색으로 만든 사진
const finishes = [['화이트 + 금장', '#f7f7f4', '#c4a45c'], ['블랙 + 은장', '#15181d', '#bcc3cc'], ['크림 + 금장', '#ded8c8', '#c4a45c']]
export function colorBox(items) {
  const item = items.find(x => x.code === 'C-0002'), shots = item?.photos.filter(x => /^p\/C-0002-[123]$/.test(x.p)) || []
  if (shots.length < 3) return null
  shots.sort((a, b) => a.p.localeCompare(b.p))
  const images = shots.map((photo, i) => picture(photo, false, `${item.name} ${finishes[i][0]}`))
  const buttons = finishes.map(([name, a, b], i) => el('button', {type:'button', onclick:() => pick(i)}, el('i', {class:'dot', style:`background:linear-gradient(135deg,${a} 55%,${b} 55%)`}), name))
  function pick(at) {
    images.forEach((x, i) => { x.classList.toggle('on', i === at); x.toggleAttribute('aria-hidden', i !== at) })
    buttons.forEach((x, i) => x.setAttribute('aria-pressed', String(i === at)))
  }
  pick(0)
  return el('section', {class:'color-box panel'}, el('div', {class:'swap'}, images),
    el('div', {class:'swaptext'}, el('h2', {}, '같은 디자인, 원하는 색'), el('p', {}, '앤티크 5단계, 화이트, 블랙, 오일, 북유럽 빈티지에 금장이나 은장을 더할 수 있습니다.'), el('div', {class:'finishes'}, buttons), el('div', {class:'act'}, el('a', {class:'btn', href:'/furniture/C-0002'}, '이 제품 보기'))))
}

const steps = [['디자인·규격 협의', '도면이나 참고 사진으로 치수와 수량을 정합니다.'], ['샘플 확인', '샘플로 비례와 마감 색을 확정합니다.'], ['생산과 검수', '공정별 사진과 영상을 공유합니다.'], ['포장·선적', '수출 포장 후 FOB, CIF 등 협의한 조건으로 보냅니다.']]
export const processBox = () => el('section', {class:'process'}, el('h2', {}, '수출 진행 절차'), el('ol', {}, steps.map(([title, text]) => el('li', {}, el('h3', {}, title), el('p', {}, text)))))

const place = '8PX5+6WX, Ngabul, Kec. Tahunan, Kabupaten Jepara, Jawa Tengah 59428, Indonesia'
export const factoryBox = () => el('section', {class:'factory'}, el('h2', {class:'shout', lang:'en'}, 'JEPARA', el('i')),
  el('div', {}, el('h3', {}, '인도네시아 공장'), el('address', {lang:'id'}, place)),
  el('div', {class:'act'}, el('a', {class:'btn', href:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place), target:'_blank', rel:'noopener noreferrer'}, '지도에서 보기')))

// 입력한 내용은 저장하지 않고 고른 메신저로만 보낸다.
export function inquiryBox(kind = '') {
  const select = el('select', {name:'kind', 'aria-label':'관심 제품'}, el('option', {value:''}, '관심 제품'), categories.map(([, n]) => el('option', {}, n)), el('option', {}, '맞춤 제작'))
  select.value = kind
  const input = (label, placeholder) => el('input', {'aria-label':label, placeholder, maxlength:'80'})
  const amount = input('예상 수량', '예상 수량 (예: 20ft 1대, 50개)'), country = input('도착 국가', '도착 국가'), company = input('회사명', '회사명')
  const text = el('textarea', {rows:'4', maxlength:'1000', 'aria-label':'문의 내용', placeholder:'모델 번호, 색, 납기, 도면 링크를 적어 주세요.'})
  const read = () => ['[디오션51 가구 OEM·수출 문의]', ...[['관심 제품', select], ['예상 수량', amount], ['도착 국가', country], ['회사명', company], ['내용', text]].map(([k, f]) => [k, f.value.trim()]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join('\n')
  const whole = el('textarea', {rows:'5', readonly:true, hidden:true, 'aria-label':'보낼 내용'})
  const fallback = () => { whole.hidden = false; whole.value = read(); paste(whole)() }
  return el('section', {class:'inquiry', id:'inquiry'}, el('div', {}, el('h2', {}, 'OEM·수출 견적 문의'), el('p', {}, '적은 내용이 고르신 메신저로 바로 갑니다. 카카오톡과 LINE은 복사된 내용을 붙여넣어 주세요.')),
    el('form', {onsubmit:e => e.preventDefault()}, select, amount, country, company, text, whole, el('div', {class:'sendto'}, send('line', 'LINE', read, fallback), send('kakao', '카카오톡', read, fallback), send('whatsapp', 'WhatsApp', read, fallback))))
}
