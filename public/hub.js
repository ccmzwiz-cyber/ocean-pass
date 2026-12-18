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
    const rows = document.getElementById(discipline.value).querySelectorAll('tbody tr')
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
    const consult = row.hasAttribute('data-consult')
    const single = row.hasAttribute('data-solo')
    const base = row.cells[single ? 2 : 1].firstChild.textContent
    const extra = count === 1 ? Number(row.dataset.extra || 0) : 0
    const total = single ? (count === 1 ? base : '-') :
      consult ? '상담 후 확정' : won(Number(base.replace(/\D/g, '')) * count + extra)
    estimate.querySelector('.selection').textContent =
      [discipline, course, people].map(field => field.selectedOptions[0].text).join(' / ')
    estimate.querySelector('.base').textContent = single && count > 1 ? '-' : base
    estimate.querySelector('.extra').textContent = single ? '-' : consult ? '상담 문의' : won(extra)
    estimate.querySelector('.total').textContent = total
    const notes = ['풀 입장료와 수원·성남 장비 대여료는 별도입니다.']
    if (single) notes.push('1인 전용 과정입니다. 2인 이상 등록 요금은 없습니다.')
    else if (consult) notes.push('단독 과정의 가격은 상담으로 확인하세요.')
    else if (!row.id.endsWith('-trial')) {
      notes.push(discipline.value === 'freediving'
        ? document.querySelector('#freediving .license-note').textContent
        : '스쿠버 해양 실습 실비는 별도입니다.')
    }
    estimate.querySelector('.estimate-note').textContent = notes.join(' ')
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
