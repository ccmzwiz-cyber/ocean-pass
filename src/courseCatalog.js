// Run node scripts/render-courses.mjs to refresh the crawlable HTML.
export const won = amount => amount.toLocaleString('ko-KR') + '원'
const pool = (theory, sessions) => `이론 ${theory}회 + 다이빙 풀 강습 ${sessions}회`
const master = {scheduleText:pool(1,4), age:'만 18세부터 등록 가능', base:590000, soloOnly:true}
export const courses = [
  {id:'fd-trial', name:'체험 프리다이빙', scheduleText:'3시간', age:'만 10세부터 가능', base:70000, extra:30000},
  {id:'fd-lv1', name:'AIDA 1 / PADI Basic Freediver', scheduleText:'1일 원데이 코스', base:120000, extra:30000},
  {id:'fd-lv2-pool2', name:'AIDA 2 / PADI Freediver', scheduleText:pool(1,2), base:250000, extra:0},
  {id:'fd-lv3', name:'AIDA 3', scheduleText:pool(1,3), base:350000, extra:40000},
  {id:'fd-advanced', name:'PADI Advanced Freediver', scheduleText:pool(1,3), base:null},
  {id:'fd-lv12', name:'AIDA 1+2 / PADI Basic Freediver + Freediver', scheduleText:pool(1,3), base:290000, extra:50000, featured:true},
  {id:'fd-lv123', name:'AIDA 1+2+3 / PADI Basic Freediver + Freediver + Advanced Freediver', scheduleText:pool(2,6), base:590000, extra:70000, featured:true},
  {id:'fd-aida4', name:'AIDA 4', ...master},
  {id:'fd-master', name:'PADI Master Freediver', ...master},
  {id:'sc-trial', name:'스쿠버 체험', scheduleText:'3시간', age:'만 10세부터 등록 가능', base:70000, extra:30000},
  {id:'sc-ow', name:'오픈 워터 다이버', scheduleText:'3일', base:490000, extra:70000},
  {id:'sc-aow', name:'어드밴스드 오픈 워터', scheduleText:'2일', base:450000, extra:40000},
  {id:'sc-oa', name:'오픈 워터 + 어드밴스드', scheduleText:'5일', base:890000, extra:100000, featured:true},
  {id:'sc-rescue', name:'레스큐 다이버', english:'Rescue Diver', scheduleText:'2일', base:600000, extra:0},
  {id:'sc-dm', name:'다이브 마스터', english:'Divemaster', scheduleText:'5일', base:1200000, extra:0},
  {id:'hy-fw', name:'프리다이빙 1+2 + 오픈 워터', base:750000, extra:100000},
  {id:'hy-foad', name:'프리다이빙 1+2 + 오픈 워터 + 어드밴스드', base:1150000, extra:150000, featured:true}
].map(course => ({
  ...course,
  category: {fd:'freediving',sc:'scuba',hy:'hybrid'}[course.id.split('-')[0]],
  detail: [course.english,course.scheduleText,course.age].filter(Boolean).join(' · '),
  base2Price: course.base === null ? '상담 문의' : won(course.base),
  soloPrice: course.base === null ? '상담 문의' : won(course.base + (course.extra || 0)),
  surcharge: course.extra === undefined ? '' : course.extra ? '+' + won(course.extra) : '추가금 없음'
}))
export const licenseNote = 'AIDA와 PADI가 함께 표시된 과정은 AIDA 기준입니다. PADI 라이선스 선택 시 +35,000원'
