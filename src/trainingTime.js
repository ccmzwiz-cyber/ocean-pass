import {pad2} from './utils/ocean51Helpers.js'

// 예전 일정의 '오후 5시' 같은 표기도 시간 입력칸에 맞춘다.
export function inputTime(label = '20:00') {
  const [,half,hour,minute] = label.trim().match(/^(오전|오후)?\s*(\d{1,2})\s*[:시]?\s*(\d{1,2})?/) || []
  if (!hour) return ''
  return pad2(half ? Number(hour)%12 + (half==='오후' ? 12 : 0) : hour) + ':' + pad2(minute || 0)
}
