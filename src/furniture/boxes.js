// 메인·상세 화면 사이사이에 놓는 구역: 공장의 장점, 색 바꿔 보기, 수출 절차, 공장 위치, 견적 문의.
import {draw} from './art'
import {brand, categories, el, icon, photoUrl, picture} from './data'
import {paste, send} from './quote'

// 여러 장이 서서히 바뀌는 사진 칸. 화면에 들어왔을 때만 움직인다.
export function fade(list, every = 3600, eager) {
  const box = el('div', {class:'fade'})
  if (!list.length) return box
  const images = list.map(({photo}, i) => { const x = el('img', {alt:'', class:photo.c ? 'cut' : 'fill', decoding:'async', draggable:'false'}); if (!i) { if (!eager) x.loading = 'lazy'; x.src = photoUrl(photo) } return x })
  let at = 0, clock
  images[0].classList.add('on'); box.append(...images)
  if (list.length < 2 || matchMedia('(prefers-reduced-motion:reduce)').matches) return box
  const load = i => { if (!images[i].src) images[i].src = photoUrl(list[i].photo) }
  new IntersectionObserver(([e]) => {
    clearInterval(clock)
    if (!e.isIntersecting) return
    load((at+1)%images.length)
    clock = setInterval(() => {
      const next = (at+1)%images.length
      if (document.hidden || !images[next].complete) return
      images[at].classList.remove('on'); images[next].classList.add('on'); at = next
      load((at+1)%images.length)
    }, every)
  }).observe(box)
  return box
}
const link = (text, href, cls = '') => el('a', {class:'btn '+cls, href}, text)

export const reasons = [
  ['wood', '원목 건조 관리', '수입국 기후에 맞춰 통나무 판재부터 말립니다. 뒤틀림과 갈라짐을 줄이는 첫 단계입니다.'],
  ['hand', '장인의 손 마감', '제파라 장인이 조각하고, 금장 한 줄까지 붓으로 그립니다.'],
  ['make', 'OEM·ODM 제작', '색, 그림, 크기, 가죽과 천을 바꿔 만듭니다. 소량부터 컨테이너 단위까지 받습니다.'],
  ['plant', '단계별 검수 공유', '생산, 마감, 포장 때마다 사진과 영상을 보내드립니다.']
]
export const why = pick => el('div', {class:'why'}, reasons.map(([key, title, text], i) => el('article', {class:key}, fade(pick(key), 3400+i*450), el('div', {}, el('h3', {}, title), el('p', {}, text), key === 'plant' && el('p', {class:'power'}, '한 달 최대 ', el('b', {}, '40ft 컨테이너 30대'))))))

export function fabricBox(list) {
  if (list.length < 4) return null
  return el('section', {class:'fabric'}, el('div', {class:'cloth'}, list.slice(0, 7).map(({photo}) => el('i', {}, el('img', {src:photoUrl(photo, true), alt:'', loading:'lazy'})))),
    el('div', {class:'say'}, el('h2', {}, '가죽과 천까지 고르세요'), el('p', {}, '벨벳, 자카드, 꽃무늬, 자수, 가죽. 고르신 그대로 소파와 침대에 입힙니다.'), el('div', {class:'act'}, link('원하는 천으로 견적 받기', '/furniture#inquiry', 'gold'))))
}
const banner = (cls, photos, title, text, ...act) => el('section', {class:'banner '+cls}, photos.length > 0 && fade(photos, 4200), el('div', {class:'say'}, el('h2', {}, title), el('p', {}, text), el('div', {class:'act'}, act)))
export const boxBanner = photos => banner('fill-up', photos.slice(1), '담는 만큼 컨테이너가 채워집니다', '견적함에 담으면 20ft, 40ft 적재율이 바로 보입니다. 빈자리에 무엇을 더 실을지도 알려드립니다.', link('제품 담으러 가기', '/furniture/catalog#all', 'gold'))
export const roomBanner = photos => banner('room', photos, '우리 공간에 놓으면 어떨까요?', '공간 사진과 치수를 보내주세요. 어울리는 제품과 색을 함께 고릅니다.', link('공간 상담하기', '#inquiry', 'gold'))
// 가구 공장 이름이 왜 OCEAN 51인지 알려주는 구역과 포스터 팝업. 리조트는 계획 단계로만 적고, 사진을 예정지처럼 쓰지 않는다.
const groups = [['다이빙', '수원 교육센터와 해외 투어'], ['가구', '제파라 공장의 주문 제작과 수출'], ['리조트', '제파라 바닷가에 계획 중']]
function story(photo) {
  const dialog = el('dialog', {class:'story', 'aria-label':'OCEAN 51 이야기'},
    el('div', {class:'scenery'}, el('img', {src:photoUrl(photo), alt:'숲 너머로 산호 바다와 섬들이 보이는 풍경'}), el('p', {class:'shout', lang:'en'}, 'BEYOND', el('br'), 'THE BLUE', el('i')),
      el('button', {type:'button', class:'close', 'aria-label':'닫기', onclick:() => dialog.close()}, icon('close'))),
    el('div', {class:'tale'}, el('h2', {}, '바다에서 시작한 이름, OCEAN 51'),
      el('p', {}, '디오션51은 수원의 프리다이빙·스쿠버다이빙 교육센터입니다. 한국에서 시작해 인도네시아와 세계의 바다로 무대를 넓히고 있습니다.'),
      el('p', {}, '우리 가구 공장은 인도네시아 제파라에 있습니다. 같은 지역 바닷가에 다이빙 리조트도 지을 계획입니다. 그래서 가구에도 바다의 이름을 붙였습니다.'),
      el('ul', {}, groups.map(([name, text]) => el('li', {}, el('b', {}, name), text))),
      el('small', {}, '위 사진은 리조트 예정지가 아닙니다.'),
      el('div', {class:'act'}, el('button', {type:'button', class:'btn line', onclick:() => dialog.close()}, '가구 계속 보기'), el('a', {class:'btn gold', href:'https://ocean-51.com/', target:'_blank', rel:'noopener'}, '디오션51 다이빙으로 가기'))))
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close() })
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()
}
export const seaBanner = photos => photos.length ? banner('sea', photos, '왜 이름이 OCEAN 51일까요?', '바다에서 시작한 다이빙 회사가 가구를 만드는 이유가 있습니다.', el('button', {type:'button', class:'btn gold', onclick:() => story(photos[0].photo)}, '이야기 보기')) : null
export const tradeBanner = ask => banner('trade', [], '공장가는 승인 회원에게만 공개합니다', '사업자등록증 등으로 사업자 확인을 마친 회원만 볼 수 있습니다.', el('button', {type:'button', class:'btn gold', onclick:ask}, '승인 신청하기'))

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
export const processBox = () => el('section', {class:'process'}, el('h2', {}, '문의부터 선적까지 네 단계'), el('ol', {}, steps.map(([title, text], i) => el('li', {}, draw(i), el('h3', {}, title), el('p', {}, text)))))

const place = '8PX5+6WX, Ngabul, Kec. Tahunan, Kabupaten Jepara, Jawa Tengah 59428, Indonesia'
export const factoryBox = back => el('section', {class:'factory'+(back ? ' photo' : '')}, back && el('img', {class:'back', src:photoUrl(back.photo), alt:'', loading:'lazy'}), el('h2', {class:'shout', lang:'en'}, 'JEPARA', el('i')),
  el('div', {}, el('h3', {}, '인도네시아 공장'), el('address', {lang:'id'}, place)),
  el('div', {class:'act'}, el('a', {class:'btn', href:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place), target:'_blank', rel:'noopener noreferrer'}, '지도에서 보기')))

// 입력한 내용은 저장하지 않고 고른 메신저로만 보낸다.
export function inquiryBox(kind = '') {
  const select = el('select', {name:'kind', 'aria-label':'관심 제품'}, el('option', {value:''}, '관심 제품'), categories.map(([, n]) => el('option', {}, n)), el('option', {}, '맞춤 제작'))
  select.value = kind
  const input = (label, placeholder) => el('input', {'aria-label':label, placeholder, maxlength:'80'})
  const amount = input('예상 수량', '예상 수량 (예: 20ft 1대, 50개)'), country = input('도착 국가', '도착 국가'), company = input('회사명', '회사명')
  const text = el('textarea', {rows:'4', maxlength:'1000', 'aria-label':'문의 내용', placeholder:'모델 번호, 색, 납기, 도면 링크를 적어 주세요.'})
  const read = () => [`[${brand} OEM·수출 문의]`, ...[['관심 제품', select], ['예상 수량', amount], ['도착 국가', country], ['회사명', company], ['내용', text]].map(([k, f]) => [k, f.value.trim()]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join('\n')
  const whole = el('textarea', {rows:'5', readonly:true, hidden:true, 'aria-label':'보낼 내용'})
  const fallback = () => { whole.hidden = false; whole.value = read(); paste(whole)() }
  return el('section', {class:'inquiry', id:'inquiry'}, el('div', {}, el('h2', {}, 'OEM·수출 견적 문의'), el('p', {}, '적은 내용이 고르신 메신저로 바로 갑니다. 카카오톡과 LINE은 복사된 내용을 붙여넣어 주세요.')),
    el('form', {onsubmit:e => e.preventDefault()}, select, amount, country, company, text, whole, el('div', {class:'sendto'}, send('line', 'LINE', read, fallback), send('kakao', '카카오톡', read, fallback), send('whatsapp', 'WhatsApp', read, fallback))))
}
