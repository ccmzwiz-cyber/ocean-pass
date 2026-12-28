// 사진첩 크게 보기. 화살표 키, 버튼, 좌우로 밀기로 넘기고 아래로 밀거나 뒤로 가기로 닫는다.
let dialog, items = [], index = 0

function button(name, label, sign, run) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = name
  el.setAttribute('aria-label', label)
  el.textContent = sign
  el.onclick = run
  return el
}

function show(next) {
  index = (next + items.length) % items.length
  const {src, video, title} = items[index]
  const media = document.createElement(video ? 'video' : 'img')
  if (video) media.controls = media.playsInline = media.autoplay = true
  else media.alt = title || '디오션51 현장 사진'
  media.src = src
  const caption = document.createElement('figcaption')
  caption.textContent = [title, items.length > 1 && (index+1) + ' / ' + items.length].filter(Boolean).join(' · ')
  dialog.querySelector('figure').replaceChildren(media, caption)
  for (const arrow of dialog.querySelectorAll('.light-prev,.light-next')) arrow.hidden = items.length < 2
}

// 닫을 때 사진이 작아지며 사라진다. 뒤로 가기로도 사진만 닫히도록 기록을 하나 쌓아 둔다.
function finish() {
  if (!dialog.open || dialog.classList.contains('closing')) return
  dialog.classList.add('closing')
  setTimeout(() => dialog.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280)
}
function leave() {
  if (history.state?.lightbox) history.back()
  setTimeout(finish, 60)
}

export function openLightbox(list, src) {
  if (!dialog) {
    dialog = document.createElement('dialog')
    dialog.className = 'lightbox'
    dialog.setAttribute('aria-label', '사진 크게 보기')
    dialog.tabIndex = -1
    const hint = document.createElement('small')
    hint.textContent = '사진을 아래로 밀어도 닫힙니다'
    dialog.append(document.createElement('figure'),
      button('light-prev','이전 사진','‹',() => show(index-1)),
      button('light-next','다음 사진','›',() => show(index+1)),
      button('light-close','사진 닫기','✕ 사진 닫기',leave), hint)
    const figure = dialog.querySelector('figure')
    dialog.addEventListener('click', event => { if (event.target === dialog || event.target === figure) leave() })
    dialog.addEventListener('cancel', event => { event.preventDefault(); leave() })
    window.addEventListener('popstate', finish)
    dialog.addEventListener('close', () => {
      dialog.classList.remove('closing')
      figure.replaceChildren()
      figure.removeAttribute('style')
      document.documentElement.style.overflow = ''
    })
    dialog.addEventListener('keydown', event => {
      if (items.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return
      event.preventDefault()
      show(index + (event.key === 'ArrowLeft' ? -1 : 1))
    })
    let start
    dialog.addEventListener('touchstart', event => {
      const {clientX,clientY} = event.touches[0]
      start = event.touches.length === 1 && event.target.tagName !== 'VIDEO' ? {x:clientX, y:clientY} : null
    }, {passive:true})
    dialog.addEventListener('touchmove', event => {
      if (!start || event.touches.length > 1) { start = null; return }
      const down = event.touches[0].clientY - start.y
      if (down > 10 && down > Math.abs(event.touches[0].clientX - start.x)) {
        figure.style.transform = `translateY(${down}px) scale(${Math.max(.7,1-down/900)})`
        figure.style.opacity = Math.max(.35,1-down/500)
      }
    }, {passive:true})
    dialog.addEventListener('touchend', event => {
      if (!start) return
      const x = event.changedTouches[0].clientX - start.x, y = event.changedTouches[0].clientY - start.y
      start = null
      if (y > 90 && y > Math.abs(x)) return leave()
      figure.removeAttribute('style')
      if (items.length > 1 && Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) show(index + (x > 0 ? -1 : 1))
    })
    document.body.append(dialog)
  }
  items = list
  if (!history.state?.lightbox) history.pushState({...history.state,lightbox:true}, '')
  dialog.showModal()
  dialog.focus()
  document.documentElement.style.overflow = 'hidden'
  show(Math.max(0, items.findIndex(item => item.src === src)))
}
