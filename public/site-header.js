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
