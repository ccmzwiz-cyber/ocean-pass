import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'

const html = readFileSync('public/hub.html', 'utf8')
test('Hub uses the supplied review photos in two groups, the company contacts and a 120px tab icon', () => {
  const doc = new JSDOM(html).window.document
  assert.equal(doc.querySelector('#courses').nextElementSibling.id, 'reviews')
  const groups = [...doc.querySelectorAll('#review-track .review-page')]
  assert.deepEqual(groups.map(group => [...group.querySelectorAll('figure')].map(card => {
    const image = card.querySelector('img')
    assert.ok(card.querySelector('img + blockquote').textContent.trim())
    const bytes = readFileSync('public' + image.src)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [400,250])
    return image.src
  })), [['/reviews/6.png','/reviews/3.png','/reviews/2.png'],['/reviews/5.png','/reviews/7.png','/reviews/8.png']])
  const icon = doc.querySelector('link[rel="icon"][sizes="120x120"]')
  const png = readFileSync('public' + icon.href)
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [120,120])
  const company = doc.querySelector('footer .company')
  for (const link of company.querySelectorAll('a')) {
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
  for (const link of doc.querySelectorAll('.book,.button:not(.ghost)')) assert.equal(link.href,'https://pass.ocean-51.com/')
})

test('Hub menu, course shortcuts and reduced-motion gallery', () => {
  const dom = new JSDOM(html,{url:'https://ocean-51.com/',runScripts:'outside-only'})
  const {window} = dom
  const doc = window.document
  try {
    window.matchMedia = () => ({matches:true,addEventListener(){}})
    window.eval(readFileSync('public/hub.js','utf8'))
    doc.querySelector('.menu').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'true')
    doc.querySelector('#sections a').click()
    assert.equal(doc.querySelector('.menu').getAttribute('aria-expanded'),'false')
    for (const card of doc.querySelectorAll('.cards a')) {
      const fees = doc.querySelector(card.hash)
      fees.open = false
      card.click()
      assert.ok(fees.open)
    }
    const play = doc.querySelector('.play')
    assert.equal(play.getAttribute('aria-label'),'자동 재생')
    play.click()
    assert.equal(play.getAttribute('aria-label'),'자동 재생 정지')
    doc.querySelectorAll('.gallery [aria-pressed]')[1].click()
    assert.equal(doc.querySelector('.photos .active').getAttribute('src'),'/ocean-51-scuba.jpg')
    assert.equal(play.getAttribute('aria-label'),'자동 재생')
  } finally {
    window.close()
  }
})
