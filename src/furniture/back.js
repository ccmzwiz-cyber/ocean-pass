// 창(견적함, 사진 크게 보기, 로그인 등)이 열려 있을 때 뒤로 가기를 누르면 페이지를 떠나지 않고 창만 닫는다.
// 창을 열 때 방문 기록을 한 칸 쌓고, 창을 닫을 때 그 칸을 되돌린다.
const stack = []
let skip = 0, wait = 0
export function guardBack() {
  const native = HTMLDialogElement.prototype.showModal
  HTMLDialogElement.prototype.showModal = function () {
    native.call(this)
    // 창을 닫자마자 다음 창이 열리면 앞 창의 칸을 이어 쓴다.
    if (wait) { clearTimeout(wait); wait = 0 } else history.pushState({modal:true}, '')
    stack.push(this)
    this.addEventListener('close', () => {
      const i = stack.indexOf(this)
      if (i < 0) return
      stack.splice(i, 1)
      wait = setTimeout(() => { wait = 0; skip++; history.back() }, 60)
    }, {once:true})
  }
  window.addEventListener('popstate', () => {
    if (skip) { skip--; return }
    const top = stack.at(-1)
    if (!top) return
    // Esc와 같은 신호를 보내, 저장하지 않은 내용이 있으면 관리자 창이 막을 수 있게 한다.
    const free = top.dispatchEvent(new Event('cancel', {cancelable:true}))
    if (!free && top.open) return history.pushState({modal:true}, '')
    stack.pop()
    if (top.open) top.close()
  })
  // 창 안의 링크로 옮겨 갈 때는 쌓아 둔 칸을 새 주소로 바꿔, 뒤로 가기가 헛돌지 않게 한다.
  document.addEventListener('click', event => {
    const top = stack.at(-1), link = event.target.closest?.('a[href]')
    if (!top || !link || !top.contains(link) || link.target || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    stack.length = 0
    top.close()
    location.replace(link.href)
  }, true)
}
