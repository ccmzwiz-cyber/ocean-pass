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
            } catch {
              clearReturn()
              if (active) setStatus('failed')
            } finally {
              if (active) onPending(false)
            }
          }
        })
      })

      let lastWidth
      const draw = () => {
        const width = Math.min(400, Math.floor(container.clientWidth || 220))
        if (width === lastWidth || used) return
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
      setStatus('ready')
    }

    renderGoogleButton().catch(() => { if (active) setStatus('unavailable') })
    return () => {
      active = false
      observer?.disconnect()
      container.replaceChildren()
    }
  }, [attempt, onPending, prepare, redirect])

  const failed = status === 'failed' || status === 'unavailable'
  return <div className="google-sign-in" aria-busy={status === 'loading' || status === 'signing-in'}>
    <div ref={target} hidden={failed} inert={disabled || status !== 'ready'}/>
    {status === 'loading' && <p role="status">Google 로그인 버튼을 불러오는 중입니다.</p>}
    {status === 'signing-in' && <p role="status">Google 계정을 확인하는 중입니다.</p>}
    {failed && <>
      <p role="status">Google 로그인에 실패했습니다. 다시 시도하거나 이메일로 로그인해 주세요.</p>
      <button type="button" className="google-retry" onClick={() => {
        setStatus('loading')
        retry(attempt + 1)
      }}>Google 로그인 다시 시도</button>
    </>}
    {!popupOnly && !requiresRedirect && status === 'ready' && !disabled && (
      <button type="button" className="google-alternative" onClick={() => {
        setStatus('loading')
        setRedirect(!redirect)
      }}>{redirect ? '팝업으로 로그인' : '팝업이 열리지 않으면 같은 탭에서 로그인'}</button>
    )}
  </div>
}
