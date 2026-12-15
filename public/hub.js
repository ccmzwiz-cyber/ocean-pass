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
  const course = event.target.closest('.cards a')
  if (course) document.getElementById(course.hash.slice(1)).open = true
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

const gallery = document.querySelector('.gallery')
const photos = document.querySelectorAll('.photos img')
const controls = gallery.querySelectorAll('[aria-pressed]')
const toggle = gallery.querySelector('.play')
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
let current = 0
let timer
let playing = !reduced.matches
function select(index) {
  current = index
  photos.forEach((photo, i) => photo.classList.toggle('active', i === index))
  controls.forEach((control, i) => control.setAttribute('aria-pressed', String(i === index)))
  gallery.querySelector('.counter').textContent = String(index + 1).padStart(2, '0')
}
function syncPlayer() {
  clearInterval(timer)
  toggle.textContent = playing ? 'Ⅱ' : '▶'
  toggle.setAttribute('aria-label', playing ? '자동 재생 정지' : '자동 재생')
  if (playing && !document.hidden) {
    timer = setInterval(() => select((current + 1) % photos.length), 5000)
  }
}
controls.forEach((control, index) => control.addEventListener('click', () => {
  playing = false
  syncPlayer()
  select(index)
}))
toggle.addEventListener('click', () => {
  playing = !playing
  syncPlayer()
})
document.addEventListener('visibilitychange', syncPlayer)
reduced.addEventListener('change', () => {
  playing = !reduced.matches
  syncPlayer()
})
gallery.hidden = false
syncPlayer()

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
