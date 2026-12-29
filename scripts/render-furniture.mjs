// 가구 카탈로그 정적 페이지 생성: node scripts/render-furniture.mjs
import {mkdirSync, writeFileSync} from 'node:fs'
import {beds, contacts, finishes, groups, languages} from '../src/furniture/catalog.js'

const text = {ko:{
  brand:'가구 카탈로그', home:'THE OCEAN 51', list:'견적 목록', beds:'침대',
  title:'침대 카탈로그 | 디오션51 가구', desc:'호텔·리조트와 수입 바이어를 위한 클래식 침대 카탈로그. 모델과 마감을 골라 한 번에 견적을 요청하세요.',
  h1:'호텔과 리조트에\n들어가는 클래식 침대', lead:(m, f) => `인도네시아 자체 공장에서 만드는 조각 침대입니다. ${m}개 모델을 ${f}가지 마감으로 소개합니다. 필요한 모델과 수량을 담아 한 번에 견적을 요청하세요.`,
  see:'모델 둘러보기', filter:'마감 색상', all:'전체', add:'견적 목록에 담기', detail:'자세히 보기', finish:'마감', qty:'수량',
  code:'모델 번호', material:'재질', size:'전체 규격', mattress:'매트리스 규격', terms:'최소 수량, 납기, 선적 조건', ask:'견적 상담 시 안내',
  back:'침대 전체 보기', prev:'이전 모델', next:'다음 모델', photo:'사진', minus:'수량 줄이기', plus:'수량 늘리기',
  how:'견적 요청 방법', steps:['모델과 마감을 고르고 수량을 정해 견적 목록에 담습니다.', '도착 국가나 항구를 적으면 문의 내용이 자동으로 정리됩니다.', 'WhatsApp, 카카오톡, LINE 중 편한 곳으로 보내면 상담이 시작됩니다.'],
  empty:'아직 담은 모델이 없습니다. 마음에 드는 침대에서 ‘견적 목록에 담기’를 눌러 주세요.', close:'닫기', remove:'빼기',
  company:'회사명', port:'도착 국가 또는 항구', memo:'요청 사항', optional:'선택', preview:'보낼 내용', whatsapp:'WhatsApp으로 보내기', kakao:'카카오톡으로 보내기', line:'LINE으로 보내기',
  hint:'WhatsApp은 내용이 자동으로 입력됩니다. 카카오톡과 LINE은 버튼을 누르면 내용이 복사되니 대화창에 붙여넣어 주세요.',
  foot:'사진의 색은 화면과 조명에 따라 실제와 다를 수 있습니다. 매트리스와 소품은 제품에 포함되지 않습니다.', skip:'본문으로 이동'
}}
const base = '/furniture/'
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[c])
const img = (bed, f, n, s) => `${base}img/${bed.id}-${f}-${n}-${s}.webp`
const hero = beds.find(b => b.id === 'catherine') // 첫 화면 사진
const total = beds.reduce((sum, bed) => sum + Object.keys(bed.photos).length, 0)

function page(lang, {title, desc, path, image, body}) {
  const t = text[lang], url = 'https://ocean-51.com'+base+path
  const data = {
    contacts, t:Object.fromEntries(['remove', 'minus', 'plus', 'qty'].map(k => [k, t[k]])),
    beds:Object.fromEntries(beds.map(b => [b.id, {code:b.code, name:b[lang], en:b.en, finishes:Object.fromEntries(Object.keys(b.photos).map(f => [f, finishes[f][lang]]))}]))
  }
  // noindex: 규격이 확정돼 정식 공개할 때 지우고 sitemap에 추가한다.
  return `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="https://ocean-51.com${image}">
<meta name="theme-color" content="#3a1512">
<link rel="icon" href="/dolphin-120.png">
<link rel="preload" href="${base}title.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}furniture.css?v=1">
<script src="${base}furniture.js?v=1" defer></script>
<script defer src="/_vercel/insights/script.js"></script>
</head><body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top"><a class="brand" href="${base}"><b>${t.home}</b> <span>${t.brand}</span></a>
<button type="button" class="open-list" data-open-list>${t.list} <b data-count>0</b></button></header>
<main id="main">
${body}
</main>
<footer><p>${t.foot}</p><p><a href="https://ocean-51.com/">THE OCEAN 51</a></p></footer>
<dialog id="quote" aria-labelledby="quote-title"><form method="dialog"><h2 id="quote-title">${t.list}</h2><button class="close" aria-label="${t.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></form>
<p class="empty">${t.empty}</p>
<div class="filled"><ul class="items"></ul>
<div class="fields">
<label>${t.company} <small>${t.optional}</small><input id="q-company" autocomplete="organization" maxlength="80"></label>
<label>${t.port} <small>${t.optional}</small><input id="q-port" maxlength="80"></label>
<label class="wide">${t.memo} <small>${t.optional}</small><input id="q-memo" maxlength="200"></label>
<label class="wide">${t.preview}<textarea id="q-text" rows="6" readonly></textarea></label></div>
<div class="send"><a class="wa" data-send="whatsapp" target="_blank" rel="noopener noreferrer" href="${contacts.whatsapp}">${t.whatsapp}</a><a class="ka" data-send="kakao" target="_blank" rel="noopener noreferrer" href="${contacts.kakao}">${t.kakao}</a><a class="li" data-send="line" target="_blank" rel="noopener noreferrer" href="${contacts.line}">${t.line}</a></div>
<p class="hint">${t.hint}</p></div></dialog>
<p id="toast" role="status"></p>
<script type="application/json" id="furniture-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</body></html>
`
}

const swatches = (bed, lang, name) => Object.keys(bed.photos).map((f, i) =>
  `<label class="sw ${f}"><input type="radio" autocomplete="off" name="${name}" value="${f}"${i ? '' : ' checked'}><i></i><span>${finishes[f][lang]}</span></label>`).join('')

function index(lang) {
  const t = text[lang], used = Object.keys(groups).filter(g => beds.some(b => Object.keys(b.photos).some(f => finishes[f].group === g)))
  const cards = beds.map((bed, i) => {
    const first = Object.keys(bed.photos)[0]
    return `<article class="bed" data-bed="${bed.id}" data-groups="${Object.keys(bed.photos).map(f => f+':'+finishes[f].group).join(' ')}">
<a class="pic" href="${base}${bed.id}.html" tabindex="-1" aria-hidden="true"><img src="${img(bed, first, 1, 800)}" width="800" height="450" alt=""${i < 3 ? '' : ' loading="lazy"'}></a>
<div class="info"><h2><a href="${base}${bed.id}.html">${bed[lang]}</a></h2><p class="code">${bed.code}</p><p class="en" lang="en">${bed.en}</p></div>
<fieldset class="finish"><legend>${t.finish}</legend>${swatches(bed, lang, 'f-'+bed.id)}</fieldset>
<div class="go"><button type="button" class="btn" data-add>${t.add}</button><a class="more" href="${base}${bed.id}.html" aria-label="${bed[lang]} ${t.detail}">${t.detail}</a></div>
</article>`
  }).join('\n')
  return page(lang, {title:t.title, desc:t.desc, path:'', image:img(hero, 'wg', 1, 1600), body:`<section class="hero"><div><h1>${t.h1.replace('\n', '<br>')}</h1><p>${t.lead(beds.length, total)}</p><a class="btn light" href="#models">${t.see}</a></div>
<img src="${img(hero, 'wg', 1, 1600)}" width="1600" height="900" fetchpriority="high" alt="${hero[lang]} ${finishes.wg[lang]}"></section>
<section id="models" class="wrap"><fieldset class="filter"><legend>${t.filter}</legend>${['', ...used].map(g => `<label><input type="radio" autocomplete="off" name="group" value="${g}"${g ? '' : ' checked'}><span>${g ? groups[g][lang] : t.all}</span></label>`).join('')}</fieldset>
<div class="grid">
${cards}
</div></section>
<section class="how"><div class="wrap"><h2>${t.how}</h2><ol>${t.steps.map(s => `<li>${s}</li>`).join('')}</ol><button type="button" class="btn light" data-open-list>${t.list} <b data-count>0</b></button></div></section>`})
}

function detail(lang, bed, i) {
  const t = text[lang], first = Object.keys(bed.photos)[0], name = bed[lang]
  const near = d => beds[(i+d+beds.length) % beds.length]
  const slides = Object.entries(bed.photos).flatMap(([f, n]) => Array.from({length:n}, (_, k) => ({f, n:k+1})))
  const row = (k, v) => `<tr><th scope="row">${k}</th><td${v ? '' : ' class="ask"'}>${v || t.ask}</td></tr>`
  return page(lang, {title:`${name} 침대 ${bed.code} | 디오션51 가구`, desc:bed.about[lang], path:bed.id+'.html', image:img(bed, first, 1, 1600), body:`<div class="wrap product" data-bed="${bed.id}">
<p class="crumb"><a href="${base}">${t.back}</a></p>
<div class="gallery"><div class="stage" tabindex="0" aria-label="${name} ${t.photo}">${slides.map((s, k) => `<img data-f="${s.f}" src="${img(bed, s.f, s.n, 1600)}" width="1600" height="900" alt="${name} ${finishes[s.f][lang]} ${s.n}"${k ? ' loading="lazy"' : ' fetchpriority="high"'}>`).join('')}</div>
<div class="thumbs">${slides.map((s, k) => `<button type="button" data-k="${k}" data-f="${s.f}" aria-label="${finishes[s.f][lang]} ${t.photo} ${s.n}"><img src="${img(bed, s.f, s.n, 800)}" width="800" height="450" alt="" loading="lazy"></button>`).join('')}</div></div>
<div class="buy"><h1>${name}</h1><p class="sub"><b>${bed.code}</b> <span lang="en">${bed.en}</span></p><p class="about">${bed.about[lang]}</p>
<fieldset class="finish"><legend>${t.finish}</legend>${swatches(bed, lang, 'finish')}</fieldset>
<div class="order"><div class="qty"><button type="button" data-step="-1" aria-label="${t.minus}">−</button><input id="qty" inputmode="numeric" value="1" maxlength="4" aria-label="${t.qty}"><button type="button" data-step="1" aria-label="${t.plus}">+</button></div><button type="button" class="btn" data-add>${t.add}</button></div>
<table><tbody>${row(t.code, bed.code)}${row(t.material, bed.material?.[lang])}${row(t.size, bed.size)}${row(t.mattress, bed.mattress)}${row(t.terms)}</tbody></table></div>
<nav class="near"><a href="${base}${near(-1).id}.html"><small>${t.prev}</small>${near(-1)[lang]}</a><a href="${base}${near(1).id}.html"><small>${t.next}</small>${near(1)[lang]}</a></nav>
</div>`})
}

for (const lang of languages) {
  const dir = 'public/furniture/' // 언어를 추가하면 ko 외에는 하위 폴더(en, id)에 만든다
  mkdirSync(dir, {recursive:true})
  writeFileSync(dir+'index.html', index(lang))
  beds.forEach((bed, i) => writeFileSync(dir+bed.id+'.html', detail(lang, bed, i)))
}
console.log(`침대 ${beds.length}개 모델, 마감 ${total}가지`)
