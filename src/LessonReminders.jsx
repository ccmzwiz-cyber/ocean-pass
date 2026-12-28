import {useState} from 'react'
import {formatMonthDayWeekday} from './utils/ocean51Helpers'

const starts = {'slot-1':'오전 10시','slot-2':'오후 2시'}
const text = lesson => `[디오션51] 내일 강습 안내
${lesson.applicantName || '회원'}님, ${formatMonthDayWeekday(lesson.date)} ${starts[lesson.slotId] || lesson.lessonTime || '저녁'} 강습이 예정되어 있습니다.
준비물: 수영복, 수건, 개별 안내 장비
일정 변경은 오늘까지 수강생 포털에서 신청해 주세요.
https://pass.ocean-51.com/`

// 카카오톡 채널 채팅방에 붙여 넣을 내일 강습 안내문.
export default function LessonReminders({lessons}) {
  const [copied,setCopied] = useState({})
  if (!lessons.length) return null
  async function copy(lesson) {
    let state = '복사됨 ✓'
    try { await navigator.clipboard.writeText(text(lesson)) } catch { state = '복사 실패' }
    setCopied(all => ({...all,[lesson.id]:state}))
  }
  return <section className="lesson-reminders" aria-label="내일 강습 안내">
    <h3>내일 강습 안내 <small>{lessons.length}건</small></h3>
    <p>안내문을 복사해 카카오톡 채널 채팅방에 붙여 넣으세요.</p>
    {lessons.map(lesson => <div key={lesson.id}>
      <span>{lesson.applicantName || '회원'} · {starts[lesson.slotId] || lesson.lessonTime || '3부'}</span>
      <button type="button" aria-live="polite" onClick={()=>copy(lesson)}>{copied[lesson.id] || '안내문 복사'}</button>
    </div>)}
  </section>
}
