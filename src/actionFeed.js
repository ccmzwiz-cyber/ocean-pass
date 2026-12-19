import {supabase} from './lib/supabase'

const gallery = document.querySelector('#media-grid')
const status = document.querySelector('.action-page [role=status]')
const more = document.querySelector('#more')
const tabs = document.querySelectorAll('.action-filter button')
const PHOTO = ['사진','투어','강습']
let category = '전체', version = 0, staff = false

const label = row => row.category === '영상' ? '영상' : '사진'

// YouTube는 페이지 안 재생 창에서 연다(개인정보 강화 모드).
let player
function playYoutube(id, title) {
  if (!player) {
    player = document.createElement('dialog')
    player.className = 'yt-player'
    player.innerHTML = '<button type="button" class="yt-close" aria-label="영상 닫기">×</button><div class="yt-frame"></div>'
    player.querySelector('.yt-close').onclick = () => player.close()
    player.addEventListener('click', e => { if (e.target === player) player.close() })
    player.addEventListener('close', () => player.querySelector('.yt-frame').replaceChildren())
    document.body.append(player)
  }
  const frame = document.createElement('iframe')
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0'
  frame.title = title
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.allowFullscreen = true
  player.querySelector('.yt-frame').replaceChildren(frame)
  player.showModal()
}

async function remove(row, item, button) {
  if (!window.confirm('"' + row.title + '" 게시물을 삭제할까요? 되돌릴 수 없습니다.')) return
  button.disabled = true
  try {
    const {error} = await supabase.from('o51_action').delete().eq('id', row.id)
    if (error) throw error
    if (row.object_path) await supabase.storage.from('o51-action').remove([row.object_path])
    item.remove()
    if (!gallery.childElementCount) status.textContent = '첫 번째 현장 소식을 준비하고 있습니다.'
  } catch {
    button.disabled = false
    window.alert('삭제하지 못했습니다. 권한을 확인하고 다시 시도하세요.')
  }
}

function figure(row) {
  const item = document.createElement('figure')
  item._row = row
  const caption = document.createElement('figcaption')
  const tag = document.createElement('small')
  tag.textContent = label(row) + (row.youtube_id ? ' · YouTube' : '')
  caption.append(tag, row.title)
  const file = row.object_path && supabase.storage.from('o51-action').getPublicUrl(row.object_path).data.publicUrl
  if (file && row.category === '영상') {
    const video = document.createElement('video')
    video.controls = video.playsInline = true
    video.preload = 'none'
    video.setAttribute('aria-label', row.title)
    video.src = file
    item.append(video, caption)
  } else if (row.youtube_id) {
    const play = document.createElement('button')
    play.type = 'button'
    play.className = 'yt-thumb'
    play.setAttribute('aria-label', row.title + ' · 영상 재생')
    const img = new Image()
    img.loading = 'lazy'
    img.alt = ''
    img.src = 'https://i.ytimg.com/vi/' + row.youtube_id + '/hqdefault.jpg'
    play.append(img)
    play.onclick = () => playYoutube(row.youtube_id, row.title)
    item.append(play, caption)
  } else {
    const link = document.createElement('a')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.href = file
    const img = new Image()
    img.loading = 'lazy'
    img.alt = row.title
    img.src = file
    link.append(img)
    link.setAttribute('aria-label', row.title + ' · 사진 열기')
    item.append(link, caption)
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
  status.textContent = '현장 소식을 불러오고 있습니다.'
  const offset = gallery.childElementCount
  try {
    let request = supabase.from('o51_action').select('*').order('created_at', {ascending: false}).order('id').range(offset, offset + 12)
    if (category === '사진') request = request.in('category', PHOTO)
    else if (category === '영상') request = request.eq('category', '영상')
    const {data, error} = await request
    if (id !== version) return
    if (error) throw error
    gallery.append(...data.slice(0, 12).map(figure))
    more.hidden = data.length <= 12
    status.textContent = gallery.childElementCount ? '' : '첫 번째 현장 소식을 준비하고 있습니다.'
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
document.querySelector('#action-publisher').addEventListener('published', () => tabs[0].click())
more.onclick = load
load()
