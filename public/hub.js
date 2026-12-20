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
if (finder && estimate?.showModal) {
  const {discipline, course, people} = finder.elements
  const number = new Intl.NumberFormat('ko-KR')
  const won = amount => number.format(amount) + '원'
  const total = estimate.querySelector('.total')
  let frame
  function showTotal(unit, count) {
    if (frame) cancelAnimationFrame(frame)
    const amount = Number(unit.replace(/[,원]/g, '')) * count
    const final = Number.isFinite(amount) ? won(amount) : unit
    total.setAttribute('aria-label', final)
    if (!amount || reduced.matches) {
      total.textContent = final
      return
    }
    total.textContent = won(0)
    const start = performance.now()
    function tick(now) {
      if (!estimate.open) return
      const progress = Math.min(1, Math.max(0, (now - start) / 700))
      total.textContent = won(Math.round(amount * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  const chat = document.createElement('a')
  chat.href = 'https://pf.kakao.com/_jPddn/chat'
  chat.className = 'button'
  chat.target = '_blank'
  chat.rel = 'noopener noreferrer'
  chat.textContent = '카카오톡으로 상담하기'
  estimate.querySelector('.button').before(chat)

  let preferredCount = people.value
  people.addEventListener('change', () => { preferredCount = people.value })
  function syncPeople() {
    const solo = document.getElementById(course.value).hasAttribute('data-solo')
    people.value = solo ? '1' : preferredCount
    people.disabled = solo
  }
  course.addEventListener('change', syncPeople)
  function listCourses() {
    const rows = document.getElementById(discipline.value).querySelectorAll('tbody tr[id]')
    course.replaceChildren(...Array.from(rows, row => {
      const label = row.cells[0].firstChild.textContent
      return new Option(label, row.id)
    }))
    syncPeople()
  }
  discipline.addEventListener('change', listCourses)
  listCourses()
  finder.addEventListener('submit', event => {
    event.preventDefault()
    const row = document.getElementById(course.value)
    syncPeople()
    const count = Number(people.value)
    const single = row.hasAttribute('data-solo')
    const unit = row.cells[count===1 ? 2 : 1].textContent
    const scuba = discipline.value !== 'freediving'
    const trial = row.id.endsWith('-trial')
    estimate.querySelector('.selection').textContent =
      [discipline, course, people].map(field => field.selectedOptions[0].text).join(' / ')
    estimate.querySelector('.base').textContent = unit
    estimate.querySelector('.estimate-count').textContent = count === 2 ? '2인 기준' : '1인'
    showTotal(unit, count)
    estimate.querySelector('.estimate-note').textContent = single ? '1인 개인 등록 전용 과정입니다.' :
      count === 2 ? '3인 이상은 카카오톡으로 단체 혜택을 문의해 주세요.' : ''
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
function setupPools(poolTrack) {
  if (!poolTrack) return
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
}
setupPools(document.querySelector('#pool-track'))
