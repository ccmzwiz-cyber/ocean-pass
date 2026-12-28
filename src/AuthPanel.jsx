import {useState} from 'react'
import {supabase} from './lib/supabase'
import {useGoogleIdentity} from './lib/googleIdentity'
import GoogleSignIn from './GoogleSignIn'

const returnTo='https://pass.ocean-51.com/'
const labels={login:'로그인',signup:'회원가입',forgot:'재설정 메일 받기',reset:'비밀번호 변경',resend:'인증 메일 재발송'}
const cooldown=new Map()

function failure(error) {
  if (error.code==='email_address_not_authorized' || error.code==='unexpected_failure') return '인증 메일을 발송하지 못했습니다. 잠시 후 다시 시도하거나 Google로 계속하세요.'
  if (error.status===429) return '요청이 많습니다. 잠시 후 다시 시도하세요.'
  if (error.code==='email_not_confirmed') return '먼저 이메일을 인증하세요. 아래에서 인증 메일을 다시 받을 수 있습니다.'
  if (error.code==='weak_password') return '더 안전한 비밀번호를 선택하세요.'
  if (error.code==='same_password') return '기존과 다른 비밀번호를 설정하세요.'
  if (error.code==='invalid_credentials') return '이메일 또는 비밀번호를 확인하세요. Google 가입자는 Google로 계속할 수 있습니다.'
  if (error.code==='otp_expired' || error.code==='session_not_found') return '인증 시간이 지났습니다. 메일을 다시 요청하세요.'
  return '요청을 처리하지 못했습니다. 네트워크와 입력 내용을 확인하고 다시 시도하세요.'
}

export default function AuthPanel({google,prepareGoogle,initial='login',finish,expired,googleError,site=false}) {
  const [mode,setMode]=useState(initial)
  const [busy,setBusy]=useState(false)
  const [googlePending,setGooglePending]=useState(false)
  const [show,toggle]=useState(false)
  const [email,setEmail]=useState('')
  const [message,setMessage]=useState(expired?'링크가 만료되었거나 이미 사용되었습니다. 인증 또는 비밀번호 재설정 메일을 다시 요청하세요.':'')
  const reset=mode==='reset', signup=mode==='signup', login=mode==='login'
  const password=login||signup||reset
  function change(next){
    setMode(next)
    toggle(false)
    setMessage('')
  }
  async function submit(e){
    e.preventDefault()
    if (busy || googlePending) return
    const values=new FormData(e.currentTarget)
    const address=email.trim()
    const secret=values.get('password')
    if ((signup||reset) && secret!==values.get('confirm')) return setMessage('비밀번호가 서로 다릅니다.')
    if (signup && !values.has('terms')) return setMessage('필수 약관을 확인하세요.')
    const key=login?'login':reset?'reset':'mail'
    const now=Date.now(), wait=(cooldown.get(key)||0)-now
    if (wait>0) return setMessage(Math.ceil(wait/1000)+'초 후 다시 시도해 주세요.')
    if (!supabase) return setMessage('인증 서버를 사용할 수 없습니다.')
    setBusy(true)
    setMessage('')
    let entering=false
    try {
      const auth=supabase.auth
      let result
      if(login) result=await auth.signInWithPassword({email:address,password:secret})
      if(signup) result=await auth.signUp({email:address,password:secret,options:{emailRedirectTo:returnTo,data:{terms_accepted_at:new Date().toISOString()}}})
      if(mode==='resend') result=await auth.resend({type:'signup',email:address,options:{emailRedirectTo:returnTo}})
      if(mode==='forgot') result=await auth.resetPasswordForEmail(address,{redirectTo:returnTo})
      if(reset) result=await auth.updateUser({password:secret})
      if(result.error) throw result.error
      if(reset) return finish()
      if(login) {
        // 회원 화면으로 바뀌는 동안 로그인 양식이 다시 켜지지 않게 한다.
        entering=true
        setTimeout(()=>setBusy(false),4000)
        return
      }
      cooldown.set(key,now+60000)
      if(mode==='forgot') setMessage('가입된 이메일이면 재설정 링크를 보냈습니다. 스팸함도 확인하세요.')
      else {
        setMode('resend')
        setMessage('인증이 필요한 주소라면 확인 메일을 보냈습니다. 인증 후 예약할 수 있습니다. 기존 회원은 원래 방식으로 로그인하세요.')
      }
    } catch(error) {
      cooldown.set(key,now+(error.status===429?60000:1800))
      setMessage(failure(error))
    } finally {if (!entering) setBusy(false)}
  }
  return <section className="auth-panel" aria-label="오션패스 계정">
    <div className="pass-brand"><img width="54" height="54" src="/pass-192.png" alt=""/>
      <div><strong>OCEAN PASS</strong><p>THE OCEAN 51</p></div>
    </div>
    {site && login && <p className="site-login-note">오션패스 계정으로 로그인하면 이 페이지에 머무릅니다.</p>}
    <form onSubmit={submit}>
      <fieldset disabled={busy || googlePending}>
        {!reset && <label>이메일<input type="email" autoComplete="username" required maxLength={254} placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {password && <div key={mode}>
          <label>{reset?'새 비밀번호':'비밀번호'}
            <span className="secret-field"><input type={show?'text':'password'} name="password" aria-label={reset?'새 비밀번호':'비밀번호'} required minLength={login?1:8} placeholder={login?'비밀번호 입력':'8자 이상'} autoComplete={login?'current-password':'new-password'}/>
              <button type="button" aria-pressed={show} onClick={()=>toggle(!show)}>{show?'숨기기':'표시'}</button></span>
          </label>
          {!login && <label>비밀번호 확인<input type={show?'text':'password'} name="confirm" minLength="8" required autoComplete="new-password"/></label>}
        </div>}
        {signup && <label className="agree"><input type="checkbox" name="terms" required/> <span>[필수] <a href="https://ocean-51.com/terms.html" target="_blank" rel="noreferrer">이용약관</a> 및 <a href="https://ocean-51.com/privacy-policy.html" target="_blank" rel="noreferrer">개인정보 처리방침</a>을 확인하고 동의합니다.</span></label>}
        {site && (signup || mode==='resend' || mode==='forgot') && <p>인증과 비밀번호 변경은 이메일 링크에서 완료한 뒤 홈페이지에서 로그인해 주세요.</p>}
        {message && <p role="status">{message}</p>}
        <button className="auth-submit" type="submit">{busy?'처리 중…':labels[mode]}</button>
        {!reset && <><div className="auth-actions">
          {Object.entries({login:'로그인',signup:'회원가입',forgot:'비밀번호 찾기',resend:'인증 메일 재발송'}).filter(([k])=>k!==mode).map(([k,title])=>
            <button key={k} type="button" onClick={()=>change(k)}>{title}</button>)}
        </div>
        {!useGoogleIdentity && google && <button className="auth-google" type="button" onClick={google}><span aria-hidden="true">G</span> Google로 계속하기</button>}</>}
      </fieldset>
    </form>
    {!reset && googleError && <p role="status">Google 로그인에 실패했습니다. 다시 시도해 주세요.</p>}
    {!reset && useGoogleIdentity && <GoogleSignIn popupOnly={site} disabled={busy || googlePending} prepare={prepareGoogle} onPending={setGooglePending}/>}
  </section>
}
