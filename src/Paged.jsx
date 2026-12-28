import {useState} from 'react'

// 목록이 size개를 넘으면 나눠 보여준다.
export default function Paged({items, size, label, children}) {
  const [page,setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length/size))
  const current = Math.min(page,pages)
  return <>
    {items.slice((current-1)*size, current*size).map(children)}
    {pages > 1 && <div className="pager" role="group" aria-label={label+' 페이지'}>
      <button type="button" aria-label="이전 페이지" disabled={current===1} onClick={()=>setPage(current-1)}>‹</button>
      <span aria-live="polite"><b>{current}</b> / {pages}</span>
      <button type="button" aria-label="다음 페이지" disabled={current===pages} onClick={()=>setPage(current+1)}>›</button>
    </div>}
  </>
}
