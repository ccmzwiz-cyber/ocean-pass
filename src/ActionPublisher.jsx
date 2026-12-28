import {useEffect,useState} from 'react'
import {supabase} from './lib/supabase'
import {compress} from './lib/compress'

const videoTypes = ['video/mp4','video/webm']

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

// review: 수강 후기 페이지. 모든 게시물을 '후기'로 분류한다.
export default function ActionPublisher({onPublished,review=false}) {
  const [busy,lock] = useState(false)
  const [type,select] = useState('사진')
  const [message,set] = useState('')
  const [preview,setPreview] = useState('')
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview)},[preview])
  function previewFile(e) {
    const file=e.target.files[0]
    setPreview('')
    set('')
    if (type!=='영상' || !file) return
    if (file.size>20*1024*1024 || !videoTypes.includes(file.type)) {
      e.target.value=''
      return set('20MB 이하 MP4 또는 WebM을 선택하세요. 긴 영상은 YouTube 링크로 올려 주세요.')
    }
    setPreview(URL.createObjectURL(file))
  }
  async function post(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const {title,file,url} = Object.fromEntries(new FormData(form))
    if (!title.trim()) return set('제목을 입력하세요.')
    const row = {title:title.trim(),category:review ? '후기' : type==='YouTube'?'영상':type}
    lock(true)
    set('게시 중…')
    try {
      if (url) row.youtube_id = youtube(url)
      else {
        const video = type==='영상'
        if (video && (file.size>20*1024*1024 || !videoTypes.includes(file.type))) return set('20MB 이하 MP4 또는 WebM을 선택하세요.')
        let blob = file
        if (!video) {
          try { blob = toBlob(await compress(file,{max:2400000})) } catch (error) { return set(error.message) }
        }
        row.object_path = crypto.randomUUID()+'.'+blob.type.split('/')[1].replace('jpeg','jpg')
        const {error} = await supabase.storage.from('o51-action').upload(row.object_path,blob,{contentType:blob.type})
        if (error) throw error
      }
      const {error} = await supabase.from('o51_action').insert(row)
      if (error) {
        // 게시되지 않은 파일은 저장소에 남기지 않는다.
        if (row.object_path) await supabase.storage.from('o51-action').remove([row.object_path])
        throw error
      }
      form.reset()
      setPreview('')
      select('사진')
      set(review ? '수강 후기에 게시했습니다.' : '공식 홈페이지에 게시했습니다.')
      onPublished?.()
    } catch (error) {
      if (review && error?.code==='23514') set('후기 게시용 DB 설정이 아직 적용되지 않았습니다. 적용 후 다시 올려 주세요.')
      else set(url ? 'YouTube 주소와 게시 권한을 확인하세요.' : '업로드하지 못했습니다. 게시 권한과 네트워크를 확인하세요.')
    } finally {lock(false)}
  }
  return <details className="pass-settings"><summary>{review ? '수강 후기 사진 · 영상 올리기 (관리자)' : 'IN ACTION · 현장 소식 게시'}</summary>
    <form onSubmit={post}>
      <fieldset disabled={busy}>
        <select aria-label="미디어 종류" value={type} onChange={e=>{select(e.target.value);setPreview('');set('')}}>
          <option value="사진">사진</option><option value="영상">영상 파일</option><option>YouTube</option>
        </select>
        <input name="title" placeholder="게시물 제목" aria-label="게시물 제목" maxLength={90} required/>
        {type==='YouTube' ? <input type="url" name="url" required placeholder="YouTube 링크" aria-label="YouTube 링크"/> :
        <label>{type==='영상'?'MP4 · WebM 20MB 이하':'JPG · PNG · HEIC 등 사진 60MB 이하 (자동 최적화)'}
          <input key={type} onChange={previewFile} type="file" name="file" required accept={type==='영상'?videoTypes.join():'image/*'}/></label>}
        {preview && <div><video src={preview} controls playsInline muted aria-label="게시 전 영상 미리보기" style={{width:'100%',maxHeight:300}}/>
          <p>미리보기입니다. 공개 게시를 눌러야 업로드됩니다.</p></div>}
        <button>홈페이지에 공개 게시</button>
      </fieldset>
    </form>
    <p role="status">{message}</p>
  </details>
}
