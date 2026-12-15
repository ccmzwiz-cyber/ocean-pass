import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import test from 'node:test'
import {JSDOM} from 'jsdom'

const origin = 'https://ocean-51.com'
const read = file => readFileSync(file, 'utf8')
const files = ['deepstation.html', ...readdirSync('public').filter(name => name.endsWith('.html')).map(name => 'public/'+name)]
const pages = files.map(file => {
  const url = origin + (file === 'public/hub.html' ? '/' : '/'+file.replace(/^public\//, ''))
  return {url, doc:new JSDOM(read(file), {url}).window.document}
})

test('Naver verification appears once in the static homepage head', () => {
  const {doc} = pages.find(p => p.url === origin+'/')
  const tags = doc.head.querySelectorAll('meta[name="naver-site-verification"]')
  assert.equal(tags.length, 1)
  assert.equal(tags[0].content,'bc5facbcd0023462eb877bff91568a9345f8cd61')
  const summary = doc.title+' '+doc.head.querySelector('meta[name=description]').content
  for (const keyword of ['수원 프리다이빙','수원 스쿠버다이빙','수원 다이빙 교육','디오션51']) assert.ok(summary.includes(keyword))
})

test('public documents have unique metadata and crawlable social images', () => {
  const titles = new Set(), descriptions = new Set()
  for (const {url, doc} of pages) {
    function one(selector) {
      const elements = doc.head.querySelectorAll(selector)
      assert.equal(elements.length,1,url+' '+selector)
      return elements[0]
    }
    const og = field => one('meta[property="og:'+field+'"]').content
    assert.equal(one('link[rel=canonical]').href,url)
    assert.equal(og('url'),url)
    assert.equal(og('title'),one('title').textContent)
    assert.equal(og('description'),one('meta[name=description]').content)
    assert.ok(og('title').includes('디오션51') && og('description').trim())
    assert.equal(og('type'),'website')
    const image = new URL(og('image'))
    assert.equal(image.origin,origin)
    assert.ok(readFileSync('public'+image.pathname).length>0)
    for (const tag of doc.querySelectorAll('meta[name=robots],meta[name=googlebot],meta[name=yeti]')) {
      assert.doesNotMatch(tag.content,/noindex|nofollow|none/i)
    }
    titles.add(doc.title)
    descriptions.add(og('description'))
  }
  assert.equal(titles.size,pages.length)
  assert.equal(descriptions.size,pages.length)
})

test('crawler files precede the hub fallback only on the brand domain and cover all public pages', () => {
  const {rewrites} = JSON.parse(read('vercel.json'))
  function resource(name) {
    const rule = rewrites.find(r => r.source === '/'+name || r.source === '/(.*)')
    assert.deepEqual(rule.has,[{type:'host',value:'ocean-51.com'}])
    assert.equal(rule.destination,'/seo/'+name)
    return read('public'+rule.destination)
  }
  assert.equal(resource('robots.txt').trim(),'User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml')
  const xml = new JSDOM(resource('sitemap.xml'),{contentType:'application/xml'}).window.document
  assert.equal(xml.documentElement.namespaceURI,'http://www.sitemaps.org/schemas/sitemap/0.9')
  assert.deepEqual(Array.from(xml.querySelectorAll('urlset > url > loc'),n=>n.textContent).sort(),pages.map(p=>p.url).sort())
})
