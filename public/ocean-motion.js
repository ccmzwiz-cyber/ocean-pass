// Progressive enhancement. All navigation, copy and price tables live in the HTML.
(() => {
  const {gsap, ScrollTrigger, Flip, Draggable} = window
  if (!gsap || !ScrollTrigger || !Draggable) return
  gsap.registerPlugin(ScrollTrigger, Draggable)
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
        const expand = Flip.to(target, {simple:true, duration:1, ease:'expoScale(1,1.6)'})
        const tl = gsap.timeline({scrollTrigger:{
          trigger:root, start:'top top', end:'bottom bottom', scrub:true
        }})
        tl.add(expand)
          .to('.tile:not(.encounter)', {
            xPercent:i=>narrow ? 0 : i<2 ? -115 : 115, yPercent:narrow ? 128 : 0,
            duration:1, ease:'power1.inOut'
          },0)
          .to('.manifest',{...(narrow ? {y:frame.clientHeight*.105} : {x:-frame.clientWidth*.10}),ease:'power1.inOut',duration:1},0)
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
  function rail(root, controls, still, signal) {
    const links = Array.from(root.children)
    const count = links.length
    const clock = {pos:0}
    const index = wrap(0,count)
    const offset = wrap(-count/2,count/2)
    let goal=0, start=0, tween
    controls.hidden = false
    root.classList.add('loop')
    function paint() {
      links.forEach((el,i)=>{
        const d = offset(i-clock.pos)
        const far = Math.min(1,Math.abs(d))
        gsap.set(el,{xPercent:98*d,scale:1-.11*far,opacity:1-.48*far,zIndex:10-Math.round(5*far)})
      })
    }
    function go(next, immediate=false) {
      goal=Math.round(next)
      tween?.kill()
      controls.querySelector('span').textContent = number(index(goal)+1)+' / '+number(count)
      if (still || immediate) {clock.pos=goal;paint()}
      else tween=gsap.to(clock,{pos:goal,duration:.52,ease:'power3.out',onUpdate:paint})
    }
    go(0,true)
    const [previous,next] = controls.querySelectorAll('button')
    previous.addEventListener('click',()=>go(goal-1),{signal})
    next.addEventListener('click',()=>go(goal+1),{signal})
    links.forEach((link,i)=>{
      link.addEventListener('focus',()=> {
        if(link.matches(':focus-visible') && i!==index(goal)) go(goal+offset(i-goal),true)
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
      onPress(){ start=clock.pos },
      onDragStart(){tween?.kill()},
      onDrag(){clock.pos=start+(this.startX-this.x)/links[0].offsetWidth;paint()},
      onRelease(){
        const delta=clock.pos-start
        if (this.isDragging || Math.abs(delta)>.001) {
          go(Math.abs(delta)>.085 && Math.abs(delta)<.5 ? Math.round(start)+Math.sign(delta) : Math.round(clock.pos))
        }
      }
    })
    return ()=>{
      tween?.kill()
      drag.kill()
      gsap.set(links,{clearProps:'all'})
      root.classList.remove('loop')
      controls.hidden=true
    }
  }

  function journey(root, signal) {
    const box=root.querySelector('.panel-stack')
    const panels=[...box.children]
    const nav=root.querySelector('.turn')
    const cycle=wrap(0,panels.length)
    let current=0, lastStep=0, transition
    function display(n,direction) {
      const target=cycle(n)
      if(target===current && direction) return
      transition?.progress(1)
      const old=panels[current]
      current=target
      const active=panels[current]
      panels.forEach(p=>{p.inert=p!==active})
      nav.querySelector('span').textContent=number(current+1)+' / '+number(panels.length)+' · '+active.querySelector('h3').textContent
      if (!direction) return
      gsap.set(active,{zIndex:2,visibility:'visible'})
      transition=gsap.timeline({onComplete:()=>{
        gsap.set(old,{visibility:'hidden'})
        gsap.set(active,{zIndex:1})
      }})
        .fromTo(active,{yPercent:direction*100},{yPercent:0,duration:.56,ease:'power3.inOut'})
        .fromTo(active.querySelector('img'),{scale:1.13},{scale:1,duration:.72,ease:'power2.out'},0)
    }
    nav.hidden=false
    root.classList.add('staged')
    // Under zoom, or on short screens, keep the full text in the document flow.
    if (panels.some(panel=>panel.scrollHeight > box.clientHeight + 1)) {
      nav.hidden=true
      root.classList.remove('staged')
      return
    }
    const [prev,next]=nav.querySelectorAll('button')
    prev.addEventListener('click',()=>display(current-1,-1),{signal})
    next.addEventListener('click',()=>display(current+1,1),{signal})
    nav.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight') next.click()
      if(e.key==='ArrowLeft') prev.click()
    },{signal})
    gsap.set(panels,{visibility:'hidden'})
    gsap.set(panels[0],{visibility:'visible',zIndex:1})
    display(0,0)
    // A bounded scroll track lets visitors continue to booking without a page-level loop.
    const trigger=ScrollTrigger.create({
      trigger:root,start:'top top',end:'bottom bottom',
      onUpdate(self){
        const step=Math.round(self.progress*(panels.length-1))
        if (lastStep===step) return
        display(current+step-lastStep,Math.sign(step-lastStep))
        lastStep=step
      }
    })
    return ()=>{
      trigger.kill()
      transition?.kill()
      gsap.set(box.querySelectorAll('article, article img'), {clearProps:'all'})
      panels.forEach(p=>{p.inert=false})
      nav.hidden=true
      root.classList.remove('staged')
    }
  }

  let media
  function mount() {
    media=gsap.matchMedia()
    media.add({all:'all',still:'(prefers-reduced-motion: reduce)',short:'(max-height: 630px)',compact:'(max-width: 760px)',low:'(max-height: 765px)',tiny:'(max-width: 359px)'},({conditions})=>{
      const controller=new AbortController()
      const cleanups=[]
      const {signal}=controller
      const {still,short}=conditions
      const hero=document.querySelector('.hero')
      const courses=document.querySelector('.course-guides')
      if (hero && !still && !short) cleanups.push(gallery(hero))
      if (courses) cleanups.push(rail(courses,document.querySelector('#courses .turn'),still,signal))
      const {compact,low,tiny}=conditions
      if (!still && !short && !tiny && !(compact && low)) document.querySelectorAll('.route').forEach(root=>cleanups.push(journey(root,signal)))
      ScrollTrigger.refresh()
      return ()=>{controller.abort();cleanups.forEach(fn=>fn?.())}
    })
  }
  mount()
  window.addEventListener('pagehide',()=>media.revert())
  window.addEventListener('pageshow',e=>{if(e.persisted) mount()})
})()
