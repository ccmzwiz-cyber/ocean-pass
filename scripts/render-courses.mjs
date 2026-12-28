import {readFileSync, writeFileSync} from 'node:fs'
import {won,courses,levelPairs,comparisonNote} from '../src/courseCatalog.js'

const pages = {
  freediving:['freediving','프리다이빙'],
  scuba:['scuba','스쿠버다이빙'],
  hybrid:['blue-hybrid','블루 하이브리드']
}
const covers = {
  'fd-padi-trial':['First Breath','reef'],
  'fd-trial':['First Breath','dive'],
  'fd-lv1':['Level One','blue'],
  'fd-lv2-pool2':['Freediver','cenote'],
  'fd-lv3':['Depth Training','tour'],
  'fd-basic':['Basic Freediver','reef'],
  'fd-freediver':['Freediver','cenote'],
  'fd-padi12':['Basic + Free','tour'],
  'fd-padi123':['Full Journey','dive'],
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
  const group = courses.filter(c=>c.category===key)
  const rows = group.map((c,i)=>{
    const attrs = ` data-base="${c.base}" data-solo="${c.solo}"` + (c.pack ? ` data-pack="${c.pack}"` : '') + (c.soloOnly ? ' data-single' : '')
    const deals = c.pack ? `<span class="deals"><em>패키지 할인! ${won(c.pack)}</em>${c.duo ? `<em class="duo">2인 등록 추가 할인!! ${won(c.duo)}</em>` : ''}</span>` : ''
    const prices = c.soloOnly ? `<td colspan="2">${c.soloPrice}</td>` : `<td>${c.base2Price}</td><td>${c.soloPrice}</td>`
    const agency = key==='scuba'?'PADI':c.agency
    const title = agency && (i===0 || key!=='scuba' && agency!==group[i-1]?.agency) ?
      `<tr class="agency"><th colspan="3"><a href="/${agency.toLowerCase()}.html"><span>${agency} ${pages[key][1]}</span><img src="/${agency.toLowerCase()}.png" alt="" loading="lazy"></a></th></tr>` : ''
    return `${title}<tr id="${c.id}"${attrs}><th scope="row">${c.name}${c.detail ? `<small>${c.detail}</small>` : ''}${deals}</th>${prices}</tr>`
  })
  return `<table aria-label="${pages[key][1]} 요금"><thead><tr><th>코스</th><th>2인 이상 등록</th><th>1인 개인 등록</th></tr></thead><tbody>
            ${rows.join('\n            ')}
          </tbody></table>${group.some(c=>c.pack) ? '<p class="deal-note">패키지 할인은 같은 과정을 1인으로 각각 등록할 때의 합계와 비교한 금액입니다. 2인 등록 추가 할인은 1인당 금액입니다.</p>' : ''}`
}

const kids = [{id:'kids-free',name:'키즈 프리다이빙'},{id:'kids-scuba',name:'키즈 스쿠버다이빙'}]
const cards = [...courses,...kids].map((c,i)=>{
  const [heading,image] = covers[c.id]
  const [page,label] = pages[c.category] || ['kids-diving','키즈 다이빙']
  const info = !c.category ? '개설 일정 · 보호자 상담' : [c.scheduleText,c.soloOnly ? '' : '2인 이상 등록',c.base2Price].filter(Boolean).join(' · ')
  return `<a href="/${page}.html#${c.id}">
          <img src="/flagship/${image}.webp" alt="" loading="lazy" decoding="async">
          <span>${String(i+1).padStart(2,'0')} &nbsp; / &nbsp; ${label}</span>
          <h3 lang="en">${heading}</h3>
          <strong>${c.name}</strong><p>${info}</p>${c.pack ? `<em class="deal">최대 ${won(c.pack+c.duo)} 할인</em>` : ''}
        </a>`
}).join('\n        ')

for (const page of ['hub',...Object.values(pages).map(([key])=>key)]) {
  const file = `public/${page}.html`
  let html = readFileSync(file,'utf8').replaceAll('\r\n','\n')
  for (const [key,[path,label]] of Object.entries(pages)) {
    if (page!=='hub' && page!==path) continue
    const target = new RegExp(`<table aria-label="${label} 요금">[^]*?</table>(?:<p class="deal-note">[^]*?</p>)?`)
    if (!target.test(html)) throw Error(file + label)
    html = html.replace(target,table(key))
    if(key==='freediving') {
      const compare = `<div class="level-map"><h3>프리다이빙 레벨 비교</h3>
        ${levelPairs.map((name,i)=>`<div><b>AIDA ${i+1}</b><span>PADI ${name}</span></div>`).join('')}
        <p>${comparisonNote}</p></div>`
      html=html.replace(/<div class="level-map">[^]*?<\/p><\/div>/,'').replace(target,table(key)+compare)
    }
  }
  if (page==='hub') html = html.replace(/<div class="catalog">[^]*?<\/div>/,`<div class="catalog">\n        ${cards}\n      </div>`)
  if (page==='freediving') html = html.replace(/<p data-course="([^"]+)">.*?<\/p>/g,(_,id)=>{
    const c = courses.find(item=>item.id===id)
    return `<p data-course="${id}">${c.scheduleText}${c.soloOnly ? ' · '+c.soloPrice : ''}</p>`
  })
  writeFileSync(file,html)
}
