import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'

const html = readFileSync('public/hub.html', 'utf8')
test('Hub uses the supplied six review photos, the company contacts and a 120px tab icon', () => {
  const doc = new JSDOM(html).window.document
  assert.equal(doc.querySelector('main section:nth-of-type(2)').id, 'courses')
  assert.equal(doc.querySelector('#courses').nextElementSibling.id, 'about')
  const pages = [...doc.querySelectorAll('#review-track > figure.review-page')]
  assert.deepEqual(pages.map(card => {
    const image = card.querySelector('img')
    assert.ok(card.querySelector('img + blockquote').textContent.trim())
    const bytes = readFileSync('public' + image.src)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [400,250])
    return image.src
  }), ['/reviews/6.png','/reviews/3.png','/reviews/2.png','/reviews/5.png','/reviews/7.png','/reviews/8.png'])
  assert.equal(doc.querySelector('.review-controls span').textContent, '1 / ' + pages.length)
  const icon = doc.querySelector('link[rel="icon"][sizes="120x120"]')
  const png = readFileSync('public' + icon.href)
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [120,120])
  const company = doc.querySelector('footer .company')
  assert.match(company.textContent,/케이뱅크 100-300-142951/)
  for (const link of company.querySelectorAll('p a')) {
    assert.equal(link.href.split(':')[1],link.textContent.replaceAll('-',''))
  }
})

test('Hub prices, registration surcharges and destinations agree with Ocean Pass', () => {
  const doc = new JSDOM(html).window.document
  const app = readFileSync('src/App.jsx','utf8')
  const courses = [...app.matchAll(/id: '([^']+)', category: '[^']+', name: '[^']+', scheduleText: '[^']*', base2Price: '([^']+)', soloAddText: '[^']*1인 개인 등록 (?:\+([^']+)|추가금 없음)'/g)]
  assert.ok(courses.length >= 11)
  assert.equal(doc.querySelectorAll('tbody tr').length, courses.length)
  for (const [,id,price,surcharge] of courses) {
    const cells = doc.getElementById(id).querySelectorAll('td')
    assert.deepEqual([...cells].map(cell => cell.textContent), [price,surcharge || '없음'],id)
  }
  for (const link of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.getElementById(link.hash.slice(1)))
  for (const link of doc.querySelectorAll('#contact nav a')) assert.ok(app.includes(link.href))
  assert.equal(doc.querySelector('.book').href,'https://pass.ocean-51.com/')
  assert.equal(doc.querySelector('.hero .horizon a:last-child').href,'https://pass.ocean-51.com/courses')
  assert.equal(doc.querySelector('#fees .schedule').href,'https://pass.ocean-51.com/courses')
  assert.equal(doc.querySelector('#fees h2').textContent,'코스 요금')
  assert.equal(doc.querySelectorAll('.rates details[open]').length,3)
  assert.match(doc.querySelector('#freediving .license-note').textContent,/AIDA.*PADI.*[+]35,000원/)
  assert.equal(doc.querySelector('#hy-fw th').innerHTML,'프리 Level 1+2 + 오픈 워터')
  assert.equal(doc.querySelector('#hy-foad th').innerHTML,'프리 Level 1+2 + 오픈 워터<br>+어드밴스드')
  assert.match(doc.querySelector('.fee-notes').textContent,/오산·용인[\s\S]*수원·성남/)
  assert.equal(doc.querySelector('#contact .phone').href,'tel:050713978328')
  assert.doesNotMatch(doc.body.textContent,/[↘↗↑↓←→]/)
})

test('Consultation, updated review, brand and linked policies are available', () => {
  const doc = new JSDOM(html).window.document
  assert.ok(doc.querySelector('#review-track + .review-controls'))
  assert.match(doc.querySelectorAll('blockquote')[4].textContent,/치얼업해주시니 더 용기가 납니다/)
  assert.equal(doc.querySelectorAll('.logo img[src="/dolphin-white.png"]').length,2)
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

test('The fee finder covers each course and applies the surcharge only for solo registration', () => {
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
        const [base,solo] = Array.from(row.querySelectorAll('td'), cell => Number(cell.textContent.replace(/[^0-9]/g,'')))
        for (const [count,total] of [['1',base+solo],['2',base*2]]) {
          people.value = count
          finder.querySelector('button').click()
          assert.ok(estimate.open)
          assert.equal(estimate.querySelector('.total').textContent,total.toLocaleString('ko-KR')+'원',item.value)
          assert.equal(estimate.querySelector('.line').href,guides[option.index])
          assert.match(estimate.querySelector('.estimate-note').textContent,/풀 입장료/)
          estimate.open = false
        }
      }
    }
    assert.deepEqual(seen,Array.from(doc.querySelectorAll('.rates tbody tr'),row => row.id))
  } finally { window.close() }
})

test('Hub menu, course shortcuts and no-motion fallback', () => {
  const dom = new JSDOM(html,{url:'https://ocean-51.com/',runScripts:'outside-only'})
  const {window} = dom
  const doc = window.document
  try {
    window.matchMedia = query => ({matches:query.includes("reduced-motion"),addEventListener(){}})
    window.eval(readFileSync('public/hub.js','utf8'))
    const dialog = doc.querySelector('dialog')
    dialog.showModal = () => { dialog.open = true }
    dialog.close = () => { dialog.open = false }
    for (const selector of ['.consult', '#about .line', '#fees .fee-actions .button']) {
      const trigger = doc.querySelector(selector)
      assert.equal(trigger.getAttribute('aria-controls'),dialog.id)
      trigger.click()
      assert.ok(dialog.open)
      dialog.click()
      assert.ok(!dialog.open)
    }
    doc.querySelector('.menu').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'true')
    doc.querySelector('#sections a').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'false')
    assert.equal(doc.querySelector('.hero .button').hash,'#courses')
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
    assert.deepEqual(active(),[dots[0]])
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
    assert.equal(panels.length, /kids|hybrid/.test(dest) ? 3 : 10)
    for (const panel of panels) {
      assert.equal(panel.querySelectorAll('dd').length,3)
      assert.ok(readFileSync('public'+panel.querySelector('img').src).length)
    }
    assert.ok(guide.querySelector('#offer .button'))
    if (dest.includes('kids')) {
      assert.doesNotMatch(guide.querySelector('.journey').textContent,/Instructor/)
      assert.equal(guide.querySelector('#offer .button').href,'https://pf.kakao.com/_jPddn')
    }
  }
})

test('Review controls page by three on desktop and by one on mobile', () => {
  const dom = new JSDOM(html,{runScripts:'outside-only'})
  const {window} = dom
  const doc = window.document
  try {
    let resize
    const breakpoint = {matches:false,addEventListener(type,fn){resize=fn}}
    window.matchMedia = query => query === '(max-width:780px)' ? breakpoint : {matches:true,addEventListener(){}}
    const track = doc.getElementById('review-track')
    Object.defineProperties(track, {clientWidth:{value:300},scrollWidth:{get:()=>breakpoint.matches?1800:624}})
    Array.from(track.children).forEach((card,i) => Object.defineProperty(card,'offsetLeft',{get:()=>i*(breakpoint.matches?300:108)}))
    track.scrollTo = ({left}) => {
      track.scrollLeft = left
      track.dispatchEvent(new window.Event('scroll'))
    }
    window.eval(readFileSync('public/hub.js','utf8'))
    const next = doc.querySelector('.review-controls button:last-child')
    const counter = doc.querySelector('.review-controls span')
    assert.equal(counter.textContent,'1 / 2')
    next.click()
    assert.equal(track.scrollLeft,324)
    assert.equal(counter.textContent,'2 / 2')
    next.click()
    assert.equal(track.scrollLeft,0)
    breakpoint.matches = true
    resize()
    assert.equal(counter.textContent,'1 / 6')
    next.click()
    assert.equal(track.scrollLeft,300)
    assert.equal(counter.textContent,'2 / 6')
    assert.match(doc.querySelector('.contact-row a[href^="mailto:"]').parentElement.previousElementSibling.textContent,/운영시간/)
  } finally {window.close()}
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
  assert.equal(viewer.querySelector('header a').href,'/#locations')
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
