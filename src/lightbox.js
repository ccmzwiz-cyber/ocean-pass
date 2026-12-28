// 사진·영상·YouTube 크게 보기. 화살표 키, 버튼, 좌우로 밀기로 넘기고 아래로 밀거나 뒤로 가기로 닫는다.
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

const touch = () => matchMedia('(hover: none), (pointer: coarse)').matches

// YouTube는 페이지를 떠나지 않고 연다(개인정보 강화 모드). 휴대전화는 소리가 켜진 자동 재생을 막아 음소거로 시작한다.
function youtube(id, title) {
  const frame = document.createElement('iframe')
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.title = title || '디오션51 현장 영상'
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.allowFullscreen = true
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=' +
    encodeURIComponent(location.origin) + (touch() ? '&mute=1' : '')
  return frame
}
function soundButton(frame) {
  const sound = button('light-sound', '소리 켜기', '소리 켜기', () => {
    for (const func of ['unMute','playVideo']) {
      frame.contentWindow.postMessage(JSON.stringify({event:'command',func,args:[]}), 'https://www.youtube-nocookie.com')
    }
    sound.remove()
  })
  return sound
}

function show(next) {
  index = (next + items.length) % items.length
  const {src, video, youtube:id, title} = items[index]
  const media = id ? youtube(id, title) : document.createElement(video ? 'video' : 'img')
  if (id) media.className = 'light-tube'
  else if (video) media.controls = media.playsInline = media.autoplay = true
  else media.alt = title || '디오션51 현장 사진'
  if (!id) media.src = src
  const film = Boolean(id || video)
  dialog.classList.toggle('film', film)
  // 어떤 사진·영상에서 예약으로 넘어갔는지 세기 위한 이름
  dialog.dataset.item = (title || String(src).split('/').pop()).slice(0,80)
  if (film) dialog.classList.remove('full')
  dialog.querySelector('.light-close').setAttribute('aria-label', film ? '영상 닫기' : '사진 닫기')
  dialog.querySelector('figure').replaceChildren(media)
  if (title) {
    const caption = document.createElement('figcaption')
    caption.textContent = title
    media.after(caption)
  }
  if (id && touch()) dialog.querySelector('figure').append(soundButton(media))
  for (const arrow of dialog.querySelectorAll('.light-prev,.light-next')) arrow.hidden = items.length < 2
}

// 화살표는 처음에 보였다가, 사진을 넘기고 2초가 지나면 서서히 사라진다. 마우스를 움직이면 다시 보인다.
function hideArrows() {
  clearTimeout(fading)
  dialog.classList.remove('quiet')
  // 영상은 화살표가 화면 아래에 있어 가리지 않으므로 계속 보인다.
  if (dialog.classList.contains('film')) return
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

// 창을 닫고 옮겨 가며, 뒤로 가기를 누르면 닫힌 원래 화면으로 돌아온다.
function jump(name, label, href) {
  const link = document.createElement('a')
  link.className = name
  link.textContent = label
  link.href = href
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    dialog.close()
    document.documentElement.style.overflow = ''
    if (history.state?.lightbox) location.replace(link.href)
    else location.assign(link.href)
  }
  return link
}

// more를 주면 창 안에 '더 많은 사진과 영상' 링크를 보인다.
export function openLightbox(list, src, more) {
  if (!dialog) {
    dialog = document.createElement('dialog')
    dialog.className = 'lightbox'
    dialog.setAttribute('aria-label', '사진 크게 보기')
    dialog.tabIndex = -1
    dialog.append(document.createElement('figure'),
      button('light-prev','이전 사진','‹',() => slide(-1)),
      button('light-next','다음 사진','›',() => slide(1)),
      button('light-close','사진 닫기','✕',leave))
    // 채운 버튼은 예약 하나만 둔다. 닫기는 오른쪽 위 ✕, 더 보기는 글자 링크로 무게를 나눈다.
    dialog.append(jump('light-book', '강습 일정 보기', 'https://pass.ocean-51.com/courses'),
      jump('light-more', '사진·영상 더 보기', ''))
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
      dialog.classList.remove('closing','full','quiet','film')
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
  const link = dialog.querySelector('.light-more')
  link.hidden = !more
  if (more) link.href = more
  dialog.classList.toggle('has-more', Boolean(more))
  if (!history.state?.lightbox) history.pushState({...history.state,lightbox:true}, '')
  dialog.showModal()
  dialog.focus()
  document.documentElement.style.overflow = 'hidden'
  show(Math.max(0, items.findIndex(item => item.src === src)))
}
