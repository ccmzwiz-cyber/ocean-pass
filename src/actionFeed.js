import {supabase} from './lib/supabase'
import {collage, put} from './bento'
import {openLightbox} from './lightbox'
import {mix, shuffle} from './mix'

const gallery = document.querySelector('#media-grid')
const status = document.querySelector('[data-feed-status]')
const more = document.querySelector('#more')
const tabs = document.querySelectorAll('.action-filter button')
const PHOTO = ['사진','투어','강습']
const review = gallery.dataset.feed === 'review'
const empty = review ? '' : '첫 번째 현장 소식을 준비하고 있습니다.'
const isVideo = path => /\.(mp4|webm)$/.test(path)
let category = '전체', version = 0, staff = false, waiting = null

const label = row => row.youtube_id || isVideo(row.object_path) ? '영상' : '사진'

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

// 사진 비율과 화면 폭으로 구도를 정해 각 사진의 자리를 놓는다.
function arrange() {
  const items = [...gallery.children]
  const width = gallery.clientWidth
  if (!width) return
  const gap = width < 640 ? 7 : 10
  const {boxes,height} = collage(items.map(item => item._ratio), width, gap)
  gallery.style.height = height + 'px'
  items.forEach((item,index) => {
    put(item, boxes[index], item._ratio)
    item.classList.toggle('big', boxes[index].w > width*(width < 640 ? .6 : .28))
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

const viewable = () => [...gallery.children].map(item => ({
  src:item._file, youtube:item._row.youtube_id, video:label(item._row) === '영상', title:item._row.title
}))

function figure(row) {
  const item = document.createElement('figure')
  const name = row.title || (label(row) === '영상' ? '디오션51 현장 영상' : '디오션51 현장 사진')
  const file = item._file = row.youtube_id || supabase.storage.from('o51-action').getPublicUrl(row.object_path).data.publicUrl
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
    open.onclick = () => openLightbox(viewable(), file)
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
  try {
    // 목록을 한 번에 읽어 섞은 뒤 12개씩 보여준다. 사진은 올린 시간과 상관없이 늘 무작위다.
    if (!waiting) {
      let request = supabase.from('o51_action').select('*').order('created_at', {ascending: false}).order('id').limit(1000)
      request = review ? request.eq('category', '후기') : request.neq('category', '후기')
      if (category === '사진') request = request.in('category', PHOTO)
      else if (category === '영상') request = request.eq('category', '영상')
      const {data, error} = await request
      if (id !== version) return
      if (error) throw error
      const videos = data.filter(row => label(row) === '영상'), photos = data.filter(row => label(row) === '사진')
      waiting = review ? data : category === '사진' ? shuffle(data) : category === '영상' ? data : mix(photos, videos)
    }
    const added = waiting.splice(0, 12).map(figure)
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
    more.hidden = !waiting.length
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
  waiting = null
  load()
})
document.querySelector('#action-publisher').addEventListener('published', () => {
  if (tabs.length) return tabs[0].click()
  gallery.replaceChildren()
  waiting = null
  load()
})
more.onclick = load
// 주소에 #photo·#video가 있으면 해당 탭으로 연다.
const asked = {'#photo':'사진','#video':'영상'}[location.hash]
const wanted = asked && [...tabs].find(button => button.textContent === asked)
if (wanted) wanted.click()
else load()
