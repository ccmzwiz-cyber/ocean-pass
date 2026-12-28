import Nickname from './SiteNickname'
import {createRoot} from 'react-dom/client'
import AuthPanel from './AuthPanel'
import ActionPublisher from './ActionPublisher'
import './ocean.css'
import './sitePanels.css'

// The public site uses the GIS popup callback and stays on this document.
const prepareGoogle = () => () => {}

function openDialog(label, content) {
  const dialog = document.createElement('dialog')
  dialog.className = 'site-auth'
  dialog.setAttribute('aria-label',label)
  document.body.append(dialog)
  const root = createRoot(dialog)
  root.render(<>
    <button type="button" className="site-close" aria-label={label + " 닫기"} onClick={()=>dialog.close()}>×</button>
    {content}
  </>)
  dialog.onclick = event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  }
  dialog.onclose = () => {
    root.unmount()
    dialog.remove()
  }
  dialog.showModal()
  return dialog
}

export function openLogin() {
  return openDialog('디오션51 로그인 및 회원가입', <AuthPanel site prepareGoogle={prepareGoogle}/>)
}

export function openNickname(user,name,onSaved) {
  const done = value => { onSaved(value); dialog.close() }
  const dialog = openDialog('닉네임 설정', <Nickname user={user} name={name} done={done}/>)
  return dialog
}

export function mountPublisher(container) {
  const root = createRoot(container)
  root.render(<ActionPublisher review={container.dataset.feed==='review'} onPublished={()=>container.dispatchEvent(new Event('published'))}/>)
  return () => root.unmount()
}
