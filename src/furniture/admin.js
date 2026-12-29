// 가구 관리자 모드(매니저 이상). 화면에서 숨기는 것과 별개로 DB 정책이 권한을 다시 확인한다.
import {supabase} from '../lib/supabase'
import {compress} from '../lib/compress'
import {bucket, categories, el, icon, photoUrl, toast} from './data'

const table = 'o51_furniture'
let page, state = {on:false, edit}, rows = [], bar, watching

export async function start(target, login) {
  page = target
  const {data:{session}} = await supabase.auth.getSession()
  if (!session) {
    if (!login) return
    const {openLogin} = await import('../sitePanels.jsx')
    const dialog = openLogin()
    if (!watching) watching = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_IN' && next) setTimeout(() => { dialog.close(); start(page, true) }, 0)
    })
    return
  }
  const {data, error} = await supabase.rpc('is_ocean51_admin')
  if (error || data !== true) { if (login) toast(error ? '권한을 확인하지 못했습니다. 다시 시도해 주세요.' : '매니저 이상만 관리자 모드를 쓸 수 있습니다.'); return }
  page.ready(state)
  if (!bar) {
    bar = el('div', {class:'adminbar'})
    document.body.append(bar)
  }
  let on = login
  try { on = login || sessionStorage.getItem('o51-furniture-admin') === '1' } catch { /* 저장이 막힌 브라우저 */ }
  await turn(on)
}
async function turn(on) {
  state.on = on
  try { sessionStorage.setItem('o51-furniture-admin', on ? '1' : '0') } catch { /* 저장이 막힌 브라우저 */ }
  document.body.classList.toggle('admin', on)
  bar.replaceChildren(...(on ? [el('button', {type:'button', class:'btn', onclick:() => edit(null)}, icon('plus'), '제품 추가')] : []),
    el('button', {type:'button', class:'btn line', onclick:() => turn(!on)}, on ? '바이어 화면으로 보기' : '관리자 모드'))
  await reload()
}
async function reload() {
  const {data, error} = await supabase.from(table).select('*').order('sort').order('code')
  if (error) return toast('목록을 새로 불러오지 못했습니다.')
  rows = data
  page.refresh(rows)
}

function toBlob(src) {
  const bytes = Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0))
  return new Blob([bytes], {type:'image/webp'})
}
// 테두리가 흰색이면 제품만 찍은 사진으로 보고 색판 위에 겹쳐 놓는다.
async function inspect(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  const w = 80, h = Math.max(1, Math.round(80*image.naturalHeight/image.naturalWidth)), canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  const context = canvas.getContext('2d', {willReadFrequently:true})
  context.drawImage(image, 0, 0, w, h)
  const d = context.getImageData(0, 0, w, h).data
  let edge = 0, white = 0, sum = 0, count = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y*w+x)*4, low = Math.min(d[i], d[i+1], d[i+2])
    if (!x || !y || x === w-1 || y === h-1) { edge++; if (low > 243) white++ }
    if (low < 240) { sum += (d[i]+d[i+1]+d[i+2])/3; count++ }
  }
  const cut = white/edge > .9
  // 흰 배경을 겹쳐 지우므로 밝은 색판에만 놓는다.
  return {r:+(image.naturalWidth/image.naturalHeight).toFixed(2), c:cut, l:!cut && count > 0 && sum/count > 140, ...(cut ? {w:true} : {})}
}
async function upload(shot, saved) {
  const large = await compress(shot.file, {edge:1600, max:900000}), small = await compress(shot.file, {edge:640, max:180000})
  const id = crypto.randomUUID(), store = supabase.storage.from(bucket)
  for (const [name, src] of [[id+'.webp', large], [id+'-s.webp', small]]) {
    const {error} = await store.upload(name, toBlob(src), {contentType:'image/webp', cacheControl:'31536000'})
    if (error) throw error
    saved.push(name)
  }
  return {p:'u/'+id, ...await inspect(large)}
}
const files = photo => /^u\//.test(photo.p) ? [photo.p.slice(2)+'.webp', photo.p.slice(2)+'-s.webp'] : []
function nextCode(k) {
  const used = rows.filter(x => x.code[0] === k).map(x => Number(x.code.slice(2)))
  return k+'-'+String(Math.max(0, ...used)+1).padStart(4, '0')
}

function edit(item) {
  const fresh = !item, before = item ? item.photos : []
  let shots = before.map(photo => ({photo, src:photoUrl(photo, true)})), busy = false, dirty = false, sure = false
  const field = (label, node, cls = '') => el('label', {class:cls}, label, node)
  const input = (value, props = {}) => el('input', {value:value ?? '', ...props})
  const kind = el('select', {}, categories.map(([k, n]) => el('option', {value:k}, `${n} (${k})`)))
  const code = input(item?.code, {readonly:!fresh, maxlength:'6'})
  kind.value = item ? item.code[0] : page.category() || 'B'
  kind.disabled = !fresh
  const recode = () => { if (fresh) code.value = nextCode(kind.value) }
  recode(); kind.addEventListener('change', recode)
  const name = input(item?.name, {maxlength:'60', required:true}), price = input(item?.price, {inputmode:'numeric', placeholder:'비우면 견적 문의'})
  const size = input(item?.size, {maxlength:'200', placeholder:'W1700 × D2100 × H1540 mm'}), material = input(item?.material, {maxlength:'100'})
  const sort = input(item?.sort ?? 100, {inputmode:'numeric'}), about = el('textarea', {rows:'2', maxlength:'600'})
  about.value = item?.about || ''
  const check = (label, on) => { const box = el('input', {type:'checkbox'}); box.checked = on; return {box, node:el('label', {class:'check'}, box, label)} }
  const visible = check('바이어에게 공개', item?.visible ?? true), hero = check('첫 화면에 크게 보이기', item?.hero ?? false)
  const status = el('p', {class:'status', role:'status'}), grid = el('div', {class:'photos'})
  const picker = el('input', {type:'file', accept:'image/*', multiple:true, hidden:true, onchange:() => { take(picker.files); picker.value = '' }})

  function take(list) {
    if (busy) return
    const images = [...list].filter(f => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)), room = 60-shots.length
    if (images.length > room) status.textContent = '사진은 제품마다 60장까지 넣을 수 있습니다.'
    shots.push(...images.slice(0, Math.max(0, room)).map(file => ({file, src:URL.createObjectURL(file)})))
    dirty = true; draw()
  }
  let dragged = null
  const move = (from, to) => { if (busy || to < 0 || to >= shots.length || from === to) return; shots.splice(to, 0, ...shots.splice(from, 1)); dirty = true; draw() }
  function draw() {
    grid.replaceChildren(...shots.map((s, i) => {
      const n = `사진 ${i+1}`
      const cell = el('div', {class:'cell'+(i ? '' : ' main'), draggable:'true'}, el('img', {src:s.src, alt:n, draggable:'false'}), !i && el('em', {}, '대표'),
        el('div', {}, i > 0 && el('button', {type:'button', 'aria-label':n+' 대표로', title:'대표로', onclick:() => move(i, 0)}, icon('star')),
          i > 0 && el('button', {type:'button', 'aria-label':n+' 앞으로', title:'앞으로', onclick:() => move(i, i-1)}, icon('left')),
          i < shots.length-1 && el('button', {type:'button', 'aria-label':n+' 뒤로', title:'뒤로', onclick:() => move(i, i+1)}, icon('right')),
          el('button', {type:'button', 'aria-label':n+' 삭제', title:'삭제', onclick:() => { if (busy) return; if (s.file) URL.revokeObjectURL(s.src); shots = shots.filter(x => x !== s); dirty = true; draw() }}, icon('trash'))))
      cell.addEventListener('dragstart', () => { dragged = i })
      cell.addEventListener('dragover', e => { if (dragged != null) e.preventDefault() })
      cell.addEventListener('drop', e => { if (dragged == null) return; e.preventDefault(); e.stopPropagation(); move(dragged, i); dragged = null })
      cell.addEventListener('dragend', () => { dragged = null })
      return cell
    }), el('button', {type:'button', class:'cell addphoto', onclick:() => picker.click()}, icon('plus'), '사진 추가', el('small', {}, '끌어다 놓아도 됩니다')))
  }
  draw()

  async function save(event) {
    event.preventDefault()
    if (busy) return
    const amount = price.value.replace(/[,\s원]/g, '')
    if (!/^[A-Z]-\d{4}$/.test(code.value)) return void (status.textContent = '모델 번호는 B-0001 형식으로 적어 주세요.')
    if (amount && !/^\d{1,9}$/.test(amount)) return void (status.textContent = '가격은 숫자로 적어 주세요.')
    busy = true; form.classList.add('busy')
    const uploaded = []
    try {
      const total = shots.filter(s => s.file).length, photos = []
      let done = 0
      for (const s of shots) {
        if (s.file) { status.textContent = `사진을 올리는 중 ${++done}/${total}`; photos.push(await upload(s, uploaded)) } else photos.push(s.photo)
      }
      status.textContent = '저장하는 중'
      const row = {name:name.value.trim(), price:amount ? Number(amount) : null, size:size.value.trim(), material:material.value.trim(), about:about.value.trim(), sort:Number(sort.value) || 0, visible:visible.box.checked, hero:hero.box.checked, photos}
      const query = fresh ? supabase.from(table).insert({code:code.value, ...row}) : supabase.from(table).update(row).eq('code', item.code).eq('updated_at', item.updated_at)
      const {data, error} = await query.select()
      if (error) throw error.code === '23505' ? new Error('이미 있는 모델 번호입니다. 번호를 바꿔 주세요.') : error
      if (!data.length) throw new Error('다른 곳에서 먼저 수정했거나 권한이 없습니다. 창을 닫고 다시 열어 주세요.')
      const kept = new Set(photos.map(p => p.p)), gone = before.filter(p => !kept.has(p.p)).flatMap(files)
      if (gone.length) await supabase.storage.from(bucket).remove(gone)
      dirty = false; dialog.close(); toast(`${row.name} 저장했습니다.`)
      await reload()
    } catch (error) {
      if (uploaded.length) await supabase.storage.from(bucket).remove(uploaded).catch(() => {})
      status.textContent = /[가-힣]/.test(error?.message || '') ? error.message : '저장하지 못했습니다. 인터넷 연결과 권한을 확인하고 다시 시도해 주세요.'
    } finally { busy = false; form.classList.remove('busy') }
  }
  async function destroy() {
    if (busy) return
    if (!sure) { sure = true; kill.lastChild.textContent = '정말 삭제하기'; status.textContent = '삭제하면 되돌릴 수 없습니다. 잠시 숨기려면 ‘바이어에게 공개’를 끄세요.'; return }
    busy = true
    const {data, error} = await supabase.from(table).delete().eq('code', item.code).select()
    busy = false
    if (error || !data.length) return void (status.textContent = '삭제하지 못했습니다. 권한을 확인해 주세요.')
    const gone = before.flatMap(files)
    if (gone.length) await supabase.storage.from(bucket).remove(gone)
    dirty = false; dialog.close(); toast(item.name+' 삭제했습니다.')
    await reload()
  }
  const kill = el('button', {type:'button', class:'btn plain', onclick:destroy}, icon('trash'), el('span', {}, '제품 삭제'))
  const form = el('form', {onsubmit:save, oninput:() => { dirty = true }},
    el('header', {}, el('h2', {}, fresh ? '제품 추가' : item.name+' 수정'), el('button', {type:'button', class:'close', 'aria-label':'닫기', onclick:() => leave()}, icon('close'))),
    el('div', {class:'editor'}, grid, picker, el('div', {class:'fields'}, field('이름', name), field('소매가(원)', price), field('분류', kind), field('모델 번호', code), field('규격', size, 'two'), field('재질', material), field('순서', sort), field('설명', about, 'two'), visible.node, hero.node)),
    el('footer', {}, status, !fresh && kill, el('button', {type:'submit', class:'btn'}, '저장')))
  const dialog = el('dialog', {class:'edit', 'aria-label':fresh ? '제품 추가' : '제품 수정'}, form)
  let warned = false
  function leave() {
    if (busy) return
    if (dirty && !warned) { warned = true; status.textContent = '저장하지 않은 내용이 있습니다. 한 번 더 누르면 저장하지 않고 닫습니다.'; return }
    dialog.close()
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); leave() })
  dialog.addEventListener('dragover', e => { if (dragged == null) { e.preventDefault(); dialog.classList.add('over') } })
  dialog.addEventListener('dragleave', e => { if (e.target === dialog || !dialog.contains(e.relatedTarget)) dialog.classList.remove('over') })
  dialog.addEventListener('drop', e => { dialog.classList.remove('over'); if (dragged == null) { e.preventDefault(); take(e.dataTransfer.files) } })
  dialog.addEventListener('close', () => { shots.forEach(s => s.file && URL.revokeObjectURL(s.src)); dialog.remove() })
  document.body.append(dialog)
  dialog.showModal()
}
