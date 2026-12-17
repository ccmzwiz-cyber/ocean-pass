const header = document.querySelector('header')
const menu = document.querySelector('.menu')
const sections = document.querySelector('#sections')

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
  if (!menu.contains(event.target)) showMenu(false)
})
document.addEventListener('keydown', event => {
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

const consultation = document.querySelector('#consult-dialog')
function openConsultation(event) {
  if (!consultation.showModal) return
  event.preventDefault()
  consultation.showModal()
}
document.querySelectorAll('[aria-controls="consult-dialog"]').forEach(trigger => {
  trigger.addEventListener('click', openConsultation)
})
consultation.addEventListener('click', event => {
  if (event.target === consultation) consultation.close()
})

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
      const heading = row.cells[0].cloneNode(true)
      heading.querySelector('br')?.replaceWith(' ')
      heading.querySelector('small')?.before(' · ')
      const label = heading.textContent.replace('프리 Level 1+2 + ', '프리 1+2 · ').replace('+어드밴스드', '+ 어드밴스드')
      return new Option(label, row.id)
    }))
  }
  discipline.addEventListener('change', listCourses)
  listCourses()
  finder.addEventListener('submit', event => {
    event.preventDefault()
    const row = document.getElementById(course.value)
    const price = column => Number(row.cells[column].textContent.replace(/\D/g, ''))
    const count = Number(people.value)
    const extra = count === 1 ? price(2) : 0
    estimate.querySelector('.selection').textContent =
      [discipline, course, people].map(field => field.selectedOptions[0].text).join(' / ')
    estimate.querySelector('.base').textContent = won(price(1))
    estimate.querySelector('.extra').textContent = won(extra)
    estimate.querySelector('.total').textContent = won(price(1) * count + extra)
    const notes = ['풀 입장료와 수원·성남 장비 대여료는 별도입니다.']
    if (!row.id.endsWith('-trial')) {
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

const track = document.querySelector('#review-track')
const pager = document.querySelector('.review-controls')
const reviews = track.querySelectorAll('.review-page')
const singleReview = window.matchMedia('(max-width:780px)')
const pageNumber = pager.querySelector('b')
const totalPages = pager.querySelector('.review-total')
const [previous, next] = pager.querySelectorAll('button')

function reviewCount() {
  return Math.ceil(reviews.length / (singleReview.matches ? 1 : 3))
}
function reviewIndex() {
  const max = track.scrollWidth - track.clientWidth
  const fraction = Math.max(0, Math.min(1, track.scrollLeft / (max || 1)))
  return Math.round(fraction * (reviewCount() - 1))
}
function syncReviews() {
  const number = String(reviewIndex() + 1)
  if (pageNumber.textContent !== number) pageNumber.textContent = number
}
function updateReviewLayout() {
  totalPages.textContent = String(reviewCount())
  syncReviews()
}
function moveReviews(step) {
  const count = reviewCount()
  const index = (reviewIndex() + step + count) % count
  const first = reviews[index * (singleReview.matches ? 1 : 3)]
  track.scrollTo({left:first.offsetLeft - reviews[0].offsetLeft, behavior:reduced.matches ? 'instant' : 'smooth'})
}
function pageReviews(step) {
  moveReviews(step)
  if (track.getBoundingClientRect().top < 0) {
    track.focus({preventScroll:true})
    track.scrollIntoView({block:'start'})
  }
}
previous.addEventListener('click', () => pageReviews(-1))
next.addEventListener('click', () => pageReviews(1))
track.addEventListener('scroll', syncReviews, {passive:true})
singleReview.addEventListener('change', updateReviewLayout)
updateReviewLayout()
track.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  moveReviews(event.key === 'ArrowRight' ? 1 : -1)
})
// Touchscreens and trackpads use native scroll snapping. Mouse users can drag a photo.
let dragStart = null
track.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 || !event.target.matches('img')) return
  event.preventDefault()
  track.setPointerCapture(event.pointerId)
  dragStart = event.clientX
})
track.addEventListener('pointerup', event => {
  if (dragStart === null) return
  const delta = dragStart - event.clientX
  dragStart = null
  if (Math.abs(delta) > 40) moveReviews(Math.sign(delta))
})
track.addEventListener('lostpointercapture', () => { dragStart = null })
pager.hidden = false
