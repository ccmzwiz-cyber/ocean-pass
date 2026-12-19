import {supabase} from './lib/supabase'

const gallery = document.querySelector('#media-grid')
const status = document.querySelector('.action-page [role=status]')
const more = document.querySelector('#more')
const tabs = document.querySelectorAll('.action-filter button')
let category = '전체', version = 0

function figure(row) {
  const item = document.createElement('figure')
  const caption = document.createElement('figcaption')
  const label = document.createElement('small')
  label.textContent = row.category + (row.youtube_id ? ' · YouTube에서 보기' : '')
  caption.append(label,row.title)
  const file = row.object_path && supabase.storage.from('o51-action').getPublicUrl(row.object_path).data.publicUrl
  if (file && row.category === '영상') {
    const video = document.createElement('video')
    video.controls = video.playsInline = true
    video.preload = 'none'
    video.setAttribute('aria-label',row.title)
    video.src = file
    item.append(video,caption)
  } else {
    const link = document.createElement('a')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.href = file || 'https://www.youtube.com/watch?v='+row.youtube_id
    const img = new Image()
    img.loading = 'lazy'
    img.alt = row.title
    img.src = file || 'https://i.ytimg.com/vi/'+row.youtube_id+'/hqdefault.jpg'
    link.append(img)
    link.setAttribute("aria-label",row.title+(row.youtube_id?" · YouTube에서 보기":" · 사진 열기"))
    item.append(link,caption)
  }
  return item
}

async function load() {
  const id = ++version
  more.hidden = true
  status.textContent = '현장 소식을 불러오고 있습니다.'
  const offset = gallery.childElementCount
  try {
    let request = supabase.from('o51_action').select('*').order('created_at',{ascending:false}).order('id').range(offset,offset+12)
    if (category !== '전체') request = request.eq('category',category)
    const {data,error} = await request
    if (id !== version) return
    if (error) throw error
    gallery.append(...data.slice(0,12).map(figure))
    more.hidden = data.length <= 12
    status.textContent = gallery.childElementCount ? '' : '첫 번째 현장 소식을 준비하고 있습니다.'
  } catch {
    if (id === version) status.textContent = '소식을 불러오지 못했습니다. 다시 선택해 주세요.'
  }
}
tabs.forEach(button=>button.onclick=()=>{
  tabs.forEach(el=>el.setAttribute('aria-pressed',String(el===button)))
  category = button.textContent
  gallery.replaceChildren()
  load()
})
document.querySelector('#action-publisher').addEventListener('published', () => tabs[0].click())
more.onclick = load
load()
