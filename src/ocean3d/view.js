import {facilities} from './facilities.js'
const vertex=`
varying vec3 p,n;
void main(){
 p=position;
 n=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragment=`
uniform vec3 base;
uniform float kind;
varying vec3 p,n;
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.545);}
float rip(vec2 u){
 u*=1.8;
 u+=.43*sin(1.7*u.yx+vec2(.6,.2))+.16*sin(3.7*u.yx);
 vec2 v=sin(u*2.+sin(u.yx*2.1));
 return pow(max(0.,1.-abs(v.x+v.y)*.59),8.);
}
void main(){
 vec3 N=normalize(n);
 if(!gl_FrontFacing) N=-N;
 vec3 V=normalize(cameraPosition-p);
 float d=max(0.,-p.y), a=1.;
 vec3 c=base;
 vec2 uv=abs(N.y)>.65?p.xz:abs(N.x)>.7?p.zy:p.xy;
 float light=.71+.27*max(0.,dot(N,normalize(vec3(-.55,1.,.32))))+.08*N.y;
 float r=.65*rip(p.xz*1.24+p.y*vec2(.31,.26))+.35*rip(p.zx*1.6+p.y*vec2(.37,.43));
 float shaft=pow(.5+.5*sin(1.1*p.x+.72*p.z-.23*p.y+sin(p.z*.9)),4.);
 float fres=pow(1.-abs(dot(N,V)),3.);
 if(kind==1.||kind==2.||kind==3.||kind==4.||kind==5.||kind==6.){
   float size=kind==4.?.31:kind==5.?.33:kind==1.?.61:1.05;
   if(kind==3.)uv=vec2(atan(p.x-13.72,p.z-13.12)*4.178,p.y);
   vec2 cell=uv/size;
   float k=hash(floor(cell));
   vec2 f=abs(fract(cell)-.5)*size;
   float joint=1.-smoothstep(.0,.016,size*.5-max(f.x,f.y));
   if(kind==1.){
    c=k<.18?vec3(.03,.33,.62):k<.34?vec3(.16,.57,.78):k<.49?vec3(.86,.96,1.):vec3(.38,.81,.9);
    if(d>14.)c=mix(c,vec3(.68,.85,.93),.46);
   }
   if(kind==4. || kind==5. || (kind==2.&&d<2.)){
    float edge=kind==4.?.74:kind==5.?max(.06,.73-p.y*.44):.25;
    if(kind==5.)c=vec3(.94,.97,1.);
    if(k<edge)c=k<edge*.34?vec3(.05,.23,.52):k<edge*.62?vec3(.19,.49,.76):vec3(.48,.77,.91);
   }
   if(kind==3.||kind==6.)c=vec3(.4,.64,.81);
   if(kind==2.&&d>2.)c=vec3(.58,.78,.89);
   c*=.94+.09*k-.12*joint;
   c+=.027*sin(uv.x*7.+cos(uv.y*11.))+.013*sin(uv.y*16.+uv.x*4.);
   float edge=min(abs(p.x),abs(22.17-p.x));
   if(kind==1.) {
    float edgeY=abs(p.z-(d>14.?7.91:d>3.?3.57:0.));
    c*=.6+.4*smoothstep(0.,1.3,min(edgeY,edge));
    if(d>14.) c*=.64+.36*smoothstep(4.18,4.62,length(p.xz-vec2(13.72,13.12)));
    if(d>9.&&d<11.)c*=mix(.4,1.,smoothstep(12.,14.,p.x));
   }
   if(kind==2.)c*=.75+.25*smoothstep(.0,1.3,min(abs(d-10.),abs(d-16.)));
 }
 if(kind==13. || kind==14. || kind==15. || kind==16.){
   float size=kind==15.?.55:.4;
   vec2 cells=uv/size;
   vec2 f=abs(fract(cells)-.5);
   float seam=smoothstep(.465,.5,max(f.x,f.y));
   float v=hash(floor(cells));
   c*=.947+.073*v-.099*seam;
   if(kind==13.||kind==14.){
     c+=vec3(.0,.08,.16)*r;
     c*=1.-.16*exp(-abs(p.z)*1.2);
   }
   if(kind==16.)c*=.83+.14*max(0.,N.y);
 }
 if(kind==17.)c=mix(c,vec3(.96,.99,1.),.4+.2*sin(uv.x+uv.y*.65));
 c*=light;
 if(kind==1. && d>14.)c+=vec3(.0,.10,.13);
 if(kind==4.)c*=.82+.18*sin(p.x*3.);
 if(kind==5.)c*=.92+.08*sin(p.x*2.17);
 if(kind==6.)c*=.72;
 if(kind==2. && d>2.) c*=.87+.13*sin(.81*p.x-.56*p.z);
 if(kind==7.)c*=.85+.23*sin(uv.x*26.+sin(uv.y*3.))+.12*hash(floor(uv*60.));
 if(kind==8.)c+=.35*fres+.16*sin(uv.y*5.);
 if(kind==9.)c=base*1.12;
 if(d>0.){
   float trans=exp(-d*.045);
   vec3 water=mix(vec3(.005,.085,.26),vec3(.02,.58,.79),trans*trans);
   c*=vec3(exp(-d*.084),exp(-d*.014),exp(-d*.008));
   c=mix(c,water,.17+.26*(1.-trans));
   c+=vec3(.39,.8,.96)*(r*.23+.145*shaft)*exp(-d*.094);
   c+=vec3(.04,.10,.13)*exp(-d*.13);
   if(kind==3.){
     float ang=atan(p.x-13.72,p.z-13.12);
     c*=.92+.32*cos(ang*2.+.4);
     c+=vec3(.015,.125,.19)*(.7+.3*sin(ang*5.))*exp(-.08*(d-16.));
   }
   if(kind==2. && p.z<7.85 && p.x<12.82 && d>5.) {
     float occ=1.-smoothstep(5.6,10.,d);
     c*=vec3(.26,.44,.52)+vec3(.21,.22,.26)*(1.-occ);
   }
   if(kind==1. && d>9.5&&d<11. && p.x<12.82)c*=.6;
   if(kind==12.) c*=.82+.18*smoothstep(5.3,6.3,d);
   if(kind==6.) c*=.64;
   if(kind==7.)c=mix(c,base*(.43+light*.44),.52);
 }
 if(kind==10.){
   c=mix(vec3(.02,.56,.78),vec3(.67,1.,1.),r*.65+fres*.4);
   float sheen=pow(max(0.,sin(uv.x*.6+uv.y*.8+sin(uv.y*2.)*.13)),18.);
   float w=rip(uv*2.4);
   c+=vec3(.45,.6,.6)*(w+sheen*.44);
   a=.098+.33*r+.23*fres+sheen*.19+w*.15;
 }
 if(kind==11.){
    c=mix(vec3(.04,.78,.98),vec3(.025,.23,.68),smoothstep(0.,36.,d));
    a=.06+.36*fres+.033*shaft;
    if (d>=16.) a+=.08;
    a+=.13*exp(-abs(d-16.)*8.)+.12*exp(-abs(d-36.)*9.);
 }
 gl_FragColor=vec4(c,a);
}`
const kinds={Marine:13,BlueMat:13,Porcelain:14,PorcelainSide:14,TileWhite:15,Concrete:16,Window:17,Glow:9,Red:9,Arch:12,Pool:1,Back:2,Deep:3,Tile:4,Wall:5,Bottom:6,Tree:7,Root:7,Rib:7,Steel:8,Buoy:9,Amber:9,Snow:9,Water:10}
const box=document.querySelector('main'),status=document.querySelector('#status')
const picker=document.querySelector('#facility')
let gpu,release,loading
function disposeScene(scene){
 const resources=new Set()
 scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}})
 resources.forEach(resource=>resource.dispose())
 scene.clear()
}
const defaultTitle=document.title
async function loadModel(url, signal){
 const response=await fetch(url,{signal})
 if(!response.ok)throw new Error('GLB '+response.status)
 return response.arrayBuffer()
}
async function build(){
 loading?.abort()
 release?.()
 const controller=new AbortController()
 loading=controller
 const id=Object.hasOwn(facilities,location.hash.slice(1))?location.hash.slice(1):'deepstation'
 const pool=facilities[id]
 picker.value=id
 document.title=id==='deepstation'?defaultTitle:pool.city+' '+pool.name+' 3D 보기 | 디오션51'
 box.querySelector('h1').textContent=pool.name
 box.querySelector('header p').textContent='경기도 '+pool.city+'시 · '+(id==='osan'?'TSN':'실내 다이빙풀')
 box.querySelector('aside').textContent=id==='osan'?'모형 수심':'최대 수심'
 const value=document.createElement('b')
 value.textContent=pool.depth+' m'
 box.querySelector('aside').append(value)
 box.querySelector('footer small').textContent=pool.note
 box.classList.remove('static')
 status.hidden=false
 status.textContent='수중 공간을 불러오는 중…'
 try {
 // Start only the requested pool while Three.js loads and initializes WebGL.
 const [model,T]=await Promise.all([
   loadModel(pool.url,controller.signal),
   import('./engine.js').then(engine=>{
     if(!controller.signal.aborted)gpu??=new engine.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
     return engine
   })
 ])
 if(controller.signal.aborted)return
 const {scene}=await new T.GLTFLoader().parseAsync(model,'')
 if(controller.signal.aborted){disposeScene(scene);return}
 const shaders=new Map()
 function material(kind,color,side){
   const key=[kind,color.getHex(),side].join('/')
   if(!shaders.has(key))shaders.set(key,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{kind:{value:kind},base:{value:color.clone().convertLinearToSRGB()}},side,transparent:(kind==10||kind==11),depthWrite:kind!=10&&kind!=11}))
   return shaders.get(key)
 }
 const meshes=[]
 scene.traverse(o=>{if(o.isMesh)meshes.push(o)})
 for(const o of meshes){
   const {color,name}=o.material
   o.material.dispose()
   const hull=['Back','Deep','Wall','Marine','PorcelainSide','Pane','Window'].includes(name)
   o.material=material(kinds[name]||0,color,hull?T.FrontSide:T.DoubleSide)
   if(name==='Water')o.renderOrder=2
   if(name==='Text')o.material.side=T.FrontSide
   if(['Back','Deep','Marine','PorcelainSide'].includes(name)){
    const glass=o.clone()
    glass.material=material(11,color,T.BackSide)
    glass.renderOrder=1
    scene.add(glass)
   }
 }
 const canvas=gpu.domElement
 box.prepend(canvas)
 const cam=new T.PerspectiveCamera(29,1,.3,300)
 const orbit=new T.OrbitControls(cam,canvas)
 orbit.enablePan=false;orbit.enableDamping=true;orbit.dampingFactor=.13
 orbit.autoRotateSpeed=.52;orbit.maxPolarAngle=Math.PI*.51;orbit.minPolarAngle=.001
 orbit.zoomToCursor=true
 const start=new T.Vector3(...pool.direction).normalize()
 let W,H,dist,until,held=false,last=0,raf,dirty=true,visible=true,tween
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 function resize(){
   W=box.clientWidth;H=box.clientHeight
   gpu.setPixelRatio(Math.min(devicePixelRatio,W<700?1.6:1.5))
   gpu.setSize(W,H,false)
   cam.aspect=W/H;cam.updateProjectionMatrix()
   dist=Math.max(pool.distance[0],pool.distance[1]/cam.aspect)
   orbit.minDistance=dist*.21;orbit.maxDistance=dist*1.65
   reset(true)
 }
 function reset(now=false){
   orbit.autoRotate=false;orbit.enableDamping=false;orbit.update();orbit.enableDamping=true
   const end=new T.Vector3(...pool.target)
   const pos=start.clone().multiplyScalar(dist).add(end)
   tween=null
   if(now||motion.matches){cam.position.copy(pos);orbit.target.copy(end);orbit.update()}
   else {
     const from=new T.Spherical().setFromVector3(cam.position.clone().sub(orbit.target))
     const to=new T.Spherical().setFromVector3(pos.sub(end))
     to.theta=from.theta+Math.atan2(Math.sin(to.theta-from.theta),Math.cos(to.theta-from.theta))
     tween={t:performance.now(),from,to,a:orbit.target.clone(),b:end}
   }
   until=performance.now()+5000;dirty=true
 }
 orbit.addEventListener('change',()=>dirty=true)
 orbit.addEventListener('start',()=>{held=true;tween=null;orbit.autoRotate=false})
 orbit.addEventListener('end',()=>{held=false;until=performance.now()+4800})
 box.querySelector('button').onclick=()=>reset()
 const labels=pool.labels
 const svg=box.querySelector('svg')
 const items=labels.map(([depth,x,z,title],i)=>{
   let label=document.createElement('div')
   label.innerHTML=depth+' <i>m</i><small>'+title+'</small>'
   box.querySelector('article').append(label)
   let path=document.createElementNS(svg.namespaceURI,'path')
   path.setAttribute('stroke','#81dfff99');path.setAttribute('fill','none')
   svg.append(path)
   return {label,path,anchor:new T.Vector3(x,-depth,z),i}
 })
 function annotate(){
   const mobile=W<700 || H<560
   for(const item of items){
    let q=item.anchor.clone().project(cam)
    item.x=(q.x+1)*W/2;item.y=(1-q.y)*H/2
    item.left=item.x<W*.5
   }
   for(const left of [true,false]){
    let prev=mobile?100:Math.min(156,H*.24)
    const side=items.filter(i=>i.left===left).sort((a,b)=>a.y-b.y)
    side.forEach(({label,path,x,y,i},j)=>{
     if(x<0||x>W||y<0||y>H){label.hidden=true;path.style.display='none';return}
     label.hidden=false;path.style.display=''
     const gap=mobile?24:36
     let ty=Math.max(prev,Math.min(y-(mobile&&i<2?64:0),H-(mobile?95:118)-gap*(side.length-j-1)))
     prev=ty+gap
     let tx=left?Math.max(label.offsetWidth+12,Math.min(x-28,W*(mobile?.133:.203))):Math.min(W-label.offsetWidth-12,Math.max(x+28,W*(mobile?.876:.797)))
     label.style.top=ty+'px';label.style.left=(left?tx-label.offsetWidth:tx)+'px'
     tx+=left?6:-6
     path.setAttribute('d',`M${tx} ${ty}H${tx+(x-tx)*.64}L${x} ${y}m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`)
    })
   }
 }
 function frame(t){
   raf=requestAnimationFrame(frame)
   const dt=Math.min(.075,(t-last)/1000);last=t
   if(tween){
    dirty=true
    let s=Math.min(1,(t-tween.t)/600);s=s*s*(3-2*s)
    orbit.target.lerpVectors(tween.a,tween.b,s)
    const mix=k=>T.MathUtils.lerp(tween.from[k],tween.to[k],s)
    cam.position.setFromSphericalCoords(mix('radius'),mix('phi'),mix('theta')).add(orbit.target)
    if(s>=1)tween=null
   }
   orbit.autoRotate=!motion.matches&&!held&&t>until
   orbit.update(dt)
   if(!dirty)return
   dirty=false;gpu.render(scene,cam);annotate()
 }
 function sync(){cancelAnimationFrame(raf);if(!document.hidden&&visible)raf=requestAnimationFrame(frame)}
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()})
 observer.observe(box)
 document.addEventListener('visibilitychange',sync)
 addEventListener('resize',resize)
 release=()=>{
   observer.disconnect()
   document.removeEventListener('visibilitychange',sync)
   removeEventListener('resize',resize)
   cancelAnimationFrame(raf)
   orbit.dispose()
   box.querySelector('button').onclick=null
   disposeScene(scene)
   gpu.renderLists.dispose()
   gpu.clear()
   canvas.remove()
   svg.replaceChildren()
   box.querySelector('article').replaceChildren()
   release=null
 }
 resize();status.hidden=true;sync()
 }catch{
   if(controller.signal.aborted)return
   controller.abort()
   release?.()
   box.classList.add('static')
   const image=new Image()
   image.src=pool.poster
   image.alt=pool.name+' 수심별 단면도'
   status.textContent='3D를 불러올 수 없어 단면도를 표시합니다.'
   status.append(image)
 }
}
picker.addEventListener('change',()=>{location.hash=picker.value})
addEventListener('hashchange',build)
addEventListener('pagehide',e=>{
 if(!e.persisted){loading?.abort();release?.();gpu?.dispose()}
})
build()
