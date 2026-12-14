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
    timer = setInterval(() => select((current + 1) % photos.length), 7500)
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
