// 다가오는 정기 트레이닝을 홈페이지 배너와 포털 카드가 같은 기준으로 보여준다. 참여자 이름은 다루지 않는다.
import {inputTime} from './trainingTime.js'
import {formatMonthDayWeekday, todayInSeoul} from './utils/ocean51Helpers.js'

const venues = {suwon:'수원 스포츠아일랜드', osan:'오산 테마잠수풀', yongin:'용인 딥스테이션'}
const minimumHeld = 2 // 최소 2인이 모이지 않은 날은 진행되지 않은 일정이다.
const minimumTogether = 10 // 적은 누적 인원은 오히려 역효과라 쌓인 뒤에만 보인다.
const maximumSeats = 12
const day = 86400000
const utc = key => Date.parse(key + 'T00:00:00Z')

export const columns = 'id,date:training_date,timeLabel:time_label,venueId:venue_id,unlimited,capacity,enrolled,isOpen:is_open'

const startsAt = row => Date.parse(row.date + 'T' + (inputTime(row.timeLabel) || '23:59') + ':00+09:00')
const isFull = row => !row.unlimited && row.enrolled >= row.capacity

// 정기 트레이닝은 매주 같은 날 열리지 않는다. 월요일에 시작하는 한국 달력의 주로만 말한다.
function week(date, today) {
  const monday = key => Math.floor((utc(key)/day + 3) / 7)
  return ['이번 주', '다음 주'][monday(date) - monday(today)] || '다가오는'
}

// 자리가 있는 가장 가까운 일정. 보여줄 일정이 없으면 null.
export function trainingNow(rows, now = new Date()) {
  const next = rows.filter(row => row.isOpen && !isFull(row) && startsAt(row) > now.getTime())
    .sort((a, b) => startsAt(a) - startsAt(b))[0]
  if (!next) return null
  const today = todayInSeoul(now)
  const left = (utc(next.date) - utc(today)) / day
  const together = rows.filter(row => row.date < today && utc(today) - utc(row.date) <= 28*day && row.enrolled >= minimumHeld)
    .reduce((sum, row) => sum + row.enrolled, 0)
  const [hour, minute] = (inputTime(next.timeLabel) || '').split(':').map(Number)
  const time = Number.isNaN(hour) || minute === undefined ? next.timeLabel :
    (hour < 12 ? '오전 ' : '오후 ') + (hour % 12 || 12) + '시' + (minute ? ' ' + minute + '분' : '')
  return {
    id:next.id,
    count:next.enrolled,
    label:week(next.date, today) + ' 정기 트레이닝',
    when:formatMonthDayWeekday(next.date) + ' ' + time,
    venue:venues[next.venueId] || venues.suwon,
    countdown:left === 0 ? '오늘' : left === 1 ? '내일' : 'D-' + left,
    left:next.unlimited ? null : next.capacity - next.enrolled,
    seats:next.unlimited || next.capacity > maximumSeats ? [] : Array.from({length:next.capacity}, (_, index) => index < next.enrolled),
    together:together >= minimumTogether ? together : 0
  }
}

// 홈페이지: 배너와 첫 화면의 작은 표시가 같은 신청 화면으로 이어진다.
export function renderTraining(banner, pill, info) {
  const link = 'https://pass.ocean-51.com/?training=' + encodeURIComponent(info.id)
  const put = (name, text) => { banner.querySelector(name).textContent = text }
  const crowd = info.count >= minimumHeld
  banner.querySelector('a').href = link
  put('.now-label', info.label)
  put('.now-day', info.countdown)
  put('.now-count', crowd ? info.count : '')
  put('.now-title', crowd ? '명이 함께 훈련합니다' : '함께할 버디를 기다립니다')
  put('.now-when', info.when)
  put('.now-venue', info.venue)
  put('.now-left', info.left === null ? '' : info.left + '자리 남음')
  put('.now-together', info.together ? '최근 4주 동안 ' + info.together + '명이 함께했습니다' : '')
  banner.querySelector('.now-seats').replaceChildren(...info.seats.map(taken => {
    const seat = document.createElement('i')
    if (taken) seat.className = 'taken'
    return seat
  }))
  banner.hidden = false
  if (!pill) return
  pill.href = link
  pill.querySelector('span').textContent = info.label
  pill.querySelector('b').textContent = crowd ? info.count + '명 참여 중' : info.countdown
  pill.hidden = false
}
