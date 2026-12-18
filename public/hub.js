const header = document.querySelector('header')
const menu = document.querySelector('.menu')
const sections = document.querySelector('#sections')
const menus = [...sections.querySelectorAll('details')]

function updateHeader() {
  header.classList.toggle('solid', window.scrollY > 24)
}
updateHeader()
window.addEventListener('scroll', updateHeader, {passive:true})

function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기')
  sections.classList.toggle('open', open)
}
menu.addEventListener('click', () => showMenu(!sections.classList.contains('open')))
document.addEventListener('click', event => {
  for (const entry of menus) if (!entry.contains(event.target) || event.target.closest('a')) entry.open = false
  if (!menu.contains(event.target) && !event.target.closest('#sections summary')) showMenu(false)
})
document.addEventListener('keydown', event => {
  const brand = menus.find(entry => entry.open)
  if (event.key === 'Escape' && brand) {
    brand.open = false
    brand.querySelector('summary').focus()
    return
  }
  if (event.key === 'Escape' && sections.classList.contains('open')) {
    showMenu(false)
    menu.focus()
  }
})
function openRate() {
  const target = document.getElementById(location.hash.slice(1))
  if (target?.matches('.rates details')) target.open = true
}
window.addEventListener('hashchange', openRate)
openRate()

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

// The public fee table is also the source for the estimator.
const finder = document.querySelector('#finder')
const estimate = document.querySelector('#estimate')
if (estimate.showModal) {
  const {discipline, course, people} = finder.elements
  const won = amount => amount.toLocaleString('ko-KR') + '원'
  function listCourses() {
    const rows = document.getElementById(discipline.value).querySelectorAll('tbody tr[id]')
    course.replaceChildren(...Array.from(rows, row => {
      const label = row.cells[0].firstChild.textContent
      return new Option(label, row.id)
    }))
  }
  discipline.addEventListener('change', listCourses)
  listCourses()
  finder.addEventListener('submit', event => {
    event.preventDefault()
    const row = document.getElementById(course.value)
    const count = Number(people.value)
    const single = row.hasAttribute('data-solo')
    const unit = row.cells[count===1 ? 2 : 1].textContent
    const scuba = discipline.value !== 'freediving'
    const trial = row.id.endsWith('-trial')
    estimate.querySelector('.selection').textContent =
      [discipline, course, people].map(field => field.selectedOptions[0].text).join(' / ')
    estimate.querySelector('.base').textContent = unit
    estimate.querySelector('.estimate-count').textContent = count+'인'
    estimate.querySelector('.total').textContent = unit==='-' ? '-' : won(Number(unit.replace(/\D/g,''))*count)
    estimate.querySelector('.estimate-note').textContent = single ? '1인 개인 등록 전용 과정입니다.' : ''
    estimate.querySelector('.includes').textContent = ['이론 강습','장비 대여(오산·용인)',!trial && '라이선스 발급 비용',scuba && !trial && 'PADI 스쿠버 e러닝'].filter(Boolean).join(' · ')
    estimate.querySelector('.excludes').textContent = ['다이빙 풀 입장료','수원·성남 장비 대여료',scuba && !trial && '스쿠버 해양 실습 실비'].filter(Boolean).join(' · ')
    estimate.querySelector('.line').href = discipline.selectedOptions[0].dataset.guide
    estimate.showModal()
  })
  estimate.addEventListener('click', event => {
    if (event.target === estimate) estimate.close()
  })
  finder.hidden = false
  document.querySelectorAll('[href="#finder"]').forEach(link => { link.hidden = false })
}

// Equal-width cards snap to the center, including the first and last card.
const poolTrack = document.querySelector('#pool-track')
const poolPager = document.querySelector('.pool-dots')
const poolCards = [...poolTrack.children]
const poolDots = poolCards.map(card => {
  const dot = document.createElement('button')
  dot.type = 'button'
  dot.setAttribute('aria-label', card.querySelector('h3').textContent + ' 보기')
  dot.setAttribute('aria-controls', poolTrack.id)
  dot.addEventListener('click', () => {
    poolTrack.scrollTo({
      left:card.offsetLeft - poolCards[0].offsetLeft,
      behavior:reduced.matches ? 'instant' : 'smooth'
    })
  })
  poolPager.append(dot)
  return dot
})
function syncPoolDots() {
  const range = poolTrack.scrollWidth - poolTrack.clientWidth
  const active = Math.round(poolTrack.scrollLeft * (poolDots.length - 1) / (range || 1))
  poolDots.forEach((dot, index) => dot.setAttribute('aria-current', String(index === active)))
}
poolTrack.addEventListener('scroll', syncPoolDots, {passive:true})
window.addEventListener('resize', syncPoolDots)
syncPoolDots()

const login = document.querySelector('#login-choice')
sections.querySelector('[aria-controls="login-choice"]').addEventListener('click', e=>{
  if (login.showModal) {e.preventDefault();login.showModal()}
})
login.addEventListener('click', e=>{if (e.target===login) login.close()})
