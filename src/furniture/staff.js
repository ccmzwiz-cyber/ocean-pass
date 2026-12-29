// 로그인한 적이 있는 기기에서만 관리자·바이어 코드를 불러온다. 처음 온 바이어의 화면은 가볍게 유지한다.
export async function staff(page) {
  const button = document.getElementById('staff')
  const begin = login => import('./admin').then(m => m.start(page, login))
  button.addEventListener('click', () => begin(true))
  if (/(^|; )o51_auth=1/.test(document.cookie)) {
    await Promise.all([begin(false).catch(() => {}), import('./trade').then(m => m.check(page)).catch(() => {})])
  }
}
export const askTrade = page => import('./trade').then(m => m.ask(page))
