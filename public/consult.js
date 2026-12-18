(() => {
  const dialog = document.createElement('template')
  dialog.innerHTML = `<dialog id="consult-dialog" aria-label="강습 상담 선택">
    <form method="dialog"><button aria-label="상담 안내 닫기" autofocus>×</button></form>
    <a href="https://pf.kakao.com/_jPddn" target="_blank" rel="noopener noreferrer">
      <img src="/4125.png" alt="디오션51 카카오톡 상담 QR 코드. 전화 010-7128-8253, 상담 가능 시간 06시부터 24시까지" width="860" height="860" loading="lazy">
    </a>
    <div class="consult-links">
      <a href="tel:01071288253">전화 상담</a>
      <a href="https://pf.kakao.com/_jPddn" target="_blank" rel="noopener noreferrer">카카오톡 채널 상담</a>
    </div>
  </dialog>`
  const consultation = dialog.content.firstElementChild
  document.body.append(consultation)
  document.addEventListener('click', event => {
    if (event.target === consultation) consultation.close()
    if (!event.target.closest('[aria-controls="consult-dialog"]') || !consultation.showModal) return
    event.preventDefault()
    consultation.showModal()
  })
})()
