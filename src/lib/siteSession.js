export const website = 'https://ocean-51.com'
export const portal = 'https://pass.ocean-51.com'
export const sessionKey = url => 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'

export function owner(value) {
  try { return JSON.parse(value)?.user?.id || null } catch { return null }
}

// Keep one refresh-token store in the portal origin. Only the exact website
// can access the dedicated frame, and only for this project's session.
export function servePortalStorage(key) {
  if (location.origin !== portal || window.parent === window) return
  window.addEventListener('message', event => {
    if (event.origin !== website || event.source !== window.parent || !event.ports[0]) return
    const reply = event.ports[0]
    try {
      const {operation, value} = event.data
      if (operation === 'write' && typeof value === 'string' && owner(value)) {
        localStorage.setItem(key, value)
      } else if (operation === 'migrate' && typeof value === 'string' && owner(value)) {
        if (!localStorage.getItem(key)) localStorage.setItem(key,value)
      } else if (operation === 'remove') {
        localStorage.removeItem(key)
      } else if (operation !== 'read') throw new Error()
      reply.postMessage({ok:true, value:operation === 'read' ? localStorage.getItem(key) : null})
    } catch { reply.postMessage({ok:false}) }
    reply.close()
  })
  window.addEventListener('storage', event => {
    if (event.key === key && owner(event.newValue) !== owner(event.oldValue)) {
      window.parent.postMessage('portal-account-changed', website)
    }
  })
}

export function portalStorage(key) {
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.title = '오션패스 계정 연결'
  frame.referrerPolicy = 'no-referrer'
  frame.src = portal + '/portal-session.html'
  const ready = new Promise(resolve => {
    frame.onload = () => resolve(true)
    frame.onerror = () => resolve(false)
    setTimeout(()=>resolve(false),10000)
  })
  document.body.append(frame)
  window.addEventListener('message',event => {
    if (event.origin === portal && event.source === frame.contentWindow &&
        event.data === 'portal-account-changed') location.reload()
  })
  async function request(operation, value) {
    if (!await ready) throw new Error('Portal unavailable')
    return new Promise((resolve,reject)=>{
      const {port1,port2}=new MessageChannel()
      const timer=setTimeout(()=>finish(null),5000)
      function finish(result) {
        clearTimeout(timer)
        port1.close()
        if (result?.ok) resolve(result.value)
        else reject(new Error('Portal storage unavailable'))
      }
      port1.onmessage = event => finish(event.data)
      frame.contentWindow.postMessage({operation,value},portal,[port2])
    })
  }

  // Migrate the pre-update website login once. Never overwrite a portal login.
  const initial = (async()=>{
    const previous = localStorage.getItem(key)
    if (!previous) return
    if (owner(previous)) await request('migrate',previous)
    localStorage.removeItem(key)
  })()
  return {
    async getItem(name) {
      if (name !== key) return localStorage.getItem(name)
      await initial
      return request('read')
    },
    async setItem(name, value) {
      if (name !== key) return localStorage.setItem(name,value)
      await initial
      await request('write',value)
    },
    async removeItem(name) {
      if (name !== key) return localStorage.removeItem(name)
      await initial
      await request('remove')
    }
  }
}
