// 가구 카탈로그: 마감 선택, 사진 넘기기, 견적 목록. 입력 내용은 이 기기에만 저장하고 서버로 보내지 않는다.
(() => {
  const {contacts, beds, t} = JSON.parse(document.getElementById('furniture-data').textContent)
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const key = 'o51-furniture-quote'
  const photo = (id, f, n = 1) => `/furniture/img/${id}-${f}-${n}-800.webp`
  const clamp = n => Math.min(9999, Math.max(1, Math.floor(Number(n)) || 1))
  let list = []
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      list = Array.isArray(saved) ? saved.filter(x => beds[x?.id]?.finishes[x.f]).map(x => ({id:x.id, f:x.f, n:clamp(x.n)})) : []
    } catch { list = [] }
  }
  function save() { try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* 저장이 막힌 브라우저 */ } }
  function track(name, data) {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
    window.va('event', {name, data})
  }
  let timer
  function toast(message) {
    const el = $('#toast')
    const open = $('dialog[open]')
    ;(open || document.body).append(el)
    el.textContent = message
    el.classList.add('on')
    clearTimeout(timer)
    timer = setTimeout(() => el.classList.remove('on'), 3500)
  }

  const dialog = $('#quote'), items = $('.items', dialog)
  function message() {
    const rows = list.map((x, i) => `${i+1}. ${beds[x.id].name} ${beds[x.id].code} (${beds[x.id].en}) / ${beds[x.id].finishes[x.f]} / ${x.n}개`)
    const extra = [['회사명', '#q-company'], ['도착지', '#q-port'], ['요청 사항', '#q-memo']].map(([k, s]) => [k, $(s).value.trim()]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)
    return ['[디오션51 가구 견적 문의]', ...rows, ...extra].join('\n')
  }
  function refresh() {
    $$('[data-count]').forEach(el => { el.textContent = list.length })
    dialog.classList.toggle('none', !list.length)
    const text = message()
    $('#q-text').value = text
    $('[data-send=whatsapp]').href = contacts.whatsapp+'?text='+encodeURIComponent(text)
  }
  function draw() {
    items.replaceChildren(...list.map(x => {
      const li = document.createElement('li'), bed = beds[x.id]
      li.innerHTML = `<img src="${photo(x.id, x.f)}" alt="" width="800" height="450"><div><b></b><small></small><button type="button" class="rm"></button></div><div class="qty"><button type="button" data-step="-1">−</button><input inputmode="numeric" maxlength="4"><button type="button" data-step="1">+</button></div>`
      $('b', li).textContent = bed.name+' '+bed.code
      $('small', li).textContent = bed.finishes[x.f]
      const remove = $('.rm', li), input = $('input', li)
      remove.textContent = t.remove
      remove.setAttribute('aria-label', `${bed.name} ${bed.finishes[x.f]} ${t.remove}`)
      remove.onclick = () => { list = list.filter(y => y !== x); save(); draw(); $('.close', dialog).focus() }
      input.value = x.n
      input.setAttribute('aria-label', t.qty)
      $('[data-step="-1"]', li).setAttribute('aria-label', t.minus)
      $('[data-step="1"]', li).setAttribute('aria-label', t.plus)
      input.oninput = () => { x.n = clamp(input.value); save(); refresh() }
      return li
    }))
    refresh()
  }
  // 수량 버튼은 상세 화면과 견적 목록이 함께 쓴다
  document.addEventListener('click', event => {
    const step = event.target.closest('[data-step]')
    if (!step) return
    const input = $('input', step.parentElement)
    input.value = clamp(Number(input.value)+Number(step.dataset.step))
    input.dispatchEvent(new Event('input'))
  })
  document.addEventListener('focusout', event => { if (event.target.matches('.qty input')) event.target.value = clamp(event.target.value) })

  $$('[data-open-list]').forEach(b => b.addEventListener('click', () => { load(); draw(); dialog.showModal() }))
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
  $$('.fields input', dialog).forEach(el => el.addEventListener('input', refresh))
  $$('[data-send]', dialog).forEach(a => a.addEventListener('click', () => {
    track('가구 견적 보내기', {to:a.dataset.send, models:list.length})
    if (a.dataset.send === 'whatsapp') return
    const fail = () => { $('#q-text').focus(); $('#q-text').select(); toast('‘보낼 내용’을 길게 눌러 복사한 뒤 대화창에 붙여넣어 주세요.') }
    if (!navigator.clipboard) return fail()
    navigator.clipboard.writeText(message()).then(() => toast('문의 내용을 복사했습니다. 대화창에 붙여넣어 주세요.'), fail)
  }))
  window.addEventListener('storage', event => { if (event.key === key) { load(); draw() } })
  window.addEventListener('pageshow', () => { load(); draw() })

  $$('[data-add]').forEach(b => b.addEventListener('click', () => {
    const box = b.closest('[data-bed]'), id = box.dataset.bed, f = $('.finish input:checked', box).value
    const n = clamp($('#qty', box)?.value ?? 1)
    load()
    const same = list.find(x => x.id === id && x.f === f)
    if (same) same.n = clamp(same.n+n); else list.push({id, f, n})
    save(); draw()
    toast(`${beds[id].name} ${beds[id].finishes[f]} ${n}개를 견적 목록에 담았습니다.`)
    track('가구 견적 담기', {model:beds[id].code, finish:f})
  }))

  // 목록 화면: 마감을 고르면 사진이 바뀌고, 색상 필터는 해당 마감 사진을 보여준다
  const cards = $$('.bed')
  function show(card, f) {
    $(`.finish input[value="${f}"]`, card).checked = true
    $('.pic img', card).src = photo(card.dataset.bed, f)
    $$('a[href*=".html"]', card).forEach(a => { a.hash = f })
  }
  cards.forEach(card => $('.finish', card).addEventListener('change', event => show(card, event.target.value)))
  $('.filter')?.addEventListener('change', event => {
    for (const card of cards) {
      const pairs = card.dataset.groups.split(' ').map(x => x.split(':'))
      const match = event.target.value ? pairs.find(([, g]) => g === event.target.value) : pairs[0]
      card.hidden = !match
      if (match) show(card, match[0])
    }
  })

  // 상세 화면
  const stage = $('.stage')
  if (stage) {
    const slides = $$('img', stage), thumbs = $$('.thumbs button'), radios = $$('.product .finish input')
    let current = 0, byUser = false, wait
    // 고른 마감은 사용자가 직접 넘기거나 눌렀을 때만 바뀐다. 화면 회전·크기 변경으로 바뀌면 안 된다.
    function mark(k, pick) {
      current = k
      thumbs.forEach((b, i) => b.toggleAttribute('aria-current', i === k))
      if (pick) radios.forEach(r => { r.checked = r.value === slides[k].dataset.f })
    }
    function go(k, pick = true) {
      byUser = false
      stage.scrollTo({left:slides[k].offsetLeft-slides[0].offsetLeft, behavior:'instant'})
      mark(k, pick)
    }
    for (const type of ['pointerdown', 'touchstart', 'wheel']) stage.addEventListener(type, () => { byUser = true }, {passive:true})
    stage.addEventListener('scroll', () => {
      clearTimeout(wait)
      wait = setTimeout(() => { if (byUser) mark(Math.min(slides.length-1, Math.max(0, Math.round(stage.scrollLeft/stage.clientWidth))), true) }, 100)
    }, {passive:true})
    stage.addEventListener('keydown', event => {
      const d = {ArrowLeft:-1, ArrowRight:1}[event.key]
      if (d && slides[current+d]) { event.preventDefault(); go(current+d) }
    })
    thumbs.forEach((b, k) => b.addEventListener('click', () => go(k)))
    radios.forEach(r => r.addEventListener('change', () => go(slides.findIndex(s => s.dataset.f === r.value))))
    let width = stage.clientWidth
    new ResizeObserver(() => { if (stage.clientWidth !== width) { width = stage.clientWidth; go(current, false) } }).observe(stage)
    go(Math.max(0, slides.findIndex(s => s.dataset.f === location.hash.slice(1))))
  }
})()
