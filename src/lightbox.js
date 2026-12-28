// 사진첩 크게 보기. 화살표 키, 버튼, 좌우로 밀기로 넘기고 아래로 밀거나 뒤로 가기로 닫는다.
let dialog, items = [], index = 0, fading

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
  dialog.querySelector('figure').replaceChildren(media)
  if (title) {
    const caption = document.createElement('figcaption')
    caption.textContent = title
    media.after(caption)
  }
  for (const arrow of dialog.querySelectorAll('.light-prev,.light-next')) arrow.hidden = items.length < 2
}

// 화살표는 처음에 보였다가, 사진을 넘기고 2초가 지나면 서서히 사라진다. 마우스를 움직이면 다시 보인다.
function hideArrows() {
  clearTimeout(fading)
  fading = setTimeout(() => dialog.classList.add('quiet'), 2000)
}
function slide(step) {
  show(index + step)
  hideArrows()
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
    dialog.append(document.createElement('figure'),
      button('light-prev','이전 사진','‹',() => slide(-1)),
      button('light-next','다음 사진','›',() => slide(1)),
      button('light-close','사진 닫기','✕ 사진 닫기',leave))
    const figure = dialog.querySelector('figure')
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target === figure) leave()
      // 사진을 누르면 화면에 꽉 차고, 한 번 더 누르면 돌아온다.
      else if (event.target.tagName === 'IMG') dialog.classList.toggle('full')
    })
    dialog.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return
      dialog.classList.remove('quiet')
      hideArrows()
    })
    dialog.addEventListener('cancel', event => { event.preventDefault(); leave() })
    window.addEventListener('popstate', finish)
    dialog.addEventListener('close', () => {
      dialog.classList.remove('closing','full','quiet')
      clearTimeout(fading)
      figure.replaceChildren()
      figure.removeAttribute('style')
      document.documentElement.style.overflow = ''
    })
    dialog.addEventListener('keydown', event => {
      if (items.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return
      event.preventDefault()
      slide(event.key === 'ArrowLeft' ? -1 : 1)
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
      if (items.length > 1 && Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) slide(x > 0 ? -1 : 1)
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
