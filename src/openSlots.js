// 홈페이지의 "이번 주 남은 자리". 포털과 같은 공개 일정을 읽고, 신청자 정보는 받지 않는다.
export const parts = [['slot-1','1부','10:00'],['slot-2','2부','14:00'],['slot-3','3부','저녁']]
const minimumTaken = 3
const portal = 'https://pass.ocean-51.com/courses'

// 내일부터 7일. 한국 날짜를 기준으로 한다.
export function week(rows, now = new Date()) {
  const today = new Date(now.getTime() + 9 * 3600000)
  return Array.from({length:7}, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + index + 1))
    const key = date.toISOString().slice(0,10)
    const taken = new Set(rows.filter(row => row.day === key).map(row => row.slot))
    return {
      key,
      label:`${date.getUTCMonth() + 1}.${date.getUTCDate()}`,
      weekday:'일월화수목금토'[date.getUTCDay()],
      slots:parts.map(([id, part, time]) => ({id, part, time, open:!taken.has(id)}))
    }
  })
}

// 빈 일정만 늘어놓으면 오히려 역효과라 어느 정도 찬 주에만 보인다. 바로 신청할 자리가 없어도 숨긴다.
export function worthShowing(days) {
  const slots = days.flatMap(day => day.slots)
  return slots.filter(slot => !slot.open).length >= minimumTaken &&
    slots.some(slot => slot.open && slot.id !== 'slot-3')
}

export function render(section, days) {
  const left = days.flatMap(day => day.slots).filter(slot => slot.open && slot.id !== 'slot-3').length
  section.querySelector('.open-count').textContent = `내일부터 7일간 낮 강습 ${left}자리가 남아 있습니다.`
  section.querySelector('.open-days').replaceChildren(...days.map(day => {
    const item = document.createElement('li')
    const title = document.createElement('b')
    title.textContent = `${day.label} (${day.weekday})`
    item.append(title, ...day.slots.map(slot => {
      // 빈 자리를 누르면 포털이 같은 날짜와 시간을 고른 채로 열린다.
      const cell = document.createElement(slot.open ? 'a' : 'span')
      if (slot.open) {
        cell.href = `${portal}?day=${day.key}&slot=${slot.id}`
        cell.setAttribute('aria-label', `${day.label} ${day.weekday}요일 ${slot.part} ${slot.time} 신청하기`)
      }
      cell.className = slot.open ? 'open' : 'full'
      cell.textContent = `${slot.part} ${slot.time} `
      const state = document.createElement('em')
      state.textContent = !slot.open ? '마감' : slot.id === 'slot-3' ? '상담' : '가능'
      cell.append(state)
      return cell
    }))
    return item
  }))
  section.hidden = false
}
