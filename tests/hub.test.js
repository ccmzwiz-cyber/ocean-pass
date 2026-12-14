import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'

const html = readFileSync('public/hub.html', 'utf8')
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
