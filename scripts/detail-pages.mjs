import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'

// Render static, independently shareable pages. Prices, reviews, pools and FAQs
// stay authored in the homepage, and the brand and contact copy in scripts/brand.
const pages = {
  story: {
    label:'OUR STORY', name:'디오션51의 시작', title:'당신의 한계를 넘어,<br>더 넓은 바다로.', photo:'real/reef-sun',
    intro:'교육과 트레이닝, 모험과 커뮤니티로 이어지는 디오션51 이야기.',
    brand:true, next:['philosophy','교육 철학 읽기']
  },
  philosophy: {
    label:'OUR PHILOSOPHY', title:'우리의 교육 철학', photo:'real/ascent',
    intro:'스스로 판단하고 성장하는 다이버를 위한 디오션51의 교육.',
    brand:true, next:['people','대표 강사 소개 보기']
  },
  people: {
    label:'OUR PEOPLE', title:'대표 강사 소개', photo:'real/line',
    intro:'첫 호흡부터 함께하는 디오션51 대표 강사를 소개합니다.',
    brand:true, next:['reviews','수강 후기 읽기']
  },
  vision: {
    label:'OUR VISION', name:'우리의 비전', title:'우리가 향하는 바다', photo:'real/reef-dive',
    intro:'수원에서 세계의 바다로, 디오션51이 그리는 다이빙 문화.',
    brand:true, next:['dive-tours','다이빙 투어 보기']
  },
  courses: {
    label:'DIVE COURSES', title:'다이빙 코스', photo:'flagship/scuba',
    intro:'체험부터 자격증까지, 배우고 싶은 다이빙을 골라 보세요.',
    content:['#courses','#explore']
  },
  training: {
    label:'TRAINING SYSTEM', title:'교육 시스템', photo:'real/glide',
    intro:'첫 수업과 영상 피드백, 자격 취득 후 정기 트레이닝을 안내합니다.',
    content:['#about','#system','#agencies'], next:['locations','강습 장소 둘러보기']
  },
  locations: {
    label:'DIVE LOCATIONS', title:'교육 장소', photo:'real/deep-pool',
    intro:'용인·오산·수원 잠수풀의 구조와 수심을 3D로 비교해 보세요.',
    content:['#locations'], next:['courses','다이빙 코스 고르기']
  },
  reviews: {
    label:'DIVER REVIEWS', title:'수강 후기', photo:'real/buddies',
    intro:'아이와 함께한 첫 입수부터 여행 준비까지, 수강생의 경험을 읽어 보세요.',
    content:['#reviews'], next:['faq','첫 다이빙 준비하기']
  },
  fees: {
    label:'COURSES &amp; PRICES', title:'강습 비용', photo:'flagship/jelly',
    intro:'인원별 요금과 포함 항목을 비교하고 예상 강습비를 계산해 보세요.',
    content:['#fees','.group-offer','#estimate']
  },
  faq: {
    label:'FIRST DIVE GUIDE', title:'첫 다이빙 가이드', photo:'real/lesson',
    intro:'첫 강습을 앞두고 장비 대여, 일정, 예약과 이용권을 확인하세요.',
    content:['#faq'], next:['fees','인원별 요금 보기']
  },
  contact: {
    label:'CONTACT', title:'상담 및 예약', photo:'real/descent',
    intro:'희망 날짜와 장소, 인원을 알려주시면 알맞은 과정을 안내해 드려요.',
    brand:true
  }
}

const reviewMedia = `<section id="review-media" class="wrap section action-page" aria-labelledby="review-media-title">
    <h2 id="review-media-title">수강생 포토 · 영상 후기</h2>
    <p role="status" data-feed-status></p>
    <div id="media-grid" data-feed="review"></div>
    <button class="button" id="more" hidden>더 보기</button>
    <div id="action-publisher" data-feed="review" hidden></div>
  </section>`

// 첫 다이빙 가이드에서 바로 여는 요금표와 계산기
const feeDialog = home => {
  const fees = home.querySelector('#fees').cloneNode(true)
  fees.querySelector('.fee-heading').remove()
  return `<dialog id="fee-dialog" aria-labelledby="fee-dialog-title">
    <button type="button" class="dialog-close" data-close aria-label="강습비 창 닫기">×</button>
    <p class="eyebrow">COURSES &amp; PRICES</p>
    <h2 id="fee-dialog-title">코스 요금</h2>
    <div id="fees">${fees.innerHTML}</div>
  </dialog>
  ${home.querySelector('#estimate').outerHTML}`
}

export function detailPages() {
  const read = path => readFileSync(path, 'utf8').replaceAll('\r\n','\n')
  const home = new JSDOM(read('public/hub.html')).window.document
  const header = read('scripts/site-header.html').trim()
  const result = new Map()
  for (const [id, page] of Object.entries(pages)) {
    const url = 'https://ocean-51.com/'+id+'.html'
    const title = id==='story' ? page.name : '디오션51 '+(page.name || page.title)
    const image = '/'+page.photo+'.webp'
    const content = (page.brand ? read('scripts/brand/'+id+'.html').trim()
      : page.content.map(selector=>home.querySelector(selector).outerHTML).join('\n'))
      + (id==='reviews' ? '\n'+reviewMedia : '') + (id==='faq' ? '\n'+feeDialog(home) : '')
    const body = content
      .replace('<p class="eyebrow">'+page.label+'</p>','')
      .replace('수원·오산·용인의 다이빙 풀을 3D로 둘러보세요. ','')
      .replace('<h2>첫 다이빙 가이드</h2>', '<h2>자주 묻는 질문</h2>')
      .replace('예약 전 자주 묻는 질문을 모았습니다.', '종목 선택부터 수강 신청까지, 궁금한 항목을 열어 보세요.')
      .replace(/<div class="fee-heading">[^]*?<\/div>\s*/, '')
      .replaceAll('href="#finder" hidden', id==='faq' ? 'href="/fees.html#finder" data-fee-dialog' : 'href="/fees.html#finder"')
      // 계산기 링크는 가이드 페이지에만 둔다(메인 홈에는 없음).
      .replace('<p class="copy">종목 선택부터 수강 신청까지, 궁금한 항목을 열어 보세요.</p>', '$&\n        <a class="line" href="/fees.html#finder" data-fee-dialog>내 강습비 계산하기</a>')
      .replaceAll('href="#fees"', 'href="/fees.html"')
      .replaceAll('href="#locations"', 'href="/locations.html"')
      .replaceAll('href="/hub.html#about"', 'href="/training.html"')
    const motion = ['courses','reviews'].includes(id)
    const hub = ['locations','fees','faq'].includes(id)
    const consult = ['fees','training','faq','contact'].includes(id)
    result.set('public/'+id+'.html',`<!doctype html>
<!-- Generated by node scripts/render-site-header.mjs -->
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${title}</title>
  <meta name="description" content="${page.intro}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="디오션51">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${page.intro}">
  <meta property="og:image" content="https://ocean-51.com${image}">
  <link rel="icon" href="/dolphin-120.png">
  <link rel="stylesheet" href="/hub.css?v=renewal-11">
  <link rel="stylesheet" href="/detail.css?v=renewal-3">
  <link rel="stylesheet" href="/site-header.css?v=nav-7">
  <script src="/site-header.js?v=nav-7" defer></script>
  <script defer src="/_vercel/insights/script.js"></script>
  ${hub ? '<script src="/hub.js?v=renewal-3" defer></script>' : ''}
  ${motion ? ['flagship/gsap.min','flagship/ScrollTrigger.min','flagship/Draggable.min','ocean-motion'].map(src=>'<script defer src="/'+src+'.js'+(src==='ocean-motion' ? '?v=renewal-2' : '')+'"></script>').join('\n  ') : ''}
  ${consult ? '<link rel="stylesheet" href="/consult.css"><script defer src="/consult.js"></script>' : ''}
  ${page.brand ? '<link rel="stylesheet" href="/brand.css?v=renewal-3"><link rel="stylesheet" href="/engage.css?v=renewal-4"><script defer src="/engage.js?v=renewal-3"></script>' : ''}
  ${id==='reviews' ? '<script type="module" src="/actionFeed.js"></script>' : ''}
</head>
<body id="top">
<a class="skip" href="#main">본문으로 이동</a>
<!-- site-header:start -->
${header}
<!-- site-header:end -->
<main id="main" class="subpage">
  <div class="detail-intro">
    <img src="${image}" alt="" fetchpriority="high">
    <div class="wrap">
      <p class="eyebrow" lang="en">${page.label}</p>
      <h1>${page.title}</h1>
      <p>${page.intro}</p>
    </div>
  </div>
  ${body}
  ${page.next ? `<nav class="detail-next wrap" aria-label="관련 안내">
    <a class="button" href="/${page.next[0]}.html">${page.next[1]}</a>
  </nav>` : ''}
</main>
${home.querySelector('footer').outerHTML}
</body>
</html>
`.replace(/^ +$/gm, ""))
  }
  return result
}
