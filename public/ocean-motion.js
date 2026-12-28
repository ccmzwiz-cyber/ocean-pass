// Progressive enhancement. All navigation, copy and price tables live in the HTML.
(() => {
  const {gsap, ScrollTrigger, Flip, Draggable} = window
  if (!gsap || !ScrollTrigger || !Draggable) return
  gsap.registerPlugin(ScrollTrigger, Draggable)
  // 위치를 다시 계산하면 iPhone에서 보던 화면이 위로 튄다. 첫 화면 말고는 스크롤에 연동하지 않으므로
  // 폭이 바뀔 때만 다시 계산하고, 아래쪽 내용이 늦게 생겨도 새로 고치지 않는다.
  ScrollTrigger.config?.({autoRefreshEvents:'resize', ignoreMobileResize:true})
  const wrap = gsap.utils.wrap
  const number = n => String(n).padStart(2, '0')

  function gallery(root) {
    if (!Flip) return
    gsap.registerPlugin(Flip)
    const frame = root.querySelector('.frame')
    const focus = frame.querySelector('.encounter')
    let layout
    function clearLayout() {
      layout?.revert()
      // Flip's measured min/max dimensions must not leak into the next measurement.
      gsap.set(frame.querySelectorAll('.tile, .manifest, .depth'), {clearProps:'all'})
    }
    root.classList.add('scrub')
    function build() {
      clearLayout()
      layout = gsap.context(() => {
        frame.classList.add('expanded')
        const target = Flip.getState(focus)
        frame.classList.remove('expanded')
        const narrow = frame.clientWidth <= 700
        // 글자는 정수 픽셀 단위로만 움직여야 스크롤 중에 획이 깨져 보이지 않는다.
        const text = frame.querySelector('.manifest')
        gsap.set(text, {force3D:true, ...(narrow ? {} : {yPercent:0, y:-Math.round(text.offsetHeight/2)})})
        const expand = Flip.to(target, {simple:true, duration:1, ease:'expoScale(1,1.6)'})
        const tl = gsap.timeline({scrollTrigger:{
          trigger:root, start:'top top', end:'bottom bottom', scrub:true
        }})
        tl.add(expand)
          .to('.tile:not(.encounter)', {
            xPercent:i=>narrow ? 0 : i<2 ? -115 : 115, yPercent:narrow ? 128 : 0,
            duration:1, ease:'power1.inOut'
          },0)
          .to('.manifest',{...(narrow ? {y:frame.clientHeight*.105} : {x:-frame.clientWidth*.10}),snap:{x:1,y:1},force3D:true,ease:'power1.inOut',duration:1},0)
          .to('.depth',{'--progress':'18svh',duration:1,ease:'none'},0)
      }, frame)
    }
    build()
    const observer = new ResizeObserver(([entry])=>{
      if (entry.target.clientWidth !== lastWidth || entry.target.clientHeight !== lastHeight) {
        lastWidth=frame.clientWidth
        lastHeight=frame.clientHeight
        build()
      }
    })
    let lastWidth=frame.clientWidth, lastHeight=frame.clientHeight
    observer.observe(frame)
    return () => {
      observer.disconnect()
      clearLayout()
      root.classList.remove('scrub')
    }
  }

  // An unbounded playhead keeps snapping continuous across the last/first seam.
  // auto: 자동으로 넘기는 간격(ms). link: 옆 카드를 눌러도 바로 이동한다.
  function rail(root, controls, still, signal, {auto=0, link:direct=false}={}) {
    const links = Array.from(root.children)
    const count = links.length
    const target = links.findIndex(el=>el.id && '#'+el.id===location.hash)
    const initial = target >= 0 ? target : Number(root.dataset.slide || 0)
    const clock = {pos:Math.max(initial,0)}
    const index = wrap(0,count)
    const offset = wrap(-count/2,count/2)
    const momentum = root.matches('.catalog,.strip-track') && !still
    let held=false, rest=0, goal=0, start=0, tween, lastTime, lastX, velocity
    if (controls) controls.hidden = false
    root.classList.add('loop')
    function paint() {
      links.forEach((el,i)=>{
        const d = offset(i-clock.pos)
        const far = Math.min(1,Math.abs(d))
        const side = d >= -.5 && d < .5 ? 'center' : d < 0 ? 'prev' : 'next'
        if (el.dataset.side !== side) el.dataset.side = side
        gsap.set(el,{xPercent:96*d,scale:1.035-.19*far,opacity:1-.32*far,zIndex:10-Math.round(5*far)})
      })
    }
    function go(next, immediate=false) {
      const distance=Math.abs(next-clock.pos)
      goal=Math.round(next)
      root.dataset.slide=index(goal)
      tween?.kill()
      if (controls) controls.querySelector('span').textContent = number(index(goal)+1)+' / '+number(count)
      if (still || immediate) {clock.pos=goal;paint()}
      else tween=gsap.to(clock,{pos:goal,duration:momentum ? .55+Math.min(distance,4)*.09 : .52,ease:'power3.out',onUpdate:paint})
    }
    go(clock.pos,true)
    if (controls) {
      const [previous,next] = controls.querySelectorAll('button')
      previous.addEventListener('click',()=>go(goal-1),{signal})
      next.addEventListener('click',()=>go(goal+1),{signal})
    }
    links.forEach((link,i)=>{
      link.addEventListener('click',e=>{
        if (direct || i===index(goal)) return
        e.preventDefault()
        go(goal+offset(i-goal))
      },{signal})
      link.addEventListener('focusin',()=> {
        if((link.querySelector(':focus-visible') || link.matches(':focus-visible')) && i!==index(goal)) go(goal+offset(i-goal),true)
      },{signal})
      link.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key)) return
        e.preventDefault()
        go(goal+(e.key==='ArrowRight'?1:-1))
        links[index(goal)].focus({preventScroll:true})
      },{signal})
      link.addEventListener('dragstart',e=>e.preventDefault(),{signal})
    })
    const proxy = document.createElement('div')
    const [drag] = Draggable.create(proxy,{
      type:'x',trigger:root,dragClickables:true,allowNativeTouchScrolling:true,minimumMovement:6,
      onPress(){ held=true;start=clock.pos;lastTime=performance.now();lastX=this.x;velocity=0 },
      onDragStart(){tween?.kill()},
      onDrag(){
        const now=performance.now(), dt=Math.max(8,now-lastTime)
        velocity=.65*(lastX-this.x)/dt + .35*velocity
        lastTime=now
        lastX=this.x
        clock.pos=start+(this.startX-this.x)/links[0].offsetWidth
        paint()
      },
      onRelease(){
        held=false;rest=performance.now()
        const delta=clock.pos-start
        if (this.isDragging || Math.abs(delta)>.001) {
          const fling = momentum && performance.now()-lastTime<95 && Math.abs(velocity)>.45
          const projected = fling ? Math.min(4,Math.max(-4,velocity*460/links[0].offsetWidth)) : 0
          const target=Math.round(clock.pos+projected)
          go(target===Math.round(start) && Math.abs(delta)>.085 ? target+Math.sign(delta) : target)
        }
      }
    })
    // 커서·초점이 올라가 있거나 화면 밖이면 자동 넘김을 멈춘다.
    let timer, seen=false, watcher
    if (auto && !still) {
      watcher=new IntersectionObserver(([entry])=>{seen=entry.isIntersecting},{threshold:.3})
      watcher.observe(root)
      timer=setInterval(()=>{
        if (!seen || held || document.hidden || root.matches(':hover') && matchMedia('(hover:hover)').matches ||
          root.querySelector(':focus-visible') || performance.now()-rest<auto) return
        go(goal+1)
      },auto)
    }
    return ()=>{
      clearInterval(timer)
      watcher?.disconnect()
      tween?.kill()
      drag.kill()
      gsap.set(links,{clearProps:'all'})
      links.forEach(link=>delete link.dataset.side)
      root.classList.remove('loop')
      if (controls) controls.hidden=true
    }
  }

  let media
  function mount() {
    media=gsap.matchMedia()
    media.add({all:'all',still:'(prefers-reduced-motion: reduce)',portrait:'(orientation: portrait)'},({conditions})=>{
      const controller=new AbortController()
      const cleanups=[]
      const {signal}=controller
      const {still}=conditions
      // 주소창이 접히며 높이가 바뀔 때 첫 화면을 다시 만들지 않도록 시작할 때 한 번만 잰다.
      const short=window.innerHeight<=630
      const hero=document.querySelector('.hero')
      const courses=document.querySelector('.course-guides')
      if (hero && !still && !short) cleanups.push(gallery(hero))
      const catalog=document.querySelector('.catalog')
      if (catalog) cleanups.push(rail(catalog,null,still,signal,{auto:2800}))
      if (courses) cleanups.push(rail(courses,null,still,signal))
      document.querySelectorAll('.strip-track').forEach(strip=>{
        const startStrip=()=>cleanups.push(rail(strip,null,still,signal,{auto:2600,link:true}))
        if (strip.childElementCount) startStrip()
        else strip.addEventListener('strip-ready',startStrip,{signal,once:true})
      })
      document.querySelectorAll('.panel-stack, #review-track').forEach(track => {
        cleanups.push(rail(track, track.parentElement.querySelector('.turn'),still,signal))
      })
      ScrollTrigger.refresh()
      return ()=>{controller.abort();cleanups.forEach(fn=>fn?.())}
    })
  }
  mount()
  // Direct links must resolve after the hero and all rails have their final height.
  const entry = document.getElementById(location.hash.slice(1))
  if (entry && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
    // 불러오는 동안 이미 스크롤을 시작했다면 되돌리지 않는다.
    let moved=false
    for (const type of ['touchmove','wheel','keydown']) window.addEventListener(type,()=>{moved=true},{once:true,passive:true})
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (!moved && entry.matches(':target')) entry.scrollIntoView({behavior:'instant'})
    }), {once:true})
  }
  window.addEventListener('pagehide',()=>media.revert())
  window.addEventListener('pageshow',e=>{if(e.persisted) mount()})
})()
