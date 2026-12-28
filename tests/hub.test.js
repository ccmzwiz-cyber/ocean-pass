import {courses} from '../src/courseCatalog.js'
import {formatTourOpenRange} from '../src/utils/ocean51Helpers.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import {detailPages} from '../scripts/detail-pages.mjs'

const html = readFileSync('public/hub.html', 'utf8')
test('Site header and menu work from all public pages and direct detail links', () => {
  const names = ['hub', 'about', 'freediving', 'scuba', 'blue-hybrid', 'kids-diving',
    'aida', 'padi', 'dive-tours', 'privacy-policy', 'terms']
  const paths = names.map(name => `public/${name}.html`).concat(['in-action.html', 'deepstation.html'])
  for (const [file, markup] of detailPages()) {
    assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'), markup, file)
    paths.push(file)
  }
  const template = readFileSync('scripts/site-header.html', 'utf8').replaceAll('\r\n', '\n').trim()
  for (const path of paths) {
    const markup = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
    assert.ok(markup.includes(`<!-- site-header:start -->\n${template}\n<!-- site-header:end -->`), path)
    const {window} = new JSDOM(markup, {
      url: 'https://ocean-51.com/' + path.replace('public/', '') + '#story',
      runScripts: 'outside-only'
    })
    try {
      window.eval(readFileSync('public/site-header.js','utf8'))
      const doc = window.document
      const menu = doc.querySelector('.site-header .menu')
      const nav = doc.getElementById(menu.getAttribute('aria-controls'))
      assert.equal(doc.querySelector('.site-brand').href, 'https://ocean-51.com/')
      assert.equal(nav.querySelector('a[href="/fees.html"]').href, 'https://ocean-51.com/fees.html')
      menu.click()
      assert.equal(menu.getAttribute('aria-expanded'), 'true')
      assert.ok(nav.classList.contains('open'))
      window.document.dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape'}))
      assert.equal(doc.activeElement, menu)
      assert.ok(!nav.classList.contains('open'))
    } finally { window.close() }
  }
})

test('Hub uses the supplied six review photos, the company contacts and a 120px tab icon', () => {
  const doc = new JSDOM(html).window.document
  assert.ok(doc.querySelector('#about + #courses + #open-slots[hidden] + #system + #action-photos + #agencies + #locations + #fees'))
  assert.equal(doc.querySelector('.agency-heading h3').textContent, '디오션51 강습 협회')
  assert.equal(doc.querySelector('.agency-heading p').textContent, '선호하시는 라이선스 취득이 가능합니다.')
  assert.ok(doc.querySelector('#reviews + #action-strip + #faq + #why'))
  const pages = [...doc.querySelectorAll('#review-track > figure.review-page')]
  assert.deepEqual(pages.map(card => {
    const image = card.querySelector('img')
    assert.ok(card.querySelector('.slide-photo + blockquote').textContent.trim())
    const bytes = readFileSync('public' + image.src)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [400,250])
    return image.src
  }), ['/reviews/6.png','/reviews/3.png','/reviews/2.png','/reviews/5.png','/reviews/7.png','/reviews/8.png'])
  const icon = doc.querySelector('link[rel="icon"][sizes="120x120"]')
  const png = readFileSync('public' + icon.href)
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [120,120])
  const company = doc.querySelector('footer .company')
  assert.match(company.textContent,/케이뱅크 100-300-142951/)
  for (const link of company.querySelectorAll('p a')) {
    assert.equal(link.href.split(':')[1],link.textContent.replaceAll('-',''))
  }
})

test('Hub prices, final registration amounts and destinations agree with Ocean Pass', () => {
  const doc = new JSDOM(html).window.document
  assert.equal(doc.querySelectorAll('tbody tr[id]').length, courses.length)
  assert.equal(doc.querySelectorAll('.catalog a').length,courses.length+2)
  const guides = new Map()
  for (const card of doc.querySelectorAll('.catalog a')) {
    const [path,id]=card.href.split('#')
    if(!guides.has(path)) guides.set(path,new JSDOM(readFileSync('public'+path,'utf8')).window.document)
    const target = guides.get(path).getElementById(id)
    assert.ok(target,id)
    assert.ok(readFileSync('public'+card.querySelector('img').src).length)
    if (id.startsWith('kids-')) continue
    const c=courses.find(course=>course.id===id)
    assert.equal(target.outerHTML,doc.getElementById(id).outerHTML)
    assert.ok(target.cells[0].textContent.startsWith(c.name+c.detail))
    assert.equal(target.cells[1].textContent,c.base2Price)
    assert.equal(target.cells[2]?.textContent,c.soloOnly ? undefined : c.soloPrice)
    // 패키지 할인은 1인 개별 등록 합계와의 차액이어야 한다.
    const parts=c.parts?.map(part=>courses.find(item=>item.id===part).solo)
    assert.equal(c.pack,parts ? parts.reduce((a,b)=>a+b)-c.solo : 0,id)
    assert.equal(target.querySelectorAll('.deals em').length,c.pack ? 2 : 0)
  }
  assert.equal(doc.querySelectorAll('#freediving .level-map>div').length,4)
  assert.match(doc.getElementById('fd-padi-trial').textContent,/만 12세/)
  assert.deepEqual(['fd-trial','fd-padi-trial'].map(id=>doc.getElementById(id).cells[1].textContent),['70,000원','70,000원'])
  assert.doesNotMatch(doc.querySelector('#fees').textContent,/1인 기준/)
  assert.equal(doc.querySelector('#fd-lv3 td').textContent,'350,000원')
  assert.match(doc.querySelector('#fd-lv3 td:last-child').textContent,/390,000원/)
  assert.equal(doc.querySelector('#fd-advanced td').textContent,'385,000원')
  for (const link of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.getElementById(link.hash.slice(1)))
  assert.equal(doc.querySelector('.site-header .portal'),null)
  assert.equal(doc.querySelector('#sections .menu-portal').href,'https://pass.ocean-51.com/')
  assert.equal(doc.querySelector('.hero .horizon a:last-child').href,'https://pass.ocean-51.com/courses')
  assert.equal(doc.querySelector('#fees .schedule').href,'https://pass.ocean-51.com/courses')
  assert.equal(doc.querySelector('#fees h2').textContent,'코스 요금')
  assert.deepEqual([...doc.querySelectorAll('#fees .rates > details')].map(item=>item.id),['freediving','scuba','hybrid'])
  assert.equal(doc.querySelector('#fees .rates').nextElementSibling.id,'finder')
  assert.ok(doc.querySelector('#finder + .fee-actions > .schedule + .consult-yellow'))
  assert.ok(doc.querySelector('.fee-notes + .companions'))
  assert.deepEqual(courses.filter(c=>c.agency==='AIDA').map(c=>c.name),['AIDA 체험 프리다이빙','AIDA 1','AIDA 2','AIDA 1+2','AIDA 3','AIDA 1+2+3','AIDA 4'])
  assert.deepEqual(courses.filter(c=>c.agency==='PADI').map(c=>c.id),['fd-padi-trial','fd-basic','fd-freediver','fd-padi12','fd-advanced','fd-padi123','fd-master'])
  assert.doesNotMatch(html.replaceAll('<!--',''),/!!/)
  assert.equal(doc.querySelectorAll('#faq details').length,6)
  assert.doesNotMatch(html,/개인 등록만 가능|개인 등록 전용/)
  assert.equal(doc.querySelectorAll('.rates details[open]').length,0)
  assert.deepEqual([...doc.querySelectorAll('#freediving .agency img')].map(i=>i.src),['/aida.png','/padi.png'])
  assert.doesNotMatch(html,/2인 동반|1인 단독|[+]35,000원/)
  assert.equal(doc.querySelector('#hy-fw th').firstChild.textContent,'프리다이빙 1+2 + 오픈 워터')
  assert.equal(doc.querySelector('#hy-foad th').firstChild.textContent,'프리다이빙 1+2 + 오픈 워터 + 어드밴스드')
  assert.match(doc.querySelector('.fee-notes').textContent,/오산·용인[\s\S]*수원·성남/)
  assert.doesNotMatch(doc.body.textContent,/[↘↗↑↓←→]/)
})

test('Consultation, updated review, brand and linked policies are available', () => {
  const {window} = new JSDOM(html,{runScripts:'outside-only'})
  window.eval(readFileSync('public/consult.js','utf8'))
  const doc = window.document
  assert.match(doc.querySelectorAll('blockquote')[4].textContent,/치얼업해주시니 더 용기가 납니다/)
  assert.ok(doc.querySelector('.site-header .menu + .site-brand + nav'))
  assert.equal(doc.querySelector('.site-brand').textContent,'THE OCEAN 51')
  assert.equal(doc.querySelector('.site-brand img'),null)
  assert.ok(doc.querySelector('footer .logo img[src="/dolphin-white.png"]'))
  const dialog = doc.getElementById(doc.querySelector('.actions .ghost + .consult').getAttribute('aria-controls'))
  assert.equal(dialog.querySelector('img').src,'/4125.png')
  assert.equal(dialog.querySelector('a').href,'https://pf.kakao.com/_jPddn')
  const links = [...doc.querySelectorAll('.legal-nav a')]
  assert.deepEqual(links.map(a=>a.href),['/privacy-policy.html','/terms.html'])
  for(const link of links) {
    const page = new JSDOM(readFileSync('public'+link.href,'utf8')).window.document
    assert.equal(page.querySelector('h1').textContent,link.textContent)
    for(const a of page.querySelectorAll('a[href^="#"]')) assert.ok(page.getElementById(a.hash.slice(1)))
  }
})

test('The fee finder covers each course and uses the final price for each registration type', () => {
  const {window} = new JSDOM(html,{runScripts:'outside-only'})
  const doc = window.document
  try {
    window.matchMedia = () => ({matches:true,addEventListener(){}})
    const estimate = doc.getElementById('estimate')
    estimate.showModal = () => { estimate.open = true }
    window.eval(readFileSync('public/hub.js','utf8'))
    const finder = doc.getElementById('finder')
    const {discipline,course,people} = finder.elements
    assert.ok(!finder.hidden)
    const seen = []
    const guides = Array.from(doc.querySelectorAll('.course-guides a'),link => link.href)
    for (const option of discipline.options) {
      discipline.value = option.value
      discipline.dispatchEvent(new window.Event('change'))
      for (const item of course.options) {
        course.value = item.value
        seen.push(item.value)
        const row = doc.getElementById(item.value)
        const base = Number(row.dataset.base), solo = Number(row.dataset.solo)
        for (const [count,total] of [['1',solo],['2',base]]) {
          people.value = count
          people.dispatchEvent(new window.Event('change'))
          finder.querySelector('button').click()
          assert.ok(estimate.open)
          assert.equal(estimate.querySelector('.total').textContent,total.toLocaleString('ko-KR')+'원',item.value)
          assert.doesNotMatch(estimate.querySelector('dl').textContent,/2인 기준/)
          if (row.dataset.pack) assert.match(estimate.querySelector('.estimate-deals').textContent,/패키지 할인 혜택 적용중!/)
          if (count==='2' && solo>base) {
            assert.ok(estimate.querySelector('.estimate-deals .duo b').textContent.includes((solo-base).toLocaleString('ko-KR')))
            assert.ok(!estimate.querySelector('.estimate-deals').textContent.includes(solo.toLocaleString('ko-KR')+'원'))
          }
          assert.equal(estimate.querySelector('.line').href,guides[option.index])
          assert.match(estimate.querySelector('.includes').textContent,/이론 강습/)
          assert.match(estimate.querySelector('.excludes').textContent,/풀 입장료/)
          estimate.open = false
        }
      }
    }
    assert.deepEqual(seen,Array.from(doc.querySelectorAll('.rates tbody tr[id]'),row => row.id))
  } finally { window.close() }
})

test('Every submenu has an independent detail page with working internal links', () => {
  const home = new JSDOM(html).window.document
  const links = [...home.querySelectorAll('#sections details a')]
  assert.equal(new Set(links.map(a=>a.href)).size,12)
  for (const link of [...links,home.querySelector('#sections a[href="/contact.html"]')]) {
    assert.match(link.href,/^\/[a-z-]+\.html$/)
    const doc = new JSDOM(readFileSync('public'+link.href,'utf8')).window.document
    assert.ok(doc.querySelector('main h1'))
    for (const a of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.getElementById(a.hash.slice(1)), link.href + a.hash)
    assert.deepEqual([...doc.querySelectorAll('.site-tools a')].map(a=>a.getAttribute('href')),['#top','/','https://pf.kakao.com/_jPddn/chat'])
  }
})

test('Animated estimate reaches the correct total and resets on repeat or unavailable selection', () => {
  for (const page of [html,readFileSync('public/fees.html','utf8')]) {
    const {window} = new JSDOM(page,{runScripts:'outside-only'})
    try {
      const doc = window.document
      const modal = doc.querySelector('#estimate')
      const total = modal.querySelector('.total')
      const finder = doc.querySelector('#finder')
      modal.showModal = () => {modal.open=true}
      let tick
      window.matchMedia = () => ({matches:false})
      window.requestAnimationFrame = callback => {tick=callback;return 1}
      window.cancelAnimationFrame = () => {tick=null}
      window.eval(readFileSync('public/hub.js','utf8'))
      finder.querySelector('button').click()
      assert.equal(total.textContent,'0원')
      tick(window.performance.now()+280)
      const midway = Number(total.textContent.replace(/\D/g,''))
      assert.ok(midway>0 && midway<70000)
      tick(window.performance.now()+720)
      assert.equal(total.textContent,'70,000원')
      modal.open=false
      finder.elements.course.value='fd-aida4'
      finder.querySelector('button').click()
      assert.equal(total.getAttribute('aria-label'),'590,000원')
      assert.equal(finder.elements.people.disabled,true)
    } finally {window.close()}
  }
})

test('Hub menu, course shortcuts and no-motion fallback', () => {
  const dom = new JSDOM(html,{url:'https://ocean-51.com/',runScripts:'outside-only'})
  const {window} = dom
  const doc = window.document
  try {
    window.matchMedia = query => ({matches:query.includes("reduced-motion"),addEventListener(){}})
    window.eval(readFileSync('public/site-header.js','utf8'))
    window.eval(readFileSync('public/hub.js','utf8'))
    window.eval(readFileSync('public/consult.js','utf8'))
    const dialog = doc.querySelector('#consult-dialog')
    dialog.showModal = () => { dialog.open = true }
    dialog.close = () => { dialog.open = false }
    for (const selector of ['.consult', '.companions a', '#fees .consult-yellow']) {
      const trigger = doc.querySelector(selector)
      assert.equal(trigger.getAttribute('aria-controls'),dialog.id)
      trigger.click()
      assert.ok(dialog.open)
      dialog.click()
      assert.ok(!dialog.open)
    }
    doc.querySelector('.menu').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'true')
    const [why,course] = doc.querySelectorAll('#sections details')
    assert.deepEqual([why.open,course.open],[true,false])
    course.querySelector('summary').click()
    assert.deepEqual([why.open,course.open],[false,true])
    doc.querySelector('#sections a').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'false')
    assert.equal(doc.querySelector('.hero .button').href,'https://pass.ocean-51.com/')
    assert.equal(doc.querySelectorAll('.mosaic img').length,5)
    assert.equal(doc.querySelectorAll('.course-guides a').length,4)
  } finally {
    window.close()
  }
})

test('Pool controls follow swipes and jump directly to a selected facility', () => {
  const dom = new JSDOM(html,{runScripts:'outside-only'})
  const {window} = dom
  try {
    const track = window.document.querySelector('#pool-track')
    Object.defineProperties(track, {clientWidth:{value:390},scrollWidth:{value:1070}})
    Array.from(track.children).forEach((card,i) => Object.defineProperty(card,'offsetLeft',{value:31+i*340}))
    window.matchMedia = () => ({matches:true,addEventListener(){}})
    window.eval(readFileSync('public/hub.js','utf8'))
    const dots = [...window.document.querySelectorAll('.pool-dots button')]
    const active = () => dots.filter(dot => dot.getAttribute('aria-current') === 'true')
    assert.equal(dots.length,3)
    // 첫 화면의 가운데 카드는 오산 테마잠수풀이다.
    assert.deepEqual(active(),[dots[1]])
    track.scrollLeft = 340
    track.dispatchEvent(new window.Event('scroll'))
    assert.deepEqual(active(),[dots[1]])
    let destination
    track.scrollTo = options => { destination = options }
    dots[2].click()
    assert.equal(destination.left,680)
    assert.equal(destination.behavior,'instant')
  } finally { window.close() }
})

test('The four journeys are available without JS and show enrollment separately', () => {
  const doc=new JSDOM(html).window.document
  const destinations = Array.from(doc.querySelectorAll('.course-guides a'),a=>a.href)
  assert.deepEqual(destinations,['/freediving.html','/scuba.html','/blue-hybrid.html','/kids-diving.html'])
  for (const dest of destinations) {
    const guide=new JSDOM(readFileSync('public'+dest,'utf8')).window.document
    const panels=guide.querySelectorAll('.panel-stack article')
    assert.equal(panels.length, dest.includes('hybrid') ? 3 : dest.includes('freediving') ? 10 : 5)
    for (const panel of panels) {
      if(dest.includes('freediving')) {
        assert.ok(panel.querySelector('img'))
        assert.equal(panel.querySelectorAll('dl,a').length,0)
        assert.match(panel.querySelector('.min-age').textContent,/세부터 등록 가능/)
      } else assert.equal(panel.querySelectorAll('dd').length,3)
      assert.match(panel.querySelector('.min-age').textContent,/만 [0-9]+/)
      assert.ok(panel.querySelector('.preview-title').textContent)
    }
    assert.ok(guide.querySelector('#offer .button'))
    if (dest.includes('kids')) {
      assert.doesNotMatch(guide.querySelector('.journey').textContent,/Instructor/)
      assert.equal(guide.querySelector('#offer .button').href,'https://pf.kakao.com/_jPddn')
    }
  }
})

test('Reviews and journey panels share a horizontal rail, including wrap and keyboard controls', () => {
  const {window} = new JSDOM(html,{runScripts:'outside-only'})
  const doc = window.document
  try {
    const cleanups=[]
    window.ScrollTrigger={refresh(){}}
    window.Draggable={create:()=>[{kill(){}}]}
    window.gsap={
      registerPlugin(){},set(){},
      utils:{wrap:(lo,hi)=>n=>lo+((n-lo)%(hi-lo)+(hi-lo))%(hi-lo)},
      matchMedia:()=>({add:(_,cb)=>cleanups.push(cb({conditions:{still:true}}))})
    }
    const guide = new JSDOM(readFileSync('public/freediving.html','utf8')).window.document
    doc.body.append(doc.importNode(guide.querySelector('.route'),true))
    window.eval(readFileSync('public/ocean-motion.js','utf8'))
    for (const selector of ['#review-track','.panel-stack','.catalog']) {
      const track=doc.querySelector(selector)
      const active=()=>track.querySelector('[data-side=center]')
      assert.equal(active(),track.firstElementChild)
      const back = track.matches('.panel-stack') && track.parentNode.querySelector('button')
      if (back) back.click()
      else active().dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowLeft'}))
      assert.equal(track.parentNode.querySelectorAll('.turn button').length, back ? 2 : 0)
      assert.equal(active(),track.lastElementChild)
      active().dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight'}))
      assert.equal(active(),track.firstElementChild)
    }
    cleanups.forEach(fn=>fn())
    assert.match(doc.querySelector('.contact-row a[href^="mailto:"]').parentElement.previousElementSibling.textContent,/운영시간/)
  } finally {window.close()}
})

test('Brand anchors, master fees and tour destinations',()=>{
  const doc=new JSDOM(html).window.document
  const about=new JSDOM(readFileSync('public/about.html','utf8')).window.document
  for(const id of ['story','philosophy','people','vision']) assert.ok(about.getElementById(id))
  assert.ok(!doc.getElementById('tours'))
  assert.ok(doc.querySelector('header a[href="/dive-tours.html"]'))
  assert.match(readFileSync('public/dive-tours.html','utf8'), /pass.ocean-51.com\/tours/)
  for(const id of ['fd-aida4','fd-master']) {
    const row=doc.getElementById(id)
    assert.equal(row.cells[1].colSpan,2)
    assert.equal(row.cells[1].textContent,id==='fd-master'?'625,000원':'590,000원')
    assert.match(row.cells[0].textContent,/이론 1회 . 다이빙 풀 강습 4회/)
  }
})

test('Detail pages carry the new copy, open the fee popup in place and drop the home links',()=>{
  const page=name=>new JSDOM(readFileSync('public/'+name+'.html','utf8')).window.document
  for (const [name,copy] of [['story','BOLD. FLUID. PRECISE.'],['philosophy','진정한 다이버로'],['people','대표 강사 소개'],['vision','경계가 없습니다']]) {
    const doc=page(name)
    assert.ok(doc.querySelector('main').textContent.includes(copy),name)
    for (const image of doc.querySelectorAll('main img')) assert.ok(readFileSync('public'+image.getAttribute('src')).length)
  }
  const contact=page('contact')
  assert.deepEqual([...contact.querySelectorAll('.contact-actions a')].map(a=>a.textContent),['지금 바로 상담하기','예약 가능 스케줄 확인하기'])
  assert.equal(contact.querySelector('.contact-actions a').getAttribute('aria-controls'),'consult-dialog')
  assert.doesNotMatch(contact.querySelector('main').innerHTML,/cafe.naver|blog.naver|shopping.naver/)
  for (const name of ['story','courses','fees','faq','reviews','contact','locations','training']) assert.equal(page(name).querySelector('main a[href="/"]'),null,name)
  const {window}=new JSDOM(readFileSync('public/faq.html','utf8'),{runScripts:'outside-only'})
  window.matchMedia=()=>({matches:true,addEventListener(){}})
  const dialog=window.document.querySelector('#fee-dialog')
  dialog.showModal=()=>{dialog.open=true}
  window.document.querySelector('#estimate').showModal=()=>{}
  window.eval(readFileSync('public/hub.js','utf8'))
  window.document.querySelector('[data-fee-dialog]').click()
  assert.ok(dialog.open && dialog.querySelector('.rates') && !dialog.querySelector('#finder').hidden)
  window.close()
  assert.equal(page('reviews').querySelector('#action-publisher').dataset.feed,'review')
})

test('Training pools link to the independent 3D view and back',()=>{
  const hub=new JSDOM(html).window.document
  const links=[...hub.querySelectorAll('#locations .pool-preview')]
  assert.deepEqual(links.map(a=>a.href),['/deepstation.html','/deepstation.html#osan','/deepstation.html#suwon'])
  for(const a of links){
    const image=a.querySelector('img')
    assert.equal(image.getAttribute('loading'),'lazy')
    assert.ok(readFileSync('public'+image.src).length)
  }
  assert.ok(!html.includes('.glb'))
  const viewer=new JSDOM(readFileSync('deepstation.html','utf8')).window.document
  assert.equal(viewer.querySelector('main header a').href,'/#locations')
  assert.ok(viewer.querySelector('main a.viewer-home[href="/"] img[src="/home.svg"]'))
})

test('All three facilities have valid independent GLBs and depth metadata',async()=>{
  const {facilities}=await import('../src/ocean3d/facilities.js')
  const viewer=new JSDOM(readFileSync('deepstation.html','utf8')).window.document
  assert.deepEqual([...viewer.querySelectorAll('#facility option')].map(o=>o.value),Object.keys(facilities))
  assert.equal(new Set(Object.values(facilities).map(p=>p.url)).size,3)
  for(const pool of Object.values(facilities)){
    const b=readFileSync(new URL(pool.url))
    assert.equal(b.toString('ascii',0,4),'glTF')
    assert.equal(b.readUInt32LE(8),b.length)
    assert.equal(Math.max(...pool.labels.map(a=>a[0])),pool.depth)
    assert.ok(readFileSync('public'+pool.poster).length)
  }
})

test('tour dates retain both years when crossing New Year',()=>{
  assert.equal(formatTourOpenRange('2027.02.10 ~ 2027.02.14'),'2월 10일(수) ~ 2월 14일(일)')
  assert.equal(formatTourOpenRange('2026.12.30 ~ 2027.01.02'),'2026년 12월 30일(수) ~ 2027년 1월 2일(토)')
})

test('Booking and consultation clicks are counted with their position', t => {
  const {window} = new JSDOM(`<header class="site-header"><button class="menu"></button><div id="sections"><a data-site-login href="#"></a></div></header>
    <section id="fees"><a id="a" href="https://pass.ocean-51.com/courses">일정</a></section>
    <dialog class="lightbox film" data-item="투어"><a id="b" href="https://pass.ocean-51.com/courses">일정</a></dialog>
    <footer><a id="c" href="tel:050713978328">전화</a><a id="d" href="/faq.html">안내</a></footer>`, {url:'https://ocean-51.com/', runScripts:'outside-only'})
  t.after(() => window.close())
  const source = readFileSync('public/site-header.js','utf8')
  window.eval(source.slice(source.indexOf('// 어떤 버튼과 위치가')))
  const sent = []
  window.va = (type, event) => sent.push([type, event.name, event.data.from, event.data.item])
  for (const id of ['a','b','c','d']) {
    const link = window.document.getElementById(id)
    link.addEventListener('click', event => event.preventDefault())
    link.click()
  }
  assert.deepEqual(sent, [['event','강습 일정','코스 요금',undefined], ['event','강습 일정','영상 팝업','투어'], ['event','전화 상담','하단 정보',undefined]])
})
