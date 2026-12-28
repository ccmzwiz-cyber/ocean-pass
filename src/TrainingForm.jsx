import {useState} from 'react'
import {pad2} from './utils/ocean51Helpers'

const kinds = ['프리다이빙 정기 트레이닝','스쿠버 정기 트레이닝']

// 예전 일정의 '오후 5시' 같은 표기도 시간 입력칸에 맞춘다.
function inputTime(label = '20:00') {
  const [,half,hour,minute] = label.trim().match(/^(오전|오후)?\s*(\d{1,2})\s*[:시]?\s*(\d{1,2})?/) || []
  if (!hour) return ''
  return pad2(half ? Number(hour)%12 + (half==='오후' ? 12 : 0) : hour) + ':' + pad2(minute || 0)
}

// training이 있으면 수정, 없으면 달력에서 고른 날짜에 새로 만든다.
export default function TrainingForm({training, day, dayLabel, today, venues, onSave, onCancel}) {
  const [title,setTitle] = useState(training?.title ?? kinds[0])
  const [date,setDate] = useState(training?.date)
  const [timeLabel,setTime] = useState(inputTime(training?.timeLabel))
  const [venueId,setVenue] = useState(training?.venueId ?? 'suwon')
  const [unlimited,setUnlimited] = useState(training?.unlimited ?? false)
  const [capacity,setCapacity] = useState(training?.capacity ?? 8)
  function submit(event) {
    event.preventDefault()
    onSave({title:title.trim() || kinds[0], date:training ? date : day, timeLabel, venueId, unlimited,
      capacity:unlimited ? null : Math.max(1,Number(capacity) || 1)}, event)
  }
  return <form className="training-form" onSubmit={submit} aria-label={training ? '정기 트레이닝 수정' : '정기 트레이닝 개설'}>
    {!training && <p>{dayLabel}에 정기 트레이닝 개설</p>}
    <div role="group" aria-label="트레이닝 종목">
      {kinds.map(kind => <button key={kind} type="button" aria-pressed={title===kind} onClick={()=>setTitle(kind)}>{kind.replace(' 정기 트레이닝','')}</button>)}
    </div>
    <label>제목<input value={title} maxLength={60} onChange={e=>setTitle(e.target.value)}/></label>
    {training && <label>날짜<input type="date" required min={today} value={date} onChange={e=>setDate(e.target.value)}/></label>}
    <label>시작 시간<input type="time" required value={timeLabel} onChange={e=>setTime(e.target.value)}/></label>
    <label>장소<select value={venueId} onChange={e=>setVenue(e.target.value)}>
      {venues.map(venue => <option key={venue.id} value={venue.id}>{venue.shortName}</option>)}
    </select></label>
    <div className="training-seats">
      <label><input type="checkbox" checked={unlimited} onChange={e=>setUnlimited(e.target.checked)}/> 인원 제한 없음</label>
      {!unlimited && <label>정원<input type="number" min={Math.max(1,training?.enrolled ?? 1)} max="50" value={capacity} onChange={e=>setCapacity(e.target.value)}/></label>}
    </div>
    <div className="training-buttons">
      {onCancel && <button type="button" onClick={onCancel}>취소</button>}
      <button type="submit">{training ? '수정 저장' : '트레이닝 등록'}</button>
    </div>
  </form>
}
