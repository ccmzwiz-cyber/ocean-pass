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
  function showTotal(amount) {
    if (frame) cancelAnimationFrame(frame)
    total.setAttribute('aria-label', won(amount))
    if (reduced.matches) {
      total.textContent = won(amount)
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
  // 할인 금액만 보여준다. 합산 요금이나 1인 등록 요금은 함께 적지 않는다.
  function showDeals(row, duo) {
    const pack = Number(row.dataset.pack || 0)
    const extra = row.dataset.solo - row.dataset.base
    const deals = []
    if (pack) deals.push([won(pack), '패키지 할인 혜택 적용중!', ''])
    if (duo && extra) deals.push(['1인당 ' + won(extra), '2인 등록 할인 혜택 적용중!', 'duo'])
    if (!duo && extra) deals.push(['1인당 ' + won(extra), '2인이 함께 등록하면 할인', 'tip'])
    estimate.querySelector('.estimate-deals').replaceChildren(...deals.map(([text, label, kind]) => {
      const item = document.createElement('li')
      const amount = document.createElement('b')
      item.className = kind
      amount.textContent = text
      item.append(amount, ' ' + label)
      return item
    }))
    estimate.querySelector('.estimate-note').textContent = [
      pack && '패키지 할인은 같은 과정을 1인으로 각각 등록할 때의 합계 기준입니다.',
      duo && '3인 이상은 카카오톡으로 단체 혜택을 문의해 주세요.'
    ].filter(Boolean).join(' ')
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
    const solo = document.getElementById(course.value).hasAttribute('data-single')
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
    const duo = people.value === '2'
    const scuba = discipline.value !== 'freediving'
    const trial = row.id.endsWith('-trial')
    estimate.querySelector('.selection').textContent =
      [discipline, course, ...(row.hasAttribute('data-single') ? [] : [people])].map(field => field.selectedOptions[0].text).join(' / ')
    showDeals(row, duo)
    estimate.querySelector('.includes').textContent = ['이론 강습','장비 대여(오산·용인)',!trial && '라이선스 발급 비용',scuba && !trial && 'PADI 스쿠버 e러닝'].filter(Boolean).join(' · ')
    estimate.querySelector('.excludes').textContent = ['다이빙 풀 입장료','수원·성남 장비 대여료',scuba && !trial && '스쿠버 해양 실습 실비'].filter(Boolean).join(' · ')
    estimate.querySelector('.line').href = discipline.selectedOptions[0].dataset.guide
    estimate.showModal()
    showTotal(Number(duo ? row.dataset.base : row.dataset.solo))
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
  // 휴대전화에서는 가운데 카드(오산 테마잠수풀)부터 보여 양옆 카드가 고르게 보인다.
  // iPhone은 화면 밖에서 준 위치를 잊을 때가 있어, 구역이 보이기 직전에 손대지 않았다면 다시 맞춘다.
  const main = Math.floor(poolCards.length / 2)
  let touched = false
  function showMain() {
    if (touched) return
    poolTrack.scrollLeft = poolCards[main].offsetLeft - poolCards[0].offsetLeft
    syncPoolDots()
  }
  for (const type of ['touchstart','pointerdown','wheel','keydown']) {
    poolTrack.parentElement.addEventListener(type, () => { touched = true }, {once:true, passive:true})
  }
  showMain()
  window.addEventListener('load', showMain)
  window.addEventListener('pageshow', showMain)
  if (window.IntersectionObserver) new IntersectionObserver(showMain, {rootMargin:'300px', threshold:[0,.3]}).observe(poolTrack)
}
setupPools(document.querySelector('#pool-track'))

// 첫 다이빙 가이드: 요금표와 계산기를 팝업으로 연다.
const feeDialog = document.querySelector('#fee-dialog')
if (feeDialog?.showModal) {
  document.querySelectorAll('[data-fee-dialog]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault()
    feeDialog.showModal()
  }))
  feeDialog.addEventListener('click', event => {
    if (event.target === feeDialog || event.target.closest('[data-close]')) feeDialog.close()
  })
}
