import {supabase} from './src/lib/supabase'

const button = document.querySelector('[data-site-login]')
const nickname = document.querySelector('[data-nickname]')
const publisher = document.getElementById('action-publisher')
let dialog, unmountPublisher, generation = 0
const panels = () => import('./src/sitePanels.jsx')

async function checkPublisher(version) {
  try {
    const {data, error} = await supabase.rpc('is_ocean51_admin')
    if (version !== generation) return
    if (error) throw error
    if (data !== true) return clearPublisher()
    const {mountPublisher} = await panels()
    if (version !== generation) return
    if (!unmountPublisher) {
      publisher.replaceChildren()
      unmountPublisher = mountPublisher(publisher)
    }
    publisher.hidden = false
  } catch {
    if (version !== generation) return
    clearPublisher()
    const retry = document.createElement('button')
    retry.className = 'button'
    retry.textContent = '계정 권한 다시 확인'
    retry.onclick = () => {
      clearPublisher()
      checkPublisher(++generation)
    }
    publisher.append(retry)
    publisher.hidden = false
  }
}

function clearPublisher() {
  unmountPublisher?.()
  unmountPublisher = null
  publisher.hidden = true
  publisher.replaceChildren()
}

let currentId, currentUser, nicknameDialog, currentName

function showNickname(name) {
  currentName = name || ''
  nickname.textContent = currentName || '닉네임 설정'
  nickname.title = name ? '닉네임 변경' : '닉네임 설정'
}

async function refreshNickname(id) {
  try {
    const {data,error} = await supabase.from('members').select('nickname').eq('auth_user_id',id).maybeSingle()
    if (!error && currentId === id) showNickname(data?.nickname)
  } catch { /* Keep nickname settings accessible if the read fails. */ }
}

export async function editNickname() {
  const id = currentId
  if (!id || nicknameDialog?.open) return
  const {openNickname} = await panels()
  if (id !== currentId) return
  nicknameDialog = openNickname(currentUser, currentName, name=>{
    if (currentId===id) showNickname(name)
  })
}

supabase?.auth.onAuthStateChange((event, session) => {
  const userId = session?.user?.email_confirmed_at ? session.user.id : null
  button.textContent = userId ? '로그아웃' : '로그인'
  button.toggleAttribute('data-logout', !!userId)
  if (userId) {
    button.removeAttribute('aria-haspopup')
    dialog?.close()
  } else button.setAttribute('aria-haspopup','dialog')
  currentUser = session?.user
  if (userId !== currentId) {
    currentId = userId
    nicknameDialog?.close()
    nickname.hidden = !userId
    showNickname('')
    if (userId) setTimeout(()=>{ if (currentId===userId) refreshNickname(userId) },0)
    if (publisher) clearPublisher()
  }
  if (!publisher) return
  const version = ++generation
  // Leave the Auth callback before starting an authenticated RPC.
  if (userId) setTimeout(() => {
    if (version === generation) checkPublisher(version)
  }, 0)
})

export async function handleAccount(logout) {
  if (!supabase) throw new Error('Auth unavailable')
  if (logout) {
    const {error} = await supabase.auth.signOut({scope:'local'})
    if (error) throw error
    return
  }
  const {openLogin} = await panels()
  if (!button.hasAttribute('data-logout') && !dialog?.open) dialog = openLogin()
}
