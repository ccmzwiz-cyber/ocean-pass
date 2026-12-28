import {useEffect, useRef, useState} from 'react'
import {
  createGoogleNonce, googleClientId, loadGoogleIdentity, needsGoogleRedirect,
  saveGoogleChallenge, signInWithGoogleCredential
} from './lib/googleIdentity'

export default function GoogleSignIn({disabled, prepare, onPending, popupOnly=false}) {
  const target = useRef(null)
  const isDisabled = useRef(disabled)
  const requiresRedirect = !popupOnly && needsGoogleRedirect(window.navigator)
  const [redirect, setRedirect] = useState(requiresRedirect)
  const [attempt, retry] = useState(0)
  const [status, setStatus] = useState('loading')
  useEffect(() => { isDisabled.current = disabled }, [disabled])

  useEffect(() => {
    const container = target.current
    let active = true
    let used = false
    let observer
    async function renderGoogleButton() {
      const [identity, {nonce, hashedNonce}] = await Promise.all([loadGoogleIdentity(), createGoogleNonce()])
      if (!active) return
      if (redirect) {
        // Verify tab storage is available before presenting the iOS button.
        saveGoogleChallenge(nonce)
      }
      identity.initialize({
        client_id: googleClientId,
        nonce: hashedNonce,
        auto_select: false,
        ...(redirect ? {
          ux_mode: 'redirect', login_uri: window.location.origin + '/api/google-redirect'
        } : {
          ux_mode: 'popup', use_fedcm_for_button: import.meta.env.VITE_GOOGLE_FEDCM === 'on',
          callback: async ({credential}) => {
            if (!active || used || isDisabled.current) return
            used = true
            onPending(true)
            setStatus('signing-in')
            const clearReturn = prepare()
            try {
              await signInWithGoogleCredential(credential, nonce)
              // 회원 화면으로 바뀌는 동안 '확인 중' 상태를 유지한다.
              setTimeout(() => { if (active) onPending(false) }, 4000)
            } catch {
              clearReturn()
              if (active) {
                setStatus('failed')
                onPending(false)
              }
            }
          }
        })
      })

      let lastWidth
      const draw = () => {
        const width = Math.min(400, Math.floor(container.clientWidth || 220))
        // 스크롤바가 생기는 정도의 폭 변화로 버튼을 다시 그리지 않는다.
        if (used || Math.abs(width - lastWidth) < 24) return
        lastWidth = width
        container.replaceChildren()
        identity.renderButton(container, {
          type: 'standard', text: 'continue_with', theme: 'outline', size: 'large',
          logo_alignment: 'left', locale: 'ko', width,
          ...(redirect && {click_listener: () => {
            prepare()
            saveGoogleChallenge(nonce)
          }})
        })
      }
      draw()
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(draw)
        observer.observe(container)
      }
      // Google 버튼(iframe)이 다 그려진 뒤에 보여줘야 깜빡이지 않는다.
      const frame = container.querySelector('iframe')
      if (frame) await new Promise(resolve => {
        frame.addEventListener('load', () => setTimeout(resolve, 120), {once:true})
        setTimeout(resolve, 1800)
      })
      if (active) setStatus(current => current === 'loading' ? 'ready' : current)
    }

    renderGoogleButton().catch(() => { if (active) setStatus('unavailable') })
    return () => {
      active = false
      observer?.disconnect()
      container.replaceChildren()
    }
  }, [attempt, onPending, prepare, redirect])

  const failed = status === 'failed' || status === 'unavailable'
  // 버튼 자리와 아래 한 줄은 높이를 고정해 상태가 바뀌어도 화면이 밀리지 않는다.
  return <div className="google-sign-in" data-status={status} aria-busy={status === 'loading' || status === 'signing-in'}>
    <div className="google-slot" hidden={failed}>
      <div ref={target} inert={disabled || status !== 'ready'}/>
    </div>
    {failed && <>
      <p role="status">Google 로그인에 실패했습니다. 다시 시도하거나 이메일로 로그인해 주세요.</p>
      <button type="button" className="google-retry" onClick={() => {
        setStatus('loading')
        retry(attempt + 1)
      }}>Google 로그인 다시 시도</button>
    </>}
    {!failed && <div className="google-below">
      {status === 'signing-in' ? <p role="status">Google 계정을 확인하는 중입니다.</p> :
        !popupOnly && !requiresRedirect && <button type="button" className="google-alternative" disabled={disabled || status !== 'ready'} onClick={() => {
          setStatus('loading')
          setRedirect(!redirect)
        }}>{redirect ? '팝업으로 로그인' : '팝업이 열리지 않으면 같은 탭에서 로그인'}</button>}
    </div>}
  </div>
}
