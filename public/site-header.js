(() => {
  const header = document.querySelector('.site-header')
  const menu = header.querySelector('.menu')
  const sections = header.querySelector('#sections')
  const groups = [...sections.querySelectorAll('details')]

  const account = sections.querySelector('[data-site-login]')
  const loadAccount = () => import('/site-auth.js')
  // Visitors who only browse a page do not need the authentication SDK.
  // 포털이나 홈페이지에서 로그인한 방문자는 첫 화면에서 바로 계정 상태를 불러온다.
  const signedIn = /(?:^|; )o51_auth=1/.test(document.cookie)
  if (signedIn) account.textContent = '계정 확인 중'
  if (signedIn || document.querySelector('#action-publisher')) loadAccount().catch(() => {})

  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  // 아코디언: 하위 목록의 높이를 움직이며 펼치고 접는다.
  function fold(group, open, animate = true) {
    const body = group.querySelector('div')
    group.motion?.cancel()
    group.motion = null
    group.classList.toggle('expanded', open)
    if (!animate || calm || !body.animate) {
      group.open = open
      return
    }
    const from = group.open ? body.offsetHeight : 0
    group.open = true
    const to = open ? body.offsetHeight : 0
    body.style.overflow = 'hidden'
    const motion = body.animate([
      {height:from+'px', paddingBlock:from ? '' : '0', opacity:open ? 0 : 1},
      {height:to+'px', paddingBlock:to ? '' : '0', opacity:open ? 1 : 0}
    ], {duration:320, easing:'cubic-bezier(.22,1,.36,1)'})
    group.motion = motion
    motion.onfinish = motion.oncancel = () => {
      body.style.overflow = ''
      if (group.motion !== motion) return
      group.motion = null
      group.open = open
    }
  }
  const expanded = group => group.classList.contains('expanded')

  function showMenu(open) {
    if (open) loadAccount().catch(() => {})
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기')
    sections.classList.toggle('open', open)
    // 메뉴를 열면 첫 번째 카테고리(WHY THE OCEAN 51?)를 펼친 상태로 보여준다.
    groups.forEach((group, index) => fold(group, open && index === 0, false))
  }

  menu.addEventListener('click', () => showMenu(!sections.classList.contains('open')))
  document.addEventListener('click', event => {
    if (menu.contains(event.target)) return
    const summary = event.target.closest('#sections summary')
    if (summary) {
      event.preventDefault()
      const target = summary.parentElement
      const open = !expanded(target)
      groups.forEach(group => {
        if (group === target) fold(group, open)
        else if (expanded(group)) fold(group, false)
      })
    } else if (!sections.contains(event.target) || event.target.closest('a')) {
      if (sections.classList.contains('open')) showMenu(false)
    }
  })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !sections.classList.contains('open')) return
    showMenu(false)
    menu.focus()
  })

  sections.querySelector('[data-nickname]').addEventListener('click', async () => {
    showMenu(false)
    menu.focus()
    const auth = await loadAccount()
    await auth.editNickname()
  })

  account.addEventListener('click', async () => {
    const logout = account.hasAttribute('data-logout')
    showMenu(false)
    menu.focus()
    account.disabled = true
    try {
      const auth = await loadAccount()
      await auth.handleAccount(logout)
    } catch {
      window.alert('계정 요청을 처리하지 못했습니다. 새로고침 후 다시 시도하세요.')
    } finally { account.disabled = false }
  })
})()

// 어떤 버튼과 위치가 예약·상담으로 이어지는지 센다(Vercel Web Analytics). 이름·연락처 등 개인 정보는 보내지 않는다.
;(() => {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
  const kinds = [
    ['강습 일정', /pass\.ocean-51\.com\/courses/], ['포털', /pass\.ocean-51\.com/],
    ['카카오 상담', /pf\.kakao\.com/], ['상담 창', /\/4125\.png$/], ['전화 상담', /^tel:/], ['사진첩', /\/in-action\.html/]
  ]
  const places = {about:'소개', courses:'종목 선택', 'open-slots':'남은 자리', system:'특징', 'action-photos':'사진 슬라이드',
    'action-strip':'영상 슬라이드', locations:'다이빙 풀', fees:'코스 요금', explore:'COURSES', reviews:'후기', faq:'가이드', why:'WHY',
    'consult-dialog':'상담 창', 'fee-dialog':'요금 창'}
  function place(link) {
    const box = link.closest('.lightbox')
    if (box) return box.classList.contains('film') ? '영상 팝업' : '사진 팝업'
    if (link.closest('.hero')) return '첫 화면'
    const area = link.closest('section[id],dialog[id]')
    if (area) return places[area.id] || area.id
    return link.closest('.site-header') ? '메뉴' : link.closest('footer') ? '하단 정보' : link.closest('nav') ? '빠른 버튼' : '본문'
  }
  // 창이 닫히거나 페이지가 넘어가기 전에 위치를 읽도록 가장 먼저 받는다.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]')
    if (!link) return
    const kind = kinds.find(([, pattern]) => pattern.test(link.href))?.[0]
    const from = place(link)
    // 슬라이드 카드는 페이지를 떠나지 않고 팝업만 연다.
    if (link.closest('.strip-track')) window.va('event', {name:'팝업 열기', data:{from}})
    else if (kind) window.va('event', {name:kind, data:{from, page:location.pathname, ...(link.closest('.lightbox')?.dataset.item && {item:link.closest('.lightbox').dataset.item})}})
  }, true)
})()
