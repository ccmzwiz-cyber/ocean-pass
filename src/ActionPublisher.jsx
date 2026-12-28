import {useEffect,useRef,useState} from 'react'
import {supabase} from './lib/supabase'
import {compress} from './lib/compress'

const videoTypes = ['video/mp4','video/webm']
const photoLimit = 20

function toBlob(url) {
  const [head,body] = url.split(',')
  const bytes = Uint8Array.from(atob(body),c=>c.charCodeAt(0))
  return new Blob([bytes],{type:head.slice(5,head.indexOf(';'))})
}

function youtube(value) {
  const url = new URL(value)
  const host = url.hostname.replace(/^(www|m)\./,'')
  const code = host==='youtu.be' ? url.pathname.slice(1) : host==='youtube.com' &&
    (url.pathname==='/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1])
  if (url.protocol!=='https:' || !/^[\w-]{11}$/.test(code)) throw Error()
  return code
}

async function publish(row, blob) {
  if (blob) {
    row.object_path = crypto.randomUUID()+'.'+blob.type.split('/')[1].replace('jpeg','jpg')
    const {error} = await supabase.storage.from('o51-action').upload(row.object_path,blob,{contentType:blob.type})
    if (error) throw error
  }
  const {error} = await supabase.from('o51_action').insert(row)
  if (!error) return
  // 게시되지 않은 파일은 저장소에 남기지 않는다.
  if (blob) await supabase.storage.from('o51-action').remove([row.object_path])
  throw error
}

// review: 수강 후기 페이지. 모든 게시물을 '후기'로 분류한다.
export default function ActionPublisher({onPublished,review=false}) {
  const [busy,lock] = useState(false)
  const [type,select] = useState('사진')
  const [message,set] = useState('')
  const [photos,setPhotos] = useState([])
  const [over,setOver] = useState(false)
  const [preview,setPreview] = useState('')
  const urls = useRef(new Set())
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview)},[preview])
  useEffect(()=>{
    const all = urls.current
    return ()=>all.forEach(url=>URL.revokeObjectURL(url))
  },[])
  function addPhotos(files) {
    const images = [...files].filter(file=>file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name))
    const room = photoLimit-photos.length
    set(images.length<files.length ? '사진 파일만 담았습니다. 영상은 종류를 바꿔 올려 주세요.' :
      images.length>room ? '한 번에 '+photoLimit+'장까지 올릴 수 있습니다.' : '')
    setPhotos([...photos,...images.slice(0,room).map(file=>{
      const url = URL.createObjectURL(file)
      urls.current.add(url)
      return {id:crypto.randomUUID(),file,url}
    })])
  }
  function drop(e) {
    e.preventDefault()
    setOver(false)
    if (!busy) addPhotos(e.dataTransfer.files)
  }
  function change(next) {
    select(next)
    setPreview('')
    setPhotos([])
    set('')
  }
  function previewFile(e) {
    const file=e.target.files[0]
    setPreview('')
    set('')
    if (!file) return
    if (file.size>20*1024*1024 || !videoTypes.includes(file.type)) {
      e.target.value=''
      return set('20MB 이하 MP4 또는 WebM을 선택하세요. 긴 영상은 YouTube 링크로 올려 주세요.')
    }
    setPreview(URL.createObjectURL(file))
  }
  async function postPhotos(title) {
    // 최근 게시물이 앞에 오므로 뒤에서부터 올려 고른 순서를 지킨다.
    const failed = []
    let reason = ''
    for (const [index,photo] of [...photos].reverse().entries()) {
      set('사진 올리는 중… '+(index+1)+' / '+photos.length)
      try {
        let blob
        try { blob = toBlob(await compress(photo.file,{max:2400000})) } catch (error) { reason = error.message; throw error }
        await publish({title,category:review ? '후기' : '사진'},blob)
      } catch { failed.unshift(photo) }
    }
    const done = photos.length-failed.length
    setPhotos(failed)
    if (done) onPublished?.()
    set(!failed.length ? done+'장을 게시했습니다.' :
      (done ? done+'장을 게시했고 ' : '')+failed.length+'장은 올리지 못했습니다. '+(reason || '게시 권한과 네트워크를 확인하고 다시 눌러 주세요.'))
    return !failed.length
  }
  async function post(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const {title='',file,url} = Object.fromEntries(new FormData(form))
    if (type==='사진' && !photos.length) return set('올릴 사진을 선택하세요.')
    lock(true)
    set('게시 중…')
    try {
      if (type==='사진') {
        if (await postPhotos(title.trim())) form.reset()
        return
      }
      const row = {title:title.trim(),category:review ? '후기' : '영상'}
      if (type==='YouTube') row.youtube_id = youtube(url)
      else if (file.size>20*1024*1024 || !videoTypes.includes(file.type)) return set('20MB 이하 MP4 또는 WebM을 선택하세요.')
      await publish(row,type==='YouTube' ? null : file)
      form.reset()
      setPreview('')
      set(review ? '수강 후기에 게시했습니다.' : '공식 홈페이지에 게시했습니다.')
      onPublished?.()
    } catch {
      set(type==='YouTube' ? 'YouTube 주소와 게시 권한을 확인하세요.' : '업로드하지 못했습니다. 게시 권한과 네트워크를 확인하세요.')
    } finally {lock(false)}
  }
  return <details className="pass-settings"><summary>{review ? '수강 후기 사진 · 영상 올리기 (관리자)' : 'IN ACTION · 현장 소식 게시'}</summary>
    <form onSubmit={post}>
      <fieldset disabled={busy}>
        <select aria-label="미디어 종류" value={type} onChange={e=>change(e.target.value)}>
          <option value="사진">사진</option><option value="영상">영상 파일</option><option>YouTube</option>
        </select>
        {type==='사진' ? <>
          <label className={'photo-drop'+(over ? ' over' : '')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={drop}>
            <b>사진 선택</b> 여러 장을 한 번에 고르거나 여기로 끌어다 놓으세요.
            <small>JPG · PNG · HEIC 등 한 장 60MB 이하 · 자동 최적화</small>
            <input type="file" multiple accept="image/*" onChange={e=>{addPhotos([...e.target.files]);e.target.value=''}}/>
          </label>
          {photos.length>0 && <div className="photo-picks">
            {photos.map((photo,index)=><div key={photo.id}><img src={photo.url} alt={'올릴 사진 '+(index+1)}/>
              <button type="button" aria-label={'사진 '+(index+1)+' 빼기'} onClick={()=>setPhotos(photos.filter(item=>item!==photo))}>×</button></div>)}
          </div>}
        </> : type==='YouTube' ? <input type="url" name="url" required placeholder="YouTube 링크" aria-label="YouTube 링크"/> :
          <label>MP4 · WebM 20MB 이하
            <input key={type} onChange={previewFile} type="file" name="file" required accept={videoTypes.join()}/></label>}
        {preview && <div><video src={preview} controls playsInline muted aria-label="게시 전 영상 미리보기" style={{width:'100%',maxHeight:300}}/>
          <p>미리보기입니다. 공개 게시를 눌러야 업로드됩니다.</p></div>}
        <input name="title" placeholder="제목 (선택 · 비워 두어도 됩니다)" aria-label="게시물 제목" maxLength={90}/>
        <button type="submit">{type==='사진' && photos.length ? photos.length+'장 ' : ''}홈페이지에 공개 게시</button>
      </fieldset>
    </form>
    <p role="status">{message}</p>
  </details>
}
