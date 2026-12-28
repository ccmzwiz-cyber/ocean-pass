import {supabase} from './lib/supabase'
import {cell, plan} from './bento'
import {openLightbox} from './lightbox'

const gallery = document.querySelector('#media-grid')
const status = document.querySelector('[data-feed-status]')
const more = document.querySelector('#more')
const tabs = document.querySelectorAll('.action-filter button')
const PHOTO = ['사진','투어','강습']
const review = gallery.dataset.feed === 'review'
const empty = review ? '' : '첫 번째 현장 소식을 준비하고 있습니다.'
const isVideo = path => /\.(mp4|webm)$/.test(path)
let category = '전체', version = 0, staff = false

const label = row => row.youtube_id || isVideo(row.object_path) ? '영상' : '사진'

// YouTube는 페이지 안 재생 창에서 연다(개인정보 강화 모드).
let player
function playYoutube(id, title) {
  if (!player) {
    player = document.createElement('dialog')
    player.className = 'yt-player'
    player.innerHTML = '<button type="button" class="yt-close" aria-label="영상 닫기">×</button><div class="yt-frame"></div><button type="button" class="yt-sound" hidden>소리 켜기</button>'
    player.querySelector('.yt-close').onclick = () => player.close()
    player.addEventListener('click', e => { if (e.target === player) player.close() })
    player.addEventListener('close', () => player.querySelector('.yt-frame').replaceChildren())
    document.body.append(player)
  }
  // 휴대전화는 소리가 켜진 자동 재생을 막으므로 음소거로 시작하고 소리 버튼을 보인다.
  const muted = matchMedia('(hover: none), (pointer: coarse)').matches
  const frame = document.createElement('iframe')
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=' +
    encodeURIComponent(location.origin) + (muted ? '&mute=1' : '')
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.title = title
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.allowFullscreen = true
  // 닫힌 창에 넣으면 플레이어가 숨은 상태로 열려 자동 재생되지 않는다. 창을 먼저 연다.
  player.showModal()
  player.querySelector('.yt-frame').replaceChildren(frame)
  const sound = player.querySelector('.yt-sound')
  sound.hidden = !muted
  sound.onclick = () => {
    for (const func of ['unMute','playVideo']) {
      frame.contentWindow.postMessage(JSON.stringify({event:'command',func,args:[]}), 'https://www.youtube-nocookie.com')
    }
    sound.hidden = true
  }
}

async function remove(row, item, button) {
  if (!window.confirm((row.title ? '"' + row.title + '" ' : '이 ') + '게시물을 삭제할까요? 되돌릴 수 없습니다.')) return
  button.disabled = true
  try {
    const {error} = await supabase.from('o51_action').delete().eq('id', row.id)
    if (error) throw error
    if (row.object_path) await supabase.storage.from('o51-action').remove([row.object_path])
    item.remove()
    arrange()
    if (!gallery.childElementCount) status.textContent = empty
  } catch {
    button.disabled = false
    window.alert('삭제하지 못했습니다. 권한을 확인하고 다시 시도하세요.')
  }
}

// 화면 폭에 맞는 열 수와 칸 높이를 정하고 사진 비율대로 다시 배치한다.
function arrange() {
  const items = [...gallery.children]
  const width = gallery.clientWidth
  if (!items.length || !width) return
  const cols = width < 640 ? 2 : width < 900 ? 3 : 4
  const gap = parseFloat(getComputedStyle(gallery).columnGap) || 0
  gallery.style.setProperty('--cols', cols)
  gallery.style.setProperty('--row', (width - gap*(cols-1)) / cols / cell + 'px')
  plan(items.map(item => item._ratio), cols).forEach(([w,h], index) => {
    const item = items[index]
    item.style.gridColumn = 'span ' + w
    item.style.gridRow = 'span ' + h
    item.classList.toggle('big', w*h >= 4)
    // 위아래가 잘리는 사진은 얼굴이 있는 위쪽을 남긴다.
    item.style.setProperty('--focus', item._ratio < w*cell/h ? '50% 22%' : '50% 50%')
  })
}
let queued
function arrangeSoon() {
  cancelAnimationFrame(queued)
  queued = requestAnimationFrame(arrange)
}
if (window.ResizeObserver) new ResizeObserver(arrangeSoon).observe(gallery)

function measure(item, media, event, size) {
  item._ready = new Promise(resolve => {
    media.addEventListener(event, () => {
      const [width,height] = size()
      if (width && height) item._ratio = width/height
      if (item.classList.contains('in')) arrangeSoon()
      resolve()
    }, {once:true})
    media.addEventListener('error', resolve, {once:true})
  })
}

const viewable = () => [...gallery.children].filter(item => !item._row.youtube_id).map(item => ({
  src:item._file, video:isVideo(item._row.object_path), title:item._row.title
}))

function figure(row) {
  const item = document.createElement('figure')
  const name = row.title || (label(row) === '영상' ? '디오션51 현장 영상' : '디오션51 현장 사진')
  const file = item._file = row.object_path && supabase.storage.from('o51-action').getPublicUrl(row.object_path).data.publicUrl
  item._row = row
  item._ratio = 4/3
  const open = document.createElement('button')
  open.type = 'button'
  open.className = 'tile-open'
  if (row.youtube_id) {
    const img = new Image()
    img.alt = ''
    img.src = 'https://i.ytimg.com/vi/' + row.youtube_id + '/hqdefault.jpg'
    item._ratio = 16/9
    item.classList.add('youtube','video')
    open.setAttribute('aria-label', name + ' · 영상 재생')
    open.append(img)
    open.onclick = () => playYoutube(row.youtube_id, name)
  } else {
    const video = isVideo(row.object_path)
    const media = document.createElement(video ? 'video' : 'img')
    if (video) {
      media.muted = media.playsInline = true
      media.preload = 'metadata'
      media.src = file + '#t=0.1'
      item.classList.add('video')
      measure(item, media, 'loadedmetadata', () => [media.videoWidth,media.videoHeight])
    } else {
      media.alt = name
      measure(item, media, 'load', () => [media.naturalWidth,media.naturalHeight])
      media.src = file
    }
    open.setAttribute('aria-label', name + (video ? ' · 영상 크게 보기' : ' · 사진 크게 보기'))
    open.append(media)
    open.onclick = () => openLightbox(viewable(), file)
  }
  item.append(open)
  if (row.title) {
    const caption = document.createElement('figcaption')
    caption.textContent = row.title
    item.append(caption)
  }
  if (staff) addDelete(item)
  return item
}

function addDelete(item) {
  if (item.querySelector('.action-delete')) return
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'action-delete'
  button.textContent = '삭제'
  button.onclick = () => remove(item._row, item, button)
  item.append(button)
}

async function load() {
  const id = ++version
  more.hidden = true
  status.textContent = review ? '' : '현장 소식을 불러오고 있습니다.'
  const offset = gallery.childElementCount
  try {
    let request = supabase.from('o51_action').select('*').order('created_at', {ascending: false}).order('id').range(offset, offset + 12)
    request = review ? request.eq('category', '후기') : request.neq('category', '후기')
    if (category === '사진') request = request.in('category', PHOTO)
    else if (category === '영상') request = request.eq('category', '영상')
    const {data, error} = await request
    if (id !== version) return
    if (error) throw error
    const added = data.slice(0, 12).map(figure)
    gallery.append(...added)
    arrange()
    // 실제 비율을 읽은 뒤 한 번에 보여줘 배치가 튀지 않게 한다. 느린 사진은 도착하는 대로 다시 맞춘다.
    Promise.race([Promise.all(added.map(item => item._ready)), new Promise(resolve => setTimeout(resolve,1500))]).then(() => {
      arrange()
      added.forEach((item,index) => {
        item.style.setProperty('--order', index)
        item.classList.add('in')
      })
    })
    more.hidden = data.length <= 12
    status.textContent = gallery.childElementCount ? '' : empty
    gallery.dispatchEvent(new Event('loaded'))
  } catch {
    if (id === version) status.textContent = '소식을 불러오지 못했습니다. 다시 선택해 주세요.'
  }
}

// 관리자·위임 매니저에게만 삭제 버튼을 보인다(실제 권한은 DB 정책이 검사).
supabase?.auth.onAuthStateChange((_event, session) => {
  setTimeout(async () => {
    let allowed = false
    if (session?.user) {
      try { allowed = (await supabase.rpc('is_ocean51_admin')).data === true } catch { allowed = false }
    }
    staff = allowed
    gallery.querySelectorAll('figure').forEach(item => {
      if (staff) addDelete(item)
      else item.querySelector('.action-delete')?.remove()
    })
  }, 0)
})

tabs.forEach(button => button.onclick = () => {
  tabs.forEach(el => el.setAttribute('aria-pressed', String(el === button)))
  category = button.textContent
  gallery.replaceChildren()
  load()
})
document.querySelector('#action-publisher').addEventListener('published', () => {
  if (tabs.length) return tabs[0].click()
  gallery.replaceChildren()
  load()
})
more.onclick = load
load()
