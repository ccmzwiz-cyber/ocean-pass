export const website = 'https://ocean-51.com'
export const portal = 'https://pass.ocean-51.com'
export const sessionKey = url => 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'

export function owner(value) {
  try { return JSON.parse(value)?.user?.id || null } catch { return null }
}

// iPhone 브라우저(WebKit)는 다른 주소에 삽입된 화면의 localStorage를 분리한다.
// 홈페이지와 포털이 한 로그인을 쓰도록 세션을 ocean-51.com 공용 쿠키에 둔다.
// 각 주소의 localStorage는 쿠키가 만료됐을 때만 쓰는 사본이다.
const flag = 'o51_auth'
const size = 3000
const maxAge = 34560000
const scope = '; domain=ocean-51.com; path=/; SameSite=Lax; Secure; max-age='

const encode = text => {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
const decode = text => new TextDecoder().decode(
  Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0)))

function cookies() {
  return new Map(document.cookie.split('; ').filter(Boolean).map(pair => {
    const at = pair.indexOf('=')
    return [pair.slice(0,at), pair.slice(at+1)]
  }))
}

function readCookie(key) {
  const jar = cookies()
  const count = Number(jar.get(key+'.n'))
  if (!count) return null
  let text = ''
  for (let i=0; i<count; i++) {
    const part = jar.get(key+'.'+i)
    if (!part) return null
    text += part
  }
  try {
    const value = decode(text)
    return owner(value) ? value : null
  } catch { return null }
}

function clearCookie(key) {
  for (const name of cookies().keys()) {
    if (name.startsWith(key+'.')) document.cookie = name + '=' + scope + 0
  }
}

function writeCookie(key, value) {
  const text = encode(value)
  const count = Math.ceil(text.length / size)
  clearCookie(key)
  for (let i=0; i<count; i++) document.cookie = key+'.'+i+'='+text.slice(i*size,(i+1)*size)+scope+maxAge
  document.cookie = key+'.n='+count+scope+maxAge
  document.cookie = flag+'=1'+scope+maxAge
}

const local = {
  get(name) { try { return localStorage.getItem(name) } catch { return null } },
  set(name, value) { try { localStorage.setItem(name,value) } catch { /* Storage disabled. */ } },
  remove(name) { try { localStorage.removeItem(name) } catch { /* Storage disabled. */ } }
}

export function sharedStorage(key) {
  return {
    getItem(name) {
      if (name !== key) return local.get(name)
      const value = readCookie(key)
      if (value) {
        if (local.get(key) !== value) local.set(key,value)
        return value
      }
      // 어느 한쪽에서 로그아웃했다면 남은 사본으로 되살리지 않는다.
      if (cookies().get(flag) === '0') {
        local.remove(key)
        return null
      }
      const saved = local.get(key)
      if (!owner(saved)) return null
      writeCookie(key,saved)
      return saved
    },
    setItem(name, value) {
      if (name !== key) return local.set(name,value)
      local.set(key,value)
      if (owner(value)) writeCookie(key,value)
    },
    removeItem(name) {
      if (name !== key) return local.remove(name)
      local.remove(key)
      clearCookie(key)
      document.cookie = flag+'=0'+scope+maxAge
    }
  }
}

// 다른 주소나 탭에서 계정이 바뀐 뒤 돌아오면 화면을 새로 맞춘다.
export function watchAccount(storage, key, changed) {
  let current = owner(storage.getItem(key))
  const check = () => {
    if (document.hidden) return
    const next = owner(storage.getItem(key))
    if (next !== current) {
      current = next
      changed()
    }
  }
  document.addEventListener('visibilitychange',check)
  window.addEventListener('pageshow',event => { if (event.persisted) check() })
  window.addEventListener('focus',check)
  return id => { current = id }
}
