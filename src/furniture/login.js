import {supabase} from '../lib/supabase'

// 이미 로그인했으면 바로, 아니면 로그인 창을 띄우고 로그인한 뒤에 이어서 실행한다.
export async function signed(next) {
  const {data:{session}} = await supabase.auth.getSession()
  if (session) return next(session.user)
  const {openLogin} = await import('../sitePanels.jsx')
  const dialog = openLogin()
  const {data:{subscription}} = supabase.auth.onAuthStateChange((event, now) => {
    if (event !== 'SIGNED_IN' || !now) return
    subscription.unsubscribe()
    setTimeout(() => { dialog.close(); next(now.user) }, 0)
  })
  dialog.addEventListener('close', () => setTimeout(() => subscription.unsubscribe(), 50))
}
