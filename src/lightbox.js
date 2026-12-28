// 사진첩 크게 보기. 화살표 키, 버튼, 좌우로 밀기로 넘긴다.
let dialog, items = [], index = 0, startX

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

export function openLightbox(list, src) {
  if (!dialog) {
    dialog = document.createElement('dialog')
    dialog.className = 'lightbox'
    dialog.setAttribute('aria-label', '사진 크게 보기')
    dialog.tabIndex = -1
    dialog.append(document.createElement('figure'),
      button('light-prev','이전 사진','‹',() => show(index-1)),
      button('light-next','다음 사진','›',() => show(index+1)),
      button('light-close','닫기','×',() => dialog.close()))
    dialog.addEventListener('click', event => { if (event.target === dialog || event.target.tagName === 'FIGURE') dialog.close() })
    dialog.addEventListener('close', () => {
      dialog.querySelector('figure').replaceChildren()
      document.documentElement.style.overflow = ''
    })
    dialog.addEventListener('keydown', event => {
      if (items.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return
      event.preventDefault()
      show(index + (event.key === 'ArrowLeft' ? -1 : 1))
    })
    dialog.addEventListener('touchstart', event => { startX = event.touches.length === 1 ? event.touches[0].clientX : undefined }, {passive:true})
    dialog.addEventListener('touchend', event => {
      if (startX === undefined || items.length < 2) return
      const moved = event.changedTouches[0].clientX - startX
      if (Math.abs(moved) > 50) show(index + (moved > 0 ? -1 : 1))
    })
    document.body.append(dialog)
  }
  items = list
  dialog.showModal()
  dialog.focus()
  document.documentElement.style.overflow = 'hidden'
  show(Math.max(0, items.findIndex(item => item.src === src)))
}
