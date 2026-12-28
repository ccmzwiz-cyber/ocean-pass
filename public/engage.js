// 홈페이지 몰입 효과: 읽기 진행 막대, 스크롤 등장, 1회성 상담 안내.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const bar = document.createElement('div')
  bar.className = 'read-progress'
  bar.setAttribute('aria-hidden', 'true')
  document.body.append(bar)
  let ticking = false
  const paint = () => {
    const max = document.documentElement.scrollHeight - innerHeight
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(scrollY / max, 1) : 0) + ')'
    ticking = false
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint) } }, {passive: true})
  paint()

  if (!calm && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll(
      '#about :is(h2,h3,p,.line,.button), #courses .course-head :is(h2,p), #fees :is(h2,.rates,.fee-actions), ' +
      '#system :is(h3,p,a), #explore :is(h2,.course-head p,.shortcuts), #faq :is(h2,h3,details), .strip-heading, ' +
      '.brand-lead p, .brand-row > div > *, .brand-close :is(h2,p), .lead-instructor > div > *, .duo')
    const seen = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('in')
      seen.unobserve(entry.target)
    }), {rootMargin: '0px 0px -8% 0px'})
    targets.forEach((el, i) => {
      if (el.getBoundingClientRect().top < innerHeight) return
      el.classList.add('rv')
      el.style.transitionDelay = (i % 4) * 70 + 'ms'
      seen.observe(el)
    })
  }

  // 긴 후기는 세 줄로 접고 '더보기'로 펼친다. 옆 후기로 넘어가면 다시 접어 아래 공간이 비지 않게 한다.
  document.querySelectorAll('#review-track blockquote').forEach(quote => {
    const text = document.createElement('span')
    text.className = 'review-text'
    text.append(...quote.childNodes)
    const more = document.createElement('button')
    more.type = 'button'
    more.className = 'more-text'
    quote.append(text, more)
    const set = open => {
      quote.classList.toggle('clamped', !open)
      more.textContent = open ? '접기' : '… 더보기'
      more.setAttribute('aria-expanded', String(open))
    }
    const fit = () => {
      if (more.getAttribute('aria-expanded') === 'true') return
      more.hidden = text.scrollHeight <= text.clientHeight + 2
    }
    set(false)
    fit()
    more.onclick = () => set(quote.classList.contains('clamped'))
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(quote)
    const page = quote.closest('figure')
    new MutationObserver(() => {
      if (page.dataset.side && page.dataset.side !== 'center') { set(false); fit() }
    }).observe(page, {attributes:true, attributeFilter:['data-side']})
  })

  // 요금을 본 뒤 머무르거나(모바일) 창을 떠나려 할 때(PC) 한 번만 상담 안내.
  const KEY = 'o51-nudge'
  let shown = false
  try { shown = sessionStorage.getItem(KEY) === '1' } catch { /* storage off */ }
  function nudge() {
    if (shown) return
    shown = true
    try { sessionStorage.setItem(KEY, '1') } catch { /* storage off */ }
    const box = document.createElement('aside')
    box.className = 'nudge'
    box.setAttribute('role', 'status')
    box.innerHTML = '<p><b>첫 다이빙, 혼자 고민하지 마세요.</b><span>강사가 일정·비용·준비물을 바로 알려드립니다.</span></p>' +
      '<a href="https://pf.kakao.com/_jPddn/chat" target="_blank" rel="noopener noreferrer">카카오톡 상담</a>' +
      '<button type="button" aria-label="안내 닫기">×</button>'
    box.querySelector('button').onclick = () => box.remove()
    document.body.append(box)
    requestAnimationFrame(() => box.classList.add('in'))
  }
  const fees = document.querySelector('main > #fees')
  if (fees && 'IntersectionObserver' in window) {
    let timer
    new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (entry.isIntersecting) timer = setTimeout(nudge, 6000)
    }, {threshold: .3}).observe(fees)
  }
  document.addEventListener('mouseout', e => {
    if (!e.relatedTarget && e.clientY <= 0 && scrollY > innerHeight) nudge()
  })
})()
