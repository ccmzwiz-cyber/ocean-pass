import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import test from 'node:test'
import {JSDOM} from 'jsdom'

const origin = 'https://ocean-51.com'
const read = file => readFileSync(file, 'utf8')
const files = ['deepstation.html', 'in-action.html', ...readdirSync('public').filter(name => name.endsWith('.html')).map(name => 'public/'+name)]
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
  assert.equal(resource('robots.txt').replaceAll('\r\n','\n').trim(),'User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml')
  const xml = new JSDOM(resource('sitemap.xml'),{contentType:'application/xml'}).window.document
  assert.equal(xml.documentElement.namespaceURI,'http://www.sitemaps.org/schemas/sitemap/0.9')
  assert.deepEqual(Array.from(xml.querySelectorAll('urlset > url > loc'),n=>n.textContent).sort(),pages.map(p=>p.url).sort())
})

test('short Naver snippets and unique headings on all public pages', () => {
  for (const {doc,url} of pages) {
    assert.ok([...doc.title].length <= 15,url)
    assert.ok([...doc.querySelector('meta[name=description]').content].length <= 45,url)
    assert.equal(doc.querySelectorAll('h1').length,1,url)
  }
})

test('course pages link from home and RSS and show the same rates as the verified hub', () => {
  const home = pages.find(p=>p.url === origin+'/').doc
  const graph = doc=>JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph']
  const org = graph(home).find(x=>x['@type']==='EducationalOrganization')
  assert.ok(home.body.textContent.includes(org.telephone))
  assert.ok(home.body.textContent.includes(org.address.streetAddress))
  for (const link of org.sameAs) assert.ok(home.querySelector('a[href="'+link+'"]'))
  assert.equal(home.querySelector('link[type="application/rss+xml"]').href,origin+'/rss.xml')
  const feed = new JSDOM(read('public/seo/rss.xml'),{contentType:'application/xml'}).window.document
  const links = [...home.querySelectorAll('.course-guides a')].map(a=>a.href)
  assert.equal(new Set(links).size,4)
  assert.deepEqual([...feed.querySelectorAll('item > link')].map(n=>n.textContent),links)
  for (const url of links) {
    const {doc} = pages.find(p=>p.url===url)
    const course = graph(doc).find(x=>x['@type']==='Course')
    assert.equal(course.url,url)
    assert.equal(course.name,doc.querySelector('h1').textContent)
    assert.equal(course.provider['@id'],org['@id'])
    if (url.endsWith('/kids-diving.html')) {
      assert.ok(doc.querySelector('a[href="https://pf.kakao.com/_jPddn"]'))
      assert.equal(doc.querySelector('table'),null)
      continue
    }
    const table = doc.querySelector('table')
    assert.equal(table.outerHTML,home.querySelector('table[aria-label="'+table.getAttribute('aria-label')+'"]').outerHTML)
    assert.ok(doc.querySelector('a[href="https://pass.ocean-51.com/courses"]'))
  }
})

test('canonical domain excludes catch-all while reservation SPA keeps its routes', () => {
  const {rewrites,redirects}=JSON.parse(read('vercel.json'))
  const host=[{type:'host',value:'ocean-51.com'}]
  const root=rewrites.find(r=>r.source==='/')
  assert.deepEqual(root.has,host)
  assert.equal(root.destination,'/hub.html')
  const fallback=rewrites.filter(r=>r.destination==='/pass.html')
  assert.equal(fallback.length,1)
  assert.deepEqual(fallback[0].missing,host)
  assert.equal(fallback[0].destination,'/pass.html')
  const matches = new RegExp('^' + fallback[0].source + '$')
  assert.ok(matches.test('/courses'))
  assert.ok(!matches.test('/api/google-redirect'))
  for (const source of ['/hub.html','/index.html']) {
    const redirect=redirects.find(r=>r.source===source)
    assert.deepEqual(redirect.has,host)
    assert.equal(redirect.destination,'/')
    assert.ok(redirect.permanent)
  }
  for (const name of ['rss.xml','sitemap.xml','robots.txt']) {
    const route=rewrites.find(r=>r.source==='/'+name)
    assert.deepEqual(route.has,host)
    assert.equal(route.destination,'/seo/'+name)
  }
})
