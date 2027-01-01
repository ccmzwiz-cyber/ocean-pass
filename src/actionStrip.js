import {openLightbox} from './lightbox.js'
import {shuffle} from './mix.js'
import {render, week, worthShowing} from './openSlots.js'
import {columns, renderTraining, trainingNow} from './trainingNow.js'

// 홈페이지의 IN ACTION. 사진은 위쪽, 영상은 리뷰 아래에 같은 슬라이드로 나눈다. 인증 SDK 없이 공개 게시물만 읽는다.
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

// 게시물이 적어도 양옆이 비지 않도록 같은 카드를 반복해 채운 뒤 슬라이드를 시작한다.
function fill(track, items, card) {
  track.append(...items.map(card))
  while (track.childElementCount < 7) {
    track.append(...items.map(item => {
      const copy = card(item)
      copy.tabIndex = -1
      copy.setAttribute('aria-hidden','true')
      return copy
    }))
  }
}

// 카드를 누르면 페이지를 떠나지 않고 바로 크게 연다.
function popup(event, list, src) {
  if (event.defaultPrevented) return
  event.preventDefault()
  openLightbox(list, src, '/in-action.html')
}

async function loadPhotos(track) {
  const rows = url ? await posts('category=in.('+['사진','투어','강습'].map(encodeURIComponent).join()+')&youtube_id=is.null', 1000).catch(() => []) : []
  const list = shuffle(rows.filter(row => /\.(webp|jpg|png)$/.test(row.object_path))).slice(0,12).map(row => ({src:media(row.object_path), title:row.title}))
  while (list.length < 5) list.push({src:spare[list.length], title:''})
  fill(track, list, item => {
    const card = document.createElement('a')
    const image = new Image()
    card.href = '/in-action.html#photo'
    card.setAttribute('aria-label', (item.title || '디오션51 현장 사진')+' 크게 보기')
    card.onclick = event => popup(event, list, item.src)
    image.alt = ''
    image.draggable = false
    image.src = item.src
    card.append(image)
    if (item.title) {
      const title = document.createElement('span')
      title.textContent = item.title
      card.append(title)
    }
    return card
  })
  track.dispatchEvent(new Event('strip-ready'))
}
const photos = document.querySelector('#action-photos .strip-track')
if (photos) whenNear(photos, () => loadPhotos(photos).catch(() => {}))

async function loadVideos(section) {
  const rows = await posts('category=eq.'+encodeURIComponent('영상'), 12)
  if (!rows.length) return
  const track = section.querySelector('.strip-track')
  const list = rows.map(row => ({src:row.youtube_id || media(row.object_path), youtube:row.youtube_id, video:true, title:row.title}))
  fill(track, rows, row => {
    const card = document.createElement('a')
    card.href = '/in-action.html#video'
    card.className = row.youtube_id ? 'video' : 'video file'
    card.onclick = event => popup(event, list, row.youtube_id || media(row.object_path))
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

// 지난 4주와 앞으로의 정기 트레이닝. 인원 수만 읽는다.
async function loadTraining(banner) {
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10)
  const response = await fetch(url + '/rest/v1/trainings?select=' + columns + '&training_date=gte.' + since + '&order=training_date&limit=60', {headers:{apikey:key}})
  if (!response.ok) throw new Error('Training unavailable')
  const info = trainingNow(await response.json())
  if (info) reveal(banner, () => renderTraining(banner, document.querySelector('.now-pill'), info))
}
const training = document.querySelector('#training-now')
if (training && url) loadTraining(training).catch(() => {})
