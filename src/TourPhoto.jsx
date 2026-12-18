import {useEffect, useState} from 'react'
import {fetchTourPhoto} from './lib/ocean51Cloud'

async function compress(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8*1024*1024)
    throw new Error('8MB 이하 JPG, PNG 또는 WebP 사진을 선택하세요.')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1280/Math.max(image.width,image.height))
    canvas.width = Math.max(1, Math.round(image.width*scale))
    canvas.height = Math.max(1, Math.round(image.height*scale))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    for (const quality of [.84,.72,.56,.4]) {
      const src = canvas.toDataURL('image/webp',quality)
      if (src.startsWith('data:image/webp;base64,') && src.length <= 400000) return src
    }
    throw new Error('사진을 최적화하지 못했습니다. 더 작은 사진을 선택하세요.')
  } finally {
    image.close()
  }
}

export function TourPhoto({tour, preview}) {
  const [loaded,setLoaded] = useState()
  const id = tour?.id, version = tour?.version
  const photo = loaded && loaded.id === id && loaded.version === version ? loaded.src : undefined
  const remote = preview === undefined && tour?.hasPhoto
  useEffect(()=>{
    if (!remote) return
    let active = true
    const finish = src => { if (active) setLoaded({id,version,src}) }
    fetchTourPhoto(id).then(finish,()=>finish(null))
    return ()=>{active=false}
  },[remote,id,version])
  const src = remote ? photo : preview
  if (remote && !src) return <p role="status">{photo === null ? '사진을 불러올 수 없습니다.' : '사진 불러오는 중…'}</p>
  return src ? <img className="rounded-xl w-full max-h-80 object-contain bg-slate-950" alt={(tour?.title || '새 투어')+' 모집 사진'} src={src}/> : null
}

export function TourPhotoField({tour, draft, change}) {
  async function select(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value=''
    const pending = {src:draft.src,busy:true}
    change(pending)
    const finish = result => change(current=>current === pending ? result : current)
    try {
      const src = await compress(file)
      finish({src})
    } catch (error) {
      finish({src:draft.src,error:error instanceof DOMException ? '사진 파일을 확인하세요.' : error.message})
    }
  }
  return <div className="space-y-2 text-xs text-white">
    <label className="block">모집 사진 · JPG, PNG, WebP 최대 8MB
      <input className="block w-full my-1" type="file" accept="image/jpeg,image/png,image/webp" disabled={draft.busy} onChange={select}/>
    </label>
    <TourPhoto tour={tour} preview={draft.src}/>
    {(draft.src || (draft.src===undefined && tour?.hasPhoto)) &&
      <button type="button" disabled={draft.busy} className="text-rose-200" onClick={()=>change({src:null})}>사진 삭제</button>}
    <p role="status">{draft.busy ? '사진 최적화 중…' : draft.error || (draft.src!==undefined && '게시 또는 저장 시 사진 변경이 반영됩니다.')}</p>
  </div>
}
