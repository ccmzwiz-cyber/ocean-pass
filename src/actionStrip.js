import {collage, put} from './bento.js'
import {openLightbox} from './lightbox.js'
import {render, week, worthShowing} from './openSlots.js'

// 홈페이지의 IN ACTION. 사진은 위쪽 액자, 영상은 리뷰 아래 슬라이드로 나눈다. 인증 SDK 없이 공개 게시물만 읽는다.
const url = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()
const media = path => url+'/storage/v1/object/public/o51-action/'+path

async function posts(filter, limit) {
  const response = await fetch(url+'/rest/v1/o51_action?select=title,object_path,youtube_id&'+filter+'&order=created_at.desc&limit='+limit, {headers:{apikey:key}})
  if (!response.ok) throw new Error('Feed unavailable')
  return response.json()
}

// 화면 위쪽에 있는 구역이 뒤늦게 생기면 보던 위치가 밀린다. 아직 지나가지 않았을 때만 연다.
function reveal(section, show) {
  const next = section.nextElementSibling
  if (!next || next.getBoundingClientRect().top >= 0) return show()
  window.addEventListener('scroll', function wait() {
    if (next.getBoundingClientRect().top < 0) return
    window.removeEventListener('scroll', wait)
    show()
  }, {passive:true})
}

function whenNear(target, run) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    run()
  },{rootMargin:'900px'}).observe(target)
}

// 아직 올린 사진이 적으면 현장 사진으로 채운다.
const spare = ['reef-dive','glide','deep-pool','buddies','lesson','reef-sun','ascent'].map(name => '/real/'+name+'.webp')

async function loadPhotos(box) {
  const count = box.clientWidth < 640 ? 5 : 7
  const rows = url ? await posts('category=in.('+['사진','투어','강습'].map(encodeURIComponent).join()+')&youtube_id=is.null', count).catch(() => []) : []
  const list = rows.filter(row => /\.(webp|jpg|png)$/.test(row.object_path)).slice(0,count).map(row => ({src:media(row.object_path), title:row.title}))
  while (list.length < count) list.push({src:spare[list.length], title:''})
  const tiles = await Promise.all(list.map(item => new Promise(resolve => {
    const tile = document.createElement('button')
    const image = new Image()
    tile.type = 'button'
    tile.setAttribute('aria-label', (item.title || '디오션51 현장 사진')+' 크게 보기')
    tile.onclick = () => openLightbox(list, item.src)
    image.alt = ''
    image.onload = () => resolve({tile, ratio:image.naturalWidth/image.naturalHeight})
    image.onerror = () => resolve({tile, ratio:.75})
    image.src = item.src
    tile.append(image)
  })))
  let last
  function arrange() {
    const width = box.clientWidth
    if (!width || width === last) return
    last = width
    const {boxes} = collage(tiles.map(item => item.ratio), width, width < 640 ? 6 : 9, box.clientHeight)
    tiles.forEach(({tile,ratio},index) => put(tile, boxes[index], ratio))
  }
  box.replaceChildren(...tiles.map(({tile},index) => {
    tile.style.setProperty('--order', index)
    return tile
  }))
  arrange()
  new ResizeObserver(arrange).observe(box)
}
const photoBox = document.querySelector('.photo-box')
if (photoBox) whenNear(photoBox, () => loadPhotos(photoBox).catch(() => {}))

async function loadVideos(section) {
  const rows = await posts('category=eq.'+encodeURIComponent('영상'), 12)
  if (!rows.length) return
  const cards = rows.map(row => {
    const card = document.createElement('a')
    card.href = '/in-action.html#video'
    card.className = row.youtube_id ? 'video' : 'video file'
    const preview = document.createElement(row.youtube_id ? 'img' : 'video')
    if (row.youtube_id) {
      preview.loading = 'lazy'
      preview.alt = ''
      preview.draggable = false
      preview.src = 'https://i.ytimg.com/vi/'+row.youtube_id+'/hqdefault.jpg'
    } else {
      preview.muted = preview.playsInline = true
      preview.preload = 'metadata'
      preview.src = media(row.object_path)+'#t=0.1'
    }
    card.append(preview)
    if (row.title) {
      const title = document.createElement('span')
      title.textContent = row.title
      card.append(title)
    } else card.setAttribute('aria-label','디오션51 현장 영상 보기')
    return card
  })
  const track = section.querySelector('.strip-track')
  track.append(...cards)
  // 게시물이 적어도 양옆이 비지 않도록 같은 카드를 반복한다.
  while (track.childElementCount < 7) {
    for (const card of cards) {
      const copy = card.cloneNode(true)
      copy.tabIndex = -1
      copy.setAttribute('aria-hidden','true')
      track.append(copy)
    }
  }
  reveal(section, () => {
    section.hidden = false
    track.dispatchEvent(new Event('strip-ready'))
  })
}
const strip = document.querySelector('#action-strip')
// 숨은 구역은 관찰할 수 없으므로 바로 위의 리뷰가 가까워질 때 불러온다.
if (strip && url) whenNear(document.querySelector('#reviews'), () => loadVideos(strip).catch(() => {}))

async function loadSlots(target) {
  const response = await fetch(url + '/rest/v1/rpc/o51_lesson_slots', {headers:{apikey:key}})
  if (!response.ok) throw new Error('Schedule unavailable')
  const days = week(await response.json())
  if (!worthShowing(days)) return
  reveal(target, () => render(target, days))
}
const openSlots = document.querySelector('#open-slots')
if (openSlots && url) loadSlots(openSlots).catch(() => {})
