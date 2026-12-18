import {useState} from 'react'
import {invoke} from './lib/push'

export default function PushSettings() {
  const [status,set]=useState(null)
  const [busy,lock]=useState(false)
  const [message,notify]=useState('')
  const supported='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  async function change(action,reminders) {
    if (!supported || busy) return
    lock(true)
    notify('')
    try {
      if (action==='enable' && await Notification.requestPermission()!=='granted') throw Error('기기 설정에서 OCEAN PASS 알림을 허용해 주세요.')
      await navigator.serviceWorker.register('/ocean-sw.js')
      const registration=await navigator.serviceWorker.ready
      let sub=await registration.pushManager.getSubscription()
      let created=false
      if (action==='enable' && !sub) {
        const key=status.publicKey.replaceAll('-','+').replaceAll('_','/')
        const applicationServerKey=Uint8Array.from(atob(key),c=>c.charCodeAt(0))
        sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey})
        created=true
      }
      try {
        const next=await invoke(action,sub,reminders)
        set(next)
        if (action==='disable') await sub?.unsubscribe()
        if (action==='test') notify('테스트 알림을 발송했습니다.')
      } catch (err) {
        if (created) await sub.unsubscribe()
        throw err
      }
    } catch (err) {
      notify(err instanceof DOMException?'기기의 알림 권한과 연결을 확인해 주세요.':err.message)
    } finally {lock(false)}
  }
  return <details className="pass-settings" onToggle={e=>{if(e.currentTarget.open) change('status')}}>
    <summary>푸시 알림 설정</summary>
    <p>iPhone은 iOS 16.4 이상에서 Safari 공유 메뉴의 ‘홈 화면에 추가’를 선택한 뒤 홈 화면에서 실행하세요.</p>
    {!supported ? <p>현재 환경은 웹 푸시를 지원하지 않습니다.</p> : status &&
      <fieldset disabled={busy}>
        {status.enabled ? <>
          <label><input type="checkbox" checked={status.reminders} onChange={e=>change('reminders',e.target.checked)}/> 강습 24시간 · 6시간 전 알림</label>
          <div><button onClick={()=>change('test')}>테스트 알림</button> <button onClick={()=>change('disable')}>이 기기 알림 끄기</button></div>
        </> : <button onClick={()=>change('enable')}>이 기기 알림 켜기</button>}
      </fieldset>}
    <p role="status">{busy?'처리 중…':message}</p>
  </details>
}
