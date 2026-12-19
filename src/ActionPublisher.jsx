import {useEffect,useState} from 'react'
import {supabase} from './lib/supabase'
import {compress} from './lib/compress'

function webpBlob(url) {
  const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
  return new Blob([bytes],{type:'image/webp'})
}

function youtube(value) {
  const url = new URL(value)
  const host = url.hostname.replace(/^(www|m)\./,'')
  const code = host==='youtu.be' ? url.pathname.slice(1) : host==='youtube.com' &&
    (url.pathname==='/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1])
  if (url.protocol!=='https:' || !/^[\w-]{11}$/.test(code)) throw Error()
  return code
}

export default function ActionPublisher({onPublished}) {
  const [busy,lock] = useState(false)
  const [type,select] = useState('투어')
  const [message,set] = useState('')
  const [preview,setPreview] = useState('')
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview)},[preview])
  function previewFile(e) {
    const file=e.target.files[0]
    setPreview('')
    set('')
    if (type!=='영상' || !file) return
    if (file.size>20*1024*1024 || !['video/mp4','video/webm'].includes(file.type)) {
      e.target.value=''
      return set('20MB 이하 MP4 또는 WebM을 선택하세요.')
    }
    setPreview(URL.createObjectURL(file))
  }
  async function post(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const {title,file,url} = Object.fromEntries(new FormData(form))
    if (!title.trim()) return set('제목을 입력하세요.')
    const row = {title:title.trim(),category:type==='YouTube'?'영상':type}
    lock(true)
    set('게시 중…')
    try {
      if (url) row.youtube_id = youtube(url)
      else {
        const video = type==='영상'
        if (video && (file.size>20*1024*1024 || !['video/mp4','video/webm'].includes(file.type))) return set('20MB 이하 MP4 또는 WebM을 선택하세요.')
        const blob = video ? file : webpBlob(await compress(file))
        row.object_path = crypto.randomUUID()+'.'+blob.type.split('/')[1]
        const {error} = await supabase.storage.from('o51-action').upload(row.object_path,blob)
        if (error) throw error
      }
      const {error} = await supabase.from('o51_action').insert(row)
      if (error) throw error
      form.reset()
      setPreview('')
      select('투어')
      set('공식 홈페이지에 게시했습니다.')
      onPublished?.()
    } catch {
      set(url ? 'YouTube 주소와 게시 권한을 확인하세요.' : '파일 형식, 크기와 게시 권한을 확인하세요.')
    } finally {lock(false)}
  }
  return <details className="pass-settings"><summary>IN ACTION · 현장 소식 게시</summary>
    <form onSubmit={post}>
      <fieldset disabled={busy}>
        <select aria-label="미디어 종류" value={type} onChange={e=>{select(e.target.value);setPreview('');set('')}}>
          <option value="투어">투어 사진</option><option value="강습">강습 사진</option><option value="영상">영상 파일</option><option>YouTube</option>
        </select>
        <input name="title" placeholder="게시물 제목" aria-label="게시물 제목" maxLength={90} required/>
        {type==='YouTube' ? <input type="url" name="url" required placeholder="YouTube 링크" aria-label="YouTube 링크"/> :
        <label>{type==='영상'?'MP4 · WebM 20MB 이하':'JPG · PNG · WebP 8MB 이하'}
          <input key={type} onChange={previewFile} type="file" name="file" required accept={type==='영상'?'video/mp4,video/webm':'image/jpeg,image/png,image/webp'}/></label>}
        {preview && <div><video src={preview} controls playsInline muted aria-label="게시 전 영상 미리보기" style={{width:'100%',maxHeight:300}}/>
          <p>미리보기입니다. 공개 게시를 눌러야 업로드됩니다.</p></div>}
        <button>홈페이지에 공개 게시</button>
      </fieldset>
    </form>
    <p role="status">{message}</p>
  </details>
}
