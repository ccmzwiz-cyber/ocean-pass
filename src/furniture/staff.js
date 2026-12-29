// 관리자 코드는 로그인한 적이 있는 기기에서만 불러온다. 바이어 화면은 가볍게 유지한다.
export async function staff(page) {
  const button = document.getElementById('staff')
  const begin = login => import('./admin').then(m => m.start(page, login))
  button.addEventListener('click', () => begin(true))
  if (/(^|; )o51_auth=1/.test(document.cookie)) await begin(false).catch(() => {})
}
