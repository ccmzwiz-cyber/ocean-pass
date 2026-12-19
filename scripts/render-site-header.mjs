import {detailPages} from './detail-pages.mjs'
import {readFileSync, writeFileSync} from 'node:fs'

export const sitePages = [
  'hub', 'about', 'freediving', 'scuba', 'blue-hybrid', 'kids-diving',
  'aida', 'padi', 'dive-tours', 'privacy-policy', 'terms'
].map(page => `public/${page}.html`).concat(['in-action.html', 'deepstation.html'])

const header = readFileSync(new URL('./site-header.html', import.meta.url), 'utf8').trim()
const start = '<!-- site-header:start -->'
const end = '<!-- site-header:end -->'
const block = new RegExp(`${start}[\\s\\S]*?${end}`)

for (const file of sitePages) {
  const html = readFileSync(file, 'utf8')
  if (!block.test(html)) throw new Error(`Missing site header markers in ${file}`)
  writeFileSync(file, html.replace(block, () => `${start}\n${header}\n${end}`)
    .replace(/href="\/site-header\.css(?:\?[^"]*)?"/, 'href="/site-header.css?v=account-4"')
    .replace(/src="\/site-header\.js(?:\?[^"]*)?"/, 'src="/site-header.js?v=account-4"')
    .replace('<body>', '<body id="top">'))
}

for (const [file, markup] of detailPages()) writeFileSync(file, markup)
