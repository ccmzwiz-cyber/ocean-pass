// Run node scripts/render-courses.mjs to refresh the crawlable HTML.
export const won = amount => amount.toLocaleString('ko-KR') + '원'
const pool = (theory, sessions) => `이론 ${theory}회 + 다이빙 풀 강습 ${sessions}회`
const master = {scheduleText:pool(1,4), age:'만 18세부터 등록 가능', base:590000, soloOnly:true}
const catalog = [
  {id:'fd-trial', agency:'AIDA', name:'AIDA 체험 프리다이빙', scheduleText:'3시간', age:'만 10세부터 가능', base:70000, extra:30000},
  {id:'fd-lv1', name:'AIDA 1', scheduleText:'1일 원데이 코스', base:120000, extra:30000},
  {id:'fd-lv2-pool2', name:'AIDA 2', scheduleText:pool(1,2), base:250000, extra:0},
  {id:'fd-lv12', name:'AIDA 1+2', scheduleText:pool(1,3), base:290000, extra:50000, featured:true, parts:['fd-lv1','fd-lv2-pool2']},
  {id:'fd-lv3', name:'AIDA 3', scheduleText:pool(1,3), base:350000, extra:40000},
  {id:'fd-lv123', name:'AIDA 1+2+3', scheduleText:pool(2,6), base:590000, extra:70000, featured:true, parts:['fd-lv1','fd-lv2-pool2','fd-lv3']},
  {id:'fd-aida4', name:'AIDA 4', ...master},
  {id:'sc-trial', name:'스쿠버 체험', scheduleText:'3시간', age:'만 10세부터 등록 가능', base:70000, extra:30000},
  {id:'sc-ow', name:'오픈 워터 다이버', scheduleText:'3일', base:490000, extra:70000},
  {id:'sc-aow', name:'어드밴스드 오픈 워터', scheduleText:'2일', base:450000, extra:40000},
  {id:'sc-oa', name:'오픈 워터 + 어드밴스드', scheduleText:'5일', base:890000, extra:100000, featured:true, parts:['sc-ow','sc-aow']},
  {id:'sc-rescue', name:'레스큐 다이버', english:'Rescue Diver', scheduleText:'2일', base:600000, extra:0},
  {id:'sc-dm', name:'다이브 마스터', english:'Divemaster', scheduleText:'5일', base:1200000, extra:0},
  {id:'hy-fw', name:'프리다이빙 1+2 + 오픈 워터', base:750000, extra:100000, parts:['fd-lv1','fd-lv2-pool2','sc-ow']},
  {id:'hy-foad', name:'프리다이빙 1+2 + 오픈 워터 + 어드밴스드', base:1150000, extra:150000, featured:true, parts:['fd-lv1','fd-lv2-pool2','sc-ow','sc-aow']}
 ]
const padiNames = {
  'fd-lv1':['fd-basic','Basic Freediver'],
  'fd-lv2-pool2':['fd-freediver','Freediver'],
  'fd-lv3':['fd-advanced','Advanced Freediver'],
  'fd-lv12':['fd-padi12','Basic Freediver + Freediver'],
  'fd-lv123':['fd-padi123','Basic Freediver + Freediver + Advanced Freediver'],
  'fd-aida4':['fd-master','Master Freediver']
}
const aida = catalog.filter(c=>padiNames[c.id]).map(c=>({...c,agency:'AIDA'}))
const padi = aida.map(c=>{
  const [id,name] = padiNames[c.id]
  return {...c,id,agency:'PADI',name:'PADI '+name,base:c.base+35000,parts:c.parts?.map(part=>padiNames[part][0])}
})
const list = [catalog[0], ...aida, {...catalog[0],id:'fd-padi-trial',agency:'PADI',name:'PADI 체험 프리다이빙',age:'만 12세부터 가능'}, ...padi, ...catalog.filter(c=>!c.id.startsWith('fd-'))]
const solo = course => course.base + (course.extra || 0)
// duo: 2인 이상 등록 때 1인당 추가 할인. pack: 같은 과정을 1인으로 각각 등록할 때보다 줄어드는 금액.
export const courses = list.map(course => ({
  ...course,
  solo: solo(course),
  duo: course.extra || 0,
  pack: course.parts ? course.parts.reduce((sum,id) => sum + solo(list.find(c => c.id === id)), 0) - solo(course) : 0,
  category: {fd:'freediving',sc:'scuba',hy:'hybrid'}[course.id.split('-')[0]],
  detail: [course.english,course.scheduleText,course.age].filter(Boolean).join(' · '),
  base2Price: won(course.base),
  soloPrice: won(solo(course))
}))

export const levelPairs=['Basic Freediver','Freediver','Advanced Freediver','Master Freediver']
export const comparisonNote='교육 단계 비교용입니다. 자격이 자동으로 호환되지는 않으며, 협회 전환 시 별도 평가가 필요할 수 있습니다.'
