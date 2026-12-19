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

  function showMenu(open) {
    if (open) loadAccount().catch(() => {})
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기')
    sections.classList.toggle('open', open)
    if (!open) groups.forEach(group => { group.open = false })
  }

  menu.addEventListener('click', () => showMenu(!sections.classList.contains('open')))
  document.addEventListener('click', event => {
    if (menu.contains(event.target)) return
    const summary = event.target.closest('#sections summary')
    if (summary) {
      groups.filter(group => !group.contains(summary)).forEach(group => { group.open = false })
    } else if (!sections.contains(event.target) || event.target.closest('a')) {
      showMenu(false)
    }
  })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !sections.classList.contains('open')) return
    const group = groups.find(entry => entry.open && entry.contains(document.activeElement))
    if (group) {
      group.open = false
      group.querySelector('summary').focus()
    } else {
      showMenu(false)
      menu.focus()
    }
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
