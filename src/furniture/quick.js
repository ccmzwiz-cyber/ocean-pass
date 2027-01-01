// 카탈로그 오른쪽 아래에 떠 있는 이동 막대와 상담 아이콘.
import {contacts, el, home, icon, track} from './data'

const talks = [['kakao', '카카오톡 상담', 'talk.svg'], ['whatsapp', 'WhatsApp 상담', 'whatsapp.svg'], ['line', 'LINE 상담', 'line.webp']]
export function quick() {
  const go = (name, label, href, run) => el('a', {href, 'aria-label':label, onclick:run && (e => { e.preventDefault(); run() })}, icon(name), el('span', {'aria-hidden':'true'}, label))
  const jump = target => { const node = document.querySelector(target); if (node) scrollTo({top:target === 'body' ? 0 : node.getBoundingClientRect().top+scrollY-130, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'}) }
  const bar = el('aside', {class:'quick', 'aria-label':'빠른 이동과 상담'},
    el('nav', {class:'go', 'aria-label':'빠른 이동'}, go('top', '맨 위로', '#all', () => jump('body')), go('home', '회사 소개', home), go('form', '견적 문의', '#inquiry', () => jump('#inquiry'))),
    el('nav', {class:'talk', 'aria-label':'상담'}, talks.map(([to, label, logo]) => el('a', {class:to, href:contacts[to], target:'_blank', rel:'noopener noreferrer', 'aria-label':label+' (새 창)', onclick:() => track('가구 상담 누르기', {to})}, el('img', {src:'/furniture/logo/'+logo, alt:''}), el('span', {'aria-hidden':'true'}, label)))))
  document.body.append(bar)
  // 문의 양식에는 같은 상담 버튼이 있으므로 겹치지 않게 감춘다. 목록을 다시 그리면 새 양식을 지켜본다.
  const watch = new IntersectionObserver(([e]) => bar.classList.toggle('near', e.isIntersecting), {rootMargin:'0px 0px -120px'})
  return () => { watch.disconnect(); bar.classList.remove('near'); const form = document.querySelector('#inquiry'); if (form) watch.observe(form) }
}
