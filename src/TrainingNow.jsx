import {trainingNow} from './trainingNow'

// 포털 첫 화면의 정기 트레이닝. 누르면 같은 일정의 참가 신청 버튼으로 이어진다.
export default function TrainingNow({trainings, joined, onOpen}) {
  const info = trainingNow(trainings)
  if (!info) return null
  const mine = joined(info.id)
  return <section className="training-now" aria-label="다가오는 정기 트레이닝">
    <p className="head"><b>{info.label}</b><em>{info.countdown}</em></p>
    <h2>{info.count > 1 ? <><strong>{info.count}</strong>명이 함께 훈련합니다</> : '함께할 버디를 기다립니다'}</h2>
    <p>{info.when}<br/>{info.venue}</p>
    {(info.seats.length > 0 || info.left !== null) && <p className="crowd">
      <span aria-hidden="true">{info.seats.map((taken, index) => <i key={index} className={taken ? 'taken' : undefined}/>)}</span>
      <b>{info.left}자리 남음</b>
    </p>}
    <button type="button" onClick={() => onOpen(info.id)}>{mine ? '내 참여 확인하기' : '이번 훈련 참여하기'}</button>
    {info.together > 0 && <small>최근 4주 동안 {info.together}명이 함께했습니다</small>}
  </section>
}
