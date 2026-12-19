import {createRoot} from 'react-dom/client'
import AuthPanel from './AuthPanel'
import ActionPublisher from './ActionPublisher'
import './ocean.css'
import './sitePanels.css'

// The public site uses the GIS popup callback and stays on this document.
const prepareGoogle = () => () => {}

export function openLogin() {
  const dialog = document.createElement('dialog')
  dialog.className = 'site-auth'
  dialog.setAttribute('aria-label','디오션51 로그인 및 회원가입')
  document.body.append(dialog)
  const root = createRoot(dialog)
  root.render(<>
    <button type="button" className="site-close" aria-label="로그인 창 닫기" onClick={()=>dialog.close()}>×</button>
    <AuthPanel site prepareGoogle={prepareGoogle}/>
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

export function mountPublisher(container) {
  const root = createRoot(container)
  root.render(<ActionPublisher onPublished={()=>container.dispatchEvent(new Event('published'))}/>)
  return () => root.unmount()
}
