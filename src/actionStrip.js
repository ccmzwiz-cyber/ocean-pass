import {render, week, worthShowing} from './openSlots.js'

// 홈페이지의 IN ACTION 슬라이드. 인증 SDK 없이 공개 게시물만 읽는다.
const section = document.querySelector('#action-strip')
const url = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

async function load() {
  const query = '/rest/v1/o51_action?select=title,object_path,youtube_id&category=neq.' + encodeURIComponent('후기') + '&order=created_at.desc&limit=12'
  const response = await fetch(url + query, {headers:{apikey:key}})
  if (!response.ok) throw new Error('Feed unavailable')
  const rows = (await response.json()).filter(row => row.youtube_id || /\.(webp|jpg|png)$/.test(row.object_path))
  if (!rows.length) return
  const cards = rows.map(row => {
    const card = document.createElement('a')
    card.href = '/in-action.html'
    const image = new Image()
    image.loading = 'lazy'
    image.alt = ''
    image.draggable = false
    image.src = row.youtube_id ? 'https://i.ytimg.com/vi/'+row.youtube_id+'/hqdefault.jpg'
      : url+'/storage/v1/object/public/o51-action/'+row.object_path
    card.append(image)
    if (row.youtube_id) card.className = 'video'
    if (row.title) {
      const title = document.createElement('span')
      title.textContent = row.title
      card.append(title)
    } else card.setAttribute('aria-label','디오션51 현장 소식 보기')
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
  section.hidden = false
  track.dispatchEvent(new Event('strip-ready'))
}

function start(entries, observer) {
  if (!entries.some(entry => entry.isIntersecting)) return
  observer.disconnect()
  load().catch(() => {})
}
if (section && url) {
  // 숨은 구역은 관찰할 수 없으므로 바로 위의 리뷰가 가까워질 때 불러온다.
  new IntersectionObserver(start,{rootMargin:'600px'}).observe(document.querySelector('#reviews'))
}

async function loadSlots(target) {
  const response = await fetch(url + '/rest/v1/rpc/o51_lesson_slots', {headers:{apikey:key}})
  if (!response.ok) throw new Error('Schedule unavailable')
  const days = week(await response.json())
  if (!worthShowing(days)) return
  render(target, days)
  window.ScrollTrigger?.refresh()
}
const openSlots = document.querySelector('#open-slots')
if (openSlots && url) loadSlots(openSlots).catch(() => {})
