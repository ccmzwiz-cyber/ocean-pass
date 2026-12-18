import {readFileSync, writeFileSync} from 'node:fs'
import {courses,licenseNote} from '../src/courseCatalog.js'

const pages = {
  freediving:['freediving','프리다이빙'],
  scuba:['scuba','스쿠버다이빙'],
  hybrid:['blue-hybrid','블루 하이브리드']
}
const covers = {
  'fd-trial':['First Breath','dive'],
  'fd-lv1':['Level One','blue'],
  'fd-lv2-pool2':['Freediver','cenote'],
  'fd-lv3':['Depth Training','tour'],
  'fd-advanced':['Advanced','blue'],
  'fd-lv12':['Level 1+2','dive'],
  'fd-lv123':['Level 1+2+3','reef'],
  'fd-aida4':['Master Level','cenote'],
  'fd-master':['Master','blue'],
  'sc-trial':['Try Scuba','scuba'],
  'sc-ow':['Open Water','reef'],
  'sc-aow':['Advanced Open Water','tour'],
  'sc-oa':['Open + Advanced','reef'],
  'sc-rescue':['Rescue Diver','scuba'],
  'sc-dm':['Divemaster','tour'],
  'hy-fw':['Blue Hybrid','blue'],
  'hy-foad':['Hybrid Plus','cenote'],
  'kids-free':['Kids Free','kids'],
  'kids-scuba':['Kids Scuba','scuba']
}

function table(key) {
  const rows = courses.filter(c=>c.category===key).map(c=>{
    const attrs = c.soloOnly ? 'data-solo' : c.base===null ? 'data-consult' : `data-extra="${c.extra}"`
    return `<tr id="${c.id}" ${attrs}><th scope="row">${c.name}${c.detail ? `<small>${c.detail}</small>` : ''}</th><td>${c.soloOnly ? '-' : c.base2Price}</td><td>${c.soloPrice}${c.surcharge ? `<small>${c.surcharge}</small>` : ''}</td></tr>`
  })
  return `<table aria-label="${pages[key][1]} 요금"><thead><tr><th>코스</th><th>2인 이상<small>1인 기준</small></th><th>1인 단독</th></tr></thead><tbody>
            ${rows.join('\n            ')}
          </tbody></table>`
}

const kids = [{id:'kids-free',name:'키즈 프리다이빙'},{id:'kids-scuba',name:'키즈 스쿠버다이빙'}]
const cards = [...courses,...kids].map((c,i)=>{
  const [heading,image] = covers[c.id]
  const [page,label] = pages[c.category] || ['kids-diving','키즈 다이빙']
  const info = !c.category ? '개설 일정 · 보호자 상담' : [c.scheduleText,c.soloOnly ? '1인 전용' : c.base ? '2인 동반 시 1인' : '',c.base2Price].filter(Boolean).join(' · ')
  return `<a href="/${page}.html#${c.id}">
          <img src="/flagship/${image}.webp" alt="" loading="lazy" decoding="async">
          <span>${String(i+1).padStart(2,'0')} &nbsp; / &nbsp; ${label}</span>
          <h3 lang="en">${heading}</h3>
          <strong>${c.name}</strong><p>${info}</p>
        </a>`
}).join('\n        ')

for (const page of ['hub',...Object.values(pages).map(([key])=>key)]) {
  const file = `public/${page}.html`
  let html = readFileSync(file,'utf8').replaceAll('\r\n','\n')
  for (const [key,[path,label]] of Object.entries(pages)) {
    if (page!=='hub' && page!==path) continue
    const target = new RegExp(`<table aria-label="${label} 요금">[^]*?</table>`)
    if (!target.test(html)) throw Error(file + label)
    html = html.replace(target,table(key))
  }
  html = html.replace(/<p class="license-note">.*?<\/p>/,`<p class="license-note">${licenseNote}</p>`)
  if (page==='hub') html = html.replace(/<div class="catalog">[^]*?<\/div>/,`<div class="catalog">\n        ${cards}\n      </div>`)
  if (page==='freediving') html = html.replace(/<p data-course="([^"]+)">.*?<\/p>/g,(_,id)=>{
    const c = courses.find(item=>item.id===id)
    return `<p data-course="${id}">${c.scheduleText}${c.soloOnly ? ' · 1인 '+c.soloPrice : ''}</p>`
  })
  writeFileSync(file,html)
}
