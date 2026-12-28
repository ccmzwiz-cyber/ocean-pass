import {useEffect, useRef, useState} from 'react'

// 공식 홈페이지와 같은 상단과 메뉴. 스타일은 public/site-header.css를 함께 쓴다.
const site = 'https://ocean-51.com'
const groups = [
  {title:'WHY THE OCEAN 51?', note:'당신의 한계가 달라지는 순간', links:[
    ['/story.html','OUR STORY','디오션51 이야기'],['/philosophy.html','OUR PHILOSOPHY','우리의 교육 철학'],
    ['/people.html','OUR PEOPLE','대표 강사 소개'],['/vision.html','OUR VISION','우리가 향하는 바다']]},
  {title:'다이빙 코스 알아보기', links:[
    ['/aida.html','AIDA 소개'],['/padi.html','PADI 소개'],['/courses.html','다이빙 코스'],['/training.html','교육 시스템'],
    ['/locations.html','교육 장소'],['/reviews.html','수강 후기'],['/fees.html','강습 비용'],['/faq.html','첫 다이빙 가이드']]}
]

export default function PortalHeader({name, onLogin, onLogout, onNickname}) {
  const [open,setOpen] = useState(false)
  const [group,setGroup] = useState(0)
  const root = useRef(null)
  function toggle() {
    setOpen(!open)
    setGroup(0)
  }
  useEffect(() => {
    if (!open) return
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false) }
    const escape = event => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('click',outside)
    document.addEventListener('keydown',escape)
    return () => {
      document.removeEventListener('click',outside)
      document.removeEventListener('keydown',escape)
    }
  },[open])
  const pick = run => () => { setOpen(false); run() }
  return <header className="site-header" ref={root}>
    <div className="site-bar">
      <button className="menu" type="button" aria-expanded={open} aria-controls="sections" aria-label={open ? '메뉴 닫기' : '메뉴 열기'} onClick={toggle}><i/><i/></button>
      <a href={site+'/'} className="site-brand" aria-label="디오션51 홈페이지">THE OCEAN 51</a>
      <a className="portal" href={site+'/'}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m3 11 9-8 9 8v10h-6v-7H9v7H3Z"/></svg>
        <span>홈페이지<small>OFFICIAL SITE</small></span>
      </a>
      <nav id="sections" className={open ? 'open' : ''} aria-label="주 메뉴">
        <a href={site+'/'}>홈</a>
        {groups.map((item,index) => <details key={item.title} open className={'why-menu' + (group===index ? ' expanded' : '')}>
          <summary aria-expanded={group===index} onClick={event => { event.preventDefault(); setGroup(group===index ? -1 : index) }}>
            {item.title}{item.note && <small>{item.note}</small>}
          </summary>
          <div className="fold" inert={group!==index}><div>
            {item.links.map(([path,label,note]) => <a key={path} href={site+path}>{label} {note && <small>{note}</small>}</a>)}
          </div></div>
        </details>)}
        <a href={site+'/dive-tours.html'}>투어</a>
        <a href={site+'/in-action.html'}>IN ACTION</a>
        <a href={site+'/contact.html'}>CONTACT</a>
        <div className="site-account">
          {onLogout ? <>
            <button type="button" data-nickname onClick={pick(onNickname)}>{name || '닉네임 설정'}</button>
            <button type="button" onClick={pick(onLogout)}>로그아웃</button>
          </> : <button type="button" onClick={pick(onLogin)}>로그인</button>}
        </div>
      </nav>
    </div>
  </header>
}
