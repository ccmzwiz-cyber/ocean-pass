// 가구 관리자 모드(매니저 이상). 화면에서 숨기는 것과 별개로 DB 정책이 권한을 다시 확인한다.
import {supabase} from '../lib/supabase'
import {compress} from '../lib/compress'
import {bucket, categories, el, icon, photoUrl, settings, toast} from './data'
import {signed} from './login'
import {usdMap} from './trade'

const table = 'o51_furniture'
let page, state = {on:false, edit}, rows = [], costs = new Map(), set = settings(), stamp, bar

export async function start(target, login) {
  page = target
  if (login) return signed(() => enter(true))
  const {data:{session}} = await supabase.auth.getSession()
  if (session) await enter(false)
}
async function enter(login) {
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
  await reload()
}
function drawBar(waiting) {
  const button = (label, onclick, cls = 'line') => el('button', {type:'button', class:'btn '+cls, onclick}, label)
  bar.replaceChildren(...(state.on ? [button('제품 추가', () => edit(null), ''), button('메인 사진', mainPhotos), button(waiting ? `바이어 승인 ${waiting}` : '바이어 승인', buyers)] : []),
    button(state.on ? '바이어 화면' : '관리자 모드', () => turn(!state.on)))
}
async function reload() {
  const [goods, prices, main, people] = await Promise.all([supabase.from(table).select('*').order('sort').order('code'), supabase.from('o51_furniture_cost').select('code,usd'), supabase.from('o51_furniture_page').select('data,updated_at').single(), supabase.rpc('o51_furniture_buyers')])
  drawBar((people.data || []).filter(x => !x.approved).length)
  if (goods.error || prices.error || main.error) return toast('목록을 새로 불러오지 못했습니다.')
  rows = goods.data
  costs = new Map(prices.data.map(x => [x.code, Number(x.usd)]))
  set = settings(main.data.data); stamp = main.data.updated_at
  page.trade({state:'ok', costs:usdMap(prices.data)})
  page.refresh({rows, set})
}

// ── 바이어 승인 ──
async function buyers() {
  const {data, error} = await supabase.rpc('o51_furniture_buyers')
  if (error) return toast('신청 목록을 불러오지 못했습니다.')
  const body = el('ul', {class:'people'}, data.map(x => {
    const act = el('button', {type:'button', class:'btn '+(x.approved ? 'line' : ''), onclick:async () => {
      act.disabled = true
      const {data:done, error} = await supabase.from('o51_furniture_buyer').update({approved:!x.approved}).eq('user_id', x.user_id).select('approved')
      act.disabled = false
      if (error || !done.length) return toast('저장하지 못했습니다. 다시 시도해 주세요.')
      x.approved = done[0].approved
      act.textContent = x.approved ? '승인 취소' : '승인'; act.classList.toggle('line', x.approved)
      toast(x.company+(x.approved ? ' 승인했습니다.' : ' 승인을 취소했습니다.'))
    }}, x.approved ? '승인 취소' : '승인')
    return el('li', {}, el('div', {}, el('b', {}, x.company), el('small', {}, `${x.email}  ${x.created_at.slice(0, 10)}`)), act)
  }))
  const dialog = shell('바이어 승인', data.length ? [el('p', {}, '승인하면 모든 제품의 공장가(USD)가 보입니다.'), body] : [el('p', {}, '아직 신청한 바이어가 없습니다. 제품 상세의 ‘바이어 공장가 보기’로 신청이 들어옵니다.')])
  dialog.addEventListener('close', reload)
}
function shell(title, body, footer) {
  const dialog = el('dialog', {class:'edit'+(footer ? '' : ' small'), 'aria-label':title}, el('form', {onsubmit:e => e.preventDefault()}, el('header', {}, el('h2', {}, title), el('button', {type:'button', class:'close', 'aria-label':'닫기', onclick:() => dialog.dispatchEvent(new Event('cancel', {cancelable:true})) && dialog.close()}, icon('close'))), el('div', {class:'editor'}, ...body), footer && el('footer', {}, ...footer)))
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog); dialog.showModal()
  return dialog
}

// ── 메인 사진: 어느 자리에 어떤 사진을 낼지 고른다 ──
const places = {
  slide:{name:'자동 슬라이드', max:30, note:'체크한 사진만 순서대로 넘어갑니다. 3장부터 화면에 나옵니다.'},
  hero:{name:'카탈로그 첫 화면', max:5, note:'다섯 칸이 자리를 바꾸며 크게 나옵니다. 비우면 앞 순서 제품이 나옵니다.'},
  intro:{name:'소개 페이지', max:7, note:'1 큰 사진, 2~5 공장 소개 네 칸, 6~7 큰 사진 옆 두 칸입니다.'}
}
function mainPhotos() {
  const pick = {slide:[...set.slide], hero:[...set.hero], intro:[...set.intro]}, pool = [...set.pool], fresh = [], gone = []
  let where = 'slide', kind = 'pool', busy = false, dirty = false, warned = false
  const key = x => (x.code || '')+'|'+x.p, status = el('p', {class:'status', role:'status'})
  const tabs = el('div', {class:'tabs'}), note = el('p', {class:'note'}), row = el('div', {class:'photos picked-row'}), all = el('div', {class:'photos'})
  const filter = el('select', {'aria-label':'사진 분류', onchange:() => { kind = filter.value; draw() }}, el('option', {value:'pool'}, '직접 올린 사진'), categories.map(([k, n]) => el('option', {value:k}, n)))
  const color = el('input', {type:'color', value:set.panel, 'aria-label':'제품 바탕색', oninput:() => { dirty = true; hex.value = color.value }})
  const hex = el('input', {value:set.panel, maxlength:'7', 'aria-label':'바탕색 코드', oninput:() => { dirty = true; if (/^#[0-9a-f]{6}$/i.test(hex.value)) color.value = hex.value }})
  const picker = el('input', {type:'file', accept:'image/*', multiple:true, hidden:true, onchange:() => { take([...picker.files]); picker.value = '' }})
  const find = x => x.code ? rows.find(r => r.code === x.code)?.photos.find(p => p.p === x.p) : pool.find(p => p.p === x.p)
  // 이미 지운 사진은 목록에서 정리한다.
  for (const k in pick) pick[k] = pick[k].filter(find)
  if (!pool.length) { kind = 'B'; filter.value = 'B' }
  async function take(files) {
    if (busy) return
    busy = true
    try {
      let n = 0
      for (const file of files) {
        status.textContent = `사진을 올리는 중 ${++n}/${files.length}`
        const photo = await upload({file}, fresh)
        pool.unshift(photo)
        if (pick[where].length < places[where].max) pick[where].push({p:photo.p})
      }
      status.textContent = '올렸습니다. 저장을 눌러야 화면에 나옵니다.'
    } catch (error) { status.textContent = /[가-힣]/.test(error?.message || '') ? error.message : '사진을 올리지 못했습니다. 다시 시도해 주세요.' }
    busy = false; dirty = true; kind = 'pool'; filter.value = 'pool'; draw()
  }
  function toggle(x) {
    if (busy) return
    const list = pick[where], i = list.findIndex(y => key(y) === key(x))
    if (i >= 0) list.splice(i, 1)
    else if (list.length >= places[where].max) return void (status.textContent = `${places[where].name}에는 ${places[where].max}장까지 고를 수 있습니다. 먼저 하나를 빼 주세요.`)
    else list.push(x)
    status.textContent = ''; dirty = true; draw()
  }
  function draw() {
    const list = pick[where], move = (i, to) => { if (busy) return; list.splice(to, 0, ...list.splice(i, 1)); dirty = true; draw() }
    tabs.replaceChildren(...Object.entries(places).map(([k, v]) => el('button', {type:'button', 'aria-pressed':String(k === where), onclick:() => { where = k; status.textContent = ''; draw() }}, `${v.name} ${pick[k].length}`)))
    note.textContent = places[where].note
    row.replaceChildren(...list.map((x, i) => el('div', {class:'cell'}, el('img', {src:photoUrl(find(x), true), alt:`고른 사진 ${i+1}`}), el('em', {}, String(i+1)), el('div', {},
      i > 0 && el('button', {type:'button', 'aria-label':`사진 ${i+1} 앞으로`, onclick:() => move(i, i-1)}, icon('left')), i < list.length-1 && el('button', {type:'button', 'aria-label':`사진 ${i+1} 뒤로`, onclick:() => move(i, i+1)}, icon('right')),
      el('button', {type:'button', 'aria-label':`사진 ${i+1} 빼기`, onclick:() => toggle(x)}, icon('close'))))))
    row.hidden = !list.length
    const options = kind === 'pool' ? pool.map(photo => ({x:{p:photo.p}, photo})) : rows.filter(r => r.code[0] === kind).flatMap(r => r.photos.map(photo => ({x:{code:r.code, p:photo.p}, photo, name:r.name})))
    all.replaceChildren(...(kind === 'pool' ? [el('button', {type:'button', class:'cell addphoto', onclick:() => picker.click()}, icon('plus'), '사진 올리기', el('small', {}, '공장, 매장, 시공 사진'))] : []), ...options.map(({x, photo, name}) => {
      const on = list.some(y => key(y) === key(x))
      const cell = el('label', {class:'cell pickcell'+(on ? ' main' : '')}, el('img', {src:photoUrl(photo, true), alt:name || '직접 올린 사진', loading:'lazy'}), el('input', {type:'checkbox', onchange:() => toggle(x)}), name && el('span', {}, name),
        !x.code && el('button', {type:'button', class:'x', 'aria-label':'올린 사진 삭제', onclick:e => { e.preventDefault(); if (busy) return; pool.splice(pool.indexOf(photo), 1); gone.push(photo); for (const k in pick) pick[k] = pick[k].filter(y => y.p !== photo.p); dirty = true; draw() }}, icon('trash')))
      cell.querySelector('input').checked = on
      return cell
    }))
  }
  async function save() {
    if (busy) return
    if (!/^#[0-9a-f]{6}$/i.test(hex.value)) return void (status.textContent = '바탕색은 #DCE3EF 형식으로 적어 주세요.')
    busy = true; status.textContent = '저장하는 중'
    const {data, error} = await supabase.from('o51_furniture_page').update({data:{...pick, pool, panel:hex.value.toLowerCase()}}).eq('id', true).eq('updated_at', stamp).select('updated_at')
    busy = false
    if (error || !data.length) return void (status.textContent = error ? '저장하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.' : '다른 곳에서 먼저 수정했습니다. 창을 닫고 다시 열어 주세요.')
    // 저장된 뒤에만 지운 사진의 원본을 정리한다.
    const old = gone.flatMap(files)
    if (old.length) await supabase.storage.from(bucket).remove(old)
    dirty = false; dialog.close(); toast('메인 사진을 저장했습니다.')
    await reload()
  }
  const dialog = shell('메인 사진', [tabs, note, row, el('div', {class:'picktools'}, filter, el('div', {class:'tint'}, '제품 바탕색', color, hex)), all, picker], [status, el('button', {type:'button', class:'btn', onclick:save}, '저장')])
  dialog.addEventListener('cancel', e => {
    if (busy) return e.preventDefault()
    if (dirty && !warned) { e.preventDefault(); warned = true; status.textContent = '저장하지 않은 내용이 있습니다. 한 번 더 누르면 저장하지 않고 닫습니다.' }
  })
  // 저장하지 않고 닫으면 이번에 올린 사진을 되돌린다.
  dialog.addEventListener('close', () => { if (dirty && fresh.length) supabase.storage.from(bucket).remove(fresh).catch(() => {}) })
  draw()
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
  const size = input(item?.size, {maxlength:'200', placeholder:'W1700 × D2100 × H1540 mm'}), material = input(item?.material, {maxlength:'100'}), cbm = input(item?.cbm, {inputmode:'decimal', placeholder:'예: 0.35'})
  const sort = input(item?.sort ?? 100, {inputmode:'numeric'}), about = el('textarea', {rows:'2', maxlength:'600'})
  about.value = item?.about || ''
  const check = (label, on) => { const box = el('input', {type:'checkbox'}); box.checked = on; return {box, node:el('label', {class:'check'}, box, label)} }
  const visible = check('바이어에게 공개', item?.visible ?? true)
  const cost = input(costs.get(item?.code), {inputmode:'decimal', placeholder:'예: 320'})
  // 공장가를 바꾸면 소매가를 3,000배로 맞춘다. 소매가를 직접 고쳐 두었으면 그대로 둔다.
  let linked = !price.value || Number(price.value) === (costs.get(item?.code) || 0)*3000
  price.addEventListener('input', () => { linked = !price.value })
  cost.addEventListener('input', () => { if (linked) price.value = Math.round((Number(cost.value) || 0)*3000) || '' })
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
    const bulk = cbm.value.trim()
    if (bulk && !(/^\d{1,2}(\.\d{1,3})?$/.test(bulk) && Number(bulk) > 0)) return void (status.textContent = '포장 부피는 0.35처럼 숫자로 적어 주세요.')
    const usd = cost.value.replace(/[,\s$]/g, '')
    if (usd && !(/^\d{1,7}(\.\d{1,2})?$/.test(usd) && Number(usd) > 0)) return void (status.textContent = '공장가는 달러 숫자로 적어 주세요.')
    busy = true; form.classList.add('busy')
    const uploaded = []
    try {
      const total = shots.filter(s => s.file).length, photos = []
      let done = 0
      for (const s of shots) {
        if (s.file) { status.textContent = `사진을 올리는 중 ${++done}/${total}`; photos.push(await upload(s, uploaded)) } else photos.push(s.photo)
      }
      status.textContent = '저장하는 중'
      const row = {name:name.value.trim(), price:amount ? Number(amount) : null, size:size.value.trim(), cbm:bulk ? Number(bulk) : null, material:material.value.trim(), about:about.value.trim(), sort:Number(sort.value) || 0, visible:visible.box.checked, photos}
      const query = fresh ? supabase.from(table).insert({code:code.value, ...row}) : supabase.from(table).update(row).eq('code', item.code).eq('updated_at', item.updated_at)
      const {data, error} = await query.select()
      if (error) throw error.code === '23505' ? new Error('이미 있는 모델 번호입니다. 번호를 바꿔 주세요.') : error
      if (!data.length) throw new Error('다른 곳에서 먼저 수정했거나 권한이 없습니다. 창을 닫고 다시 열어 주세요.')
      if (Number(usd || 0) !== (costs.get(code.value) || 0)) {
        const {error:failed} = usd ? await supabase.from('o51_furniture_cost').upsert({code:code.value, usd:Number(usd)}) : await supabase.from('o51_furniture_cost').delete().eq('code', code.value)
        if (failed) toast('제품은 저장했지만 공장가는 저장하지 못했습니다. 다시 열어 확인해 주세요.')
      }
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
    el('div', {class:'editor'}, grid, picker, el('div', {class:'fields'}, field('이름', name), field('공장가(USD)', cost), field('소매가(원)', price), field('분류', kind), field('모델 번호', code), field('규격', size, 'two'), field('포장 부피(CBM)', cbm), field('재질', material), field('순서', sort), field('설명', about, 'two'), visible.node)),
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
