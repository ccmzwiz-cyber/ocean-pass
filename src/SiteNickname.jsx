import {useState} from 'react'
import {ensureMemberCloud, saveNicknameCloud} from './lib/ocean51Cloud'

export default function Nickname({user,name,done}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function save(event) {
    event.preventDefault()
    const value = event.currentTarget.elements.nickname.value.trim()
    if (!value || value.length>16) return setError('1~16자로 입력해 주세요.')
    if (busy) return
    setBusy(true)
    try {
      await ensureMemberCloud(user)
      const saved = await saveNicknameCloud(user,value)
      done(saved.nickname)
    } catch { setError('저장하지 못했습니다. 로그인 상태를 확인해 주세요.') }
    finally { setBusy(false) }
  }
  return <form className="auth-panel" onSubmit={save}>
    <h2>닉네임 설정</h2>
    <p className="site-login-note">수강생 포털에서도 같은 닉네임을 사용합니다.</p>
    <fieldset disabled={busy}>
      <label>닉네임<input name="nickname" maxLength={16} defaultValue={name} required autoComplete="nickname"/></label>
      {error && <p role="alert">{error}</p>}
      <button className="auth-submit">{busy?'저장 중…':'저장하기'}</button>
    </fieldset>
  </form>
}
