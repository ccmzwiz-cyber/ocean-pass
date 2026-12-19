(() => {
  const header = document.querySelector('.site-header')
  const menu = header.querySelector('.menu')
  const sections = header.querySelector('#sections')
  const groups = [...sections.querySelectorAll('details')]

  function showMenu(open) {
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

  const login = document.querySelector('#login-choice')
  const loginLink = sections.querySelector('[data-site-login]')
  if (login?.showModal) {
    loginLink.setAttribute('aria-controls', login.id)
    loginLink.setAttribute('aria-haspopup', 'dialog')
    loginLink.addEventListener('click', event => {
      event.preventDefault()
      login.showModal()
    })
    login.addEventListener('click', event => { if (event.target === login) login.close() })
    login.addEventListener('close', () => menu.focus())
  }
})()
