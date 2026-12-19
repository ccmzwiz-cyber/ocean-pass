import {disconnectDevice} from './lib/push'
import PushSettings from './PushSettings'
import ActionPublisher from './ActionPublisher'
import AuthPanel from './AuthPanel'
import {finishGoogleRedirect} from './lib/googleIdentity'
import {courses,levelPairs,comparisonNote} from './courseCatalog';
import {TourPhoto, TourPhotoField} from './TourPhoto';
import {formatTourOpenRange} from './utils/ocean51Helpers';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { restoreSpecialties } from './utils/specialties';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  canSyncCloud,
  ensureMemberCloud,
  saveNicknameCloud,
  setGradeCloud,
  fetchMembersCloud,
  fetchBookingsCloud,
  insertBookingCloud,
  updateBookingCloud,
  deleteBookingCloud,
  fetchTrainingsCloud,
  insertTrainingCloud,
  updateTrainingCloud,
  deleteTrainingCloud,
  fetchToursCloud,
  insertTourCloud,
  updateTourCloud,
  deleteTourCloud,
  fetchConsultationsCloud,
  insertConsultationCloud,
  updateConsultationCloud,
  deleteConsultationCloud,
  fetchChargeRequestsCloud,
  insertChargeRequestCloud,
  updateChargeRequestCloud,
  fetchDiveLogsCloud,
  insertDiveLogCloud,
  joinTrainingAtomicCloud,
  cancelTrainingAtomicCloud,
  moveLessonCloud, finishLessonCloud, endCourseCloud,
  adjustMemberPassesAtomicCloud,
  approveChargeRequestAtomicCloud,
  requestLessonBookingAtomicCloud,
  cancelPendingLessonAtomicCloud,
  applyLessonRuleAtomicCloud,
  subscribeOcean51Realtime
} from './lib/ocean51Cloud';
import {
  WEEKDAY_NAMES,
  todayInSeoul, bestStats, mergeById, validTourPeriod,
  buildDateKey,
  readStorageJson,
  writeStorageJson,
  isPastDateKey,
  formatMonthDayWeekday,
  formatTrainingDateTime12h,
  getTourDatesInPeriod
} from './utils/ocean51Helpers';

function CalendarPicker({unit, value, onStep}) {
  const stepButton = (direction, label) => (
    <button type="button" aria-label={label} onClick={e => onStep(direction, e)}
      className="grid h-8 place-items-center rounded-full text-cyan-200 transition hover:bg-cyan-400/15 active:bg-cyan-400/25">
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={direction < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
      </svg>
    </button>
  );
  return (
    <div className="calendar-picker rounded-full bg-slate-800/90 ring-1 ring-slate-700/70">
      {stepButton(-1, unit === '월' ? '이전 달' : '이전 연도')}
      <span aria-live="polite" className="text-center whitespace-nowrap text-xs tabular-nums font-black text-white">{value}{unit}</span>
      {stepButton(1, unit === '월' ? '다음 달' : '다음 연도')}
    </div>
  );
}

function SlotBadge({state}) {
  if (!state) return null;
  const pending = state === 'pending';
  return (
    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black ${pending ? 'bg-amber-300 text-slate-950' : 'bg-rose-600 text-white'}`}>
      <span aria-hidden="true">{pending ? '⏳ ' : '🔒 '}</span>{pending ? '강습 신청 중' : state==='training' ? '트레이닝 · 예약 마감' : '예약 마감'}
    </span>
  );
}

function PassInput({label, value, onChange}) {
  return (
    <div className="min-w-0 text-xs">
      <label>{label}
        <input type="number" min="0" value={value} onChange={event => onChange(event.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-1 text-center font-black" />
      </label>
      <div className="grid grid-cols-3 gap-1 mt-1">
        {[1,5,10,-1,-5,-10].map(delta => (
          <button key={delta} type="button" className="rounded bg-slate-700 py-2 font-bold"
            onClick={() => onChange(amount => String(Math.max(0, Number(amount) + delta)))}>
            {delta > 0 ? '+' : ''}{delta}
          </button>
        ))}
      </div>
    </div>
  );
}

const gradeLabel = grade => grade === 'regular' ? '정회원' : grade === 'associate' ? '준회원' : '등급 미지정';
const accountKey = (id, field) => 'ocean51_v3_' + id + '_' + field;
const CAFE_COMMUNITY_URL = 'https://cafe.naver.com/theocean51';
const BLOG_URL = 'https://blog.naver.com/the_ocean51_freedive';
const SMART_STORE_URL = 'https://mkt.shopping.naver.com/link/6afeb44cf072e06bc99b4ea3';

const SP_CHARGE_UNIT_PRICE = 10000;

const OCEAN51_SERVICES = [
  { id: 'private', title: '프라이빗 교육', subtitle: '나에게 맞춘 1:1 전문 교육', icon: '🤿', targetTab: 'courses', externalUrl: null },
  { id: 'training', title: '정기 트레이닝', subtitle: '멈추지 않는 다이버의 성장', icon: '🌊', targetTab: 'pass', externalUrl: null },
  { id: 'tour', title: '국내외 다이빙 투어', subtitle: '새로운 바다, 새로운 모험', icon: '🚤', targetTab: 'tours', externalUrl: null },
  { id: 'community', title: '다이빙 커뮤니티', subtitle: '함께 성장하는 디오셔너 · 네이버 카페', icon: '✨', targetTab: null, externalUrl: CAFE_COMMUNITY_URL }
];

const TIME_SLOTS = [
  { id: 'slot-1', partLabel: '1부', label: '1부 · 10:00 ~ 13:00', consult: false },
  { id: 'slot-2', partLabel: '2부', label: '2부 · 14:00 ~ 17:00', consult: false },
  { id: 'slot-3', partLabel: '3부', label: '3부: 저녁 시간대(상담필수)', consult: true }
];

const VENUES = [
  { id: 'suwon', name: '수원 스포츠아일랜드', shortName: '스포츠아일랜드', info: '실내 다이빙풀 · 초중급 입문 및 기초 트레이닝 최적화' },
  { id: 'osan', name: '오산 테마잠수풀', shortName: '테마잠수풀', info: '수심 단계별 트레이닝 · 라인/버디 스킬 연습 특화' },
  { id: 'yongin', name: '용인 딥스테이션', shortName: '딥스테이션', info: '심도 훈련 및 수중 촬영/컨트롤 집중 코스' }
];

const COURSE_COIN_PRESETS = [
  { id: 'manual', label: '직접 입력', op: 0, sp: 0 },
  { id: 'preset-fd-lv1', label: courses.find(c => c.id === 'fd-lv1').name, op: 1, sp: 1 },
  { id: 'preset-fd-lv2', label: courses.find(c => c.id === 'fd-lv2-pool2').name, op: 2, sp: 1 },
  { id: 'preset-fd-lv12', label: courses.find(c => c.id === 'fd-lv12').name, op: 3, sp: 2 },
  { id: 'preset-fd-lv123', label: courses.find(c => c.id === 'fd-lv123').name, op: 6, sp: 2 },
  ...courses.filter(c=>c.agency==='PADI' && ['fd-basic','fd-freediver','fd-padi12','fd-padi123'].includes(c.id))
    .map(c=>({id:'preset-'+c.id,label:c.name,op:({'fd-basic':1,'fd-freediver':2,'fd-padi12':3,'fd-padi123':6})[c.id],sp:['fd-padi12','fd-padi123'].includes(c.id) ? 2 : 1})),
  { id: 'preset-sc-ow', label: courses.find(c => c.id === 'sc-ow').name, op: 3, sp: 2 },
  { id: 'preset-sc-aow', label: courses.find(c => c.id === 'sc-aow').name, op: 2, sp: 1 },
  { id: 'preset-sc-oa', label: courses.find(c => c.id === 'sc-oa').name, op: 5, sp: 2 },
  { id: 'preset-hy-fw', label: courses.find(c => c.id === 'hy-fw').name, op: 7, sp: 2 },
  { id: 'preset-hy-foad', label: courses.find(c => c.id === 'hy-foad').name, op: 9, sp: 2 },
  ...courses.filter(c => ['fd-lv3','fd-advanced','fd-aida4','fd-master','sc-rescue','sc-dm'].includes(c.id))
    .map(c => ({id:'manual-'+c.id,label:c.name,op:'',sp:'',manual:true}))
];

const FREEDIVING_COURSES = courses.filter(c => c.category === 'freediving');
const SCUBA_COURSES = courses.filter(c => c.category === 'scuba');
const HYBRID_COURSES = courses.filter(c => c.category === 'hybrid');

const FEDERATION_LEVELS = {
  PADI: [
    { level: 'Basic freediver', cwtPass: '별도 없음', staLabel: '1분 30초', dynLabel: '25m' },
    { level: 'Freediver', cwtPass: '10m', staLabel: '1분 30초', dynLabel: '25m' },
    { level: 'Advanced freediver', cwtPass: '20m', staLabel: '2분 30초', dynLabel: '50m' },
    { level: 'Master freediver', cwtPass: '32m', staLabel: '3분 30초', dynLabel: '70m' }
  ],
  AIDA: [
    { level: 'AIDA1', cwtPass: '해당 없음', staLabel: '기준 없음', dynLabel: '기준 없음' },
    { level: 'AIDA2', cwtPass: '12m', staLabel: '2분', dynLabel: '40m' },
    { level: 'AIDA3', cwtPass: '24m', staLabel: '2분 45초', dynLabel: '55m' },
    { level: 'AIDA4', cwtPass: '32m', staLabel: '3분 30초', dynLabel: '70m' }
  ]
};

const INITIAL_QUESTS = [
  { id: 'q-1', title: '숨 참기(STA) 2분 돌파', targetLabel: 'STA 120초+', statKey: 'sta', threshold: 120, done: false },
  { id: 'q-2', title: '다이나믹(DYN) 35m 도달', targetLabel: 'DYN 35m+', statKey: 'dyn', threshold: 35, done: false },
  { id: 'q-3', title: '프리 이머전(FIM) 18m 기록', targetLabel: 'FIM 18m+', statKey: 'fim', threshold: 18, done: false },
  { id: 'q-4', title: '콘스턴트 웨이트(CWT) 20m 클리어', targetLabel: 'CWT 20m+', statKey: 'cwt', threshold: 20, done: false },
  { id: 'q-5', title: '레스큐 수심 10m 완수', targetLabel: '레스큐 10m+', statKey: 'rescue', threshold: 10, done: false }
];

const CATEGORY_LABELS = {
  freediving: '프리다이빙',
  scuba: '스쿠버',
  hybrid: '블루 하이브리드',
  training: '정기 트레이닝',
  tour: '펀다이빙 투어'
};

const POP_THEMES = {
  attend: ['🫧', '💧', '✨', '🌊', '🎉'],
  change: ['💫', '✨', '🫧', '💨'],
  buy: ['⭐', '💛', '✨', '🎟️', '🌟'],
  request: ['📩', '🌊', '✨', '🫧'],
  approve: ['✅', '🎉', '✨', '💙'],
  quest: ['🌟', '✨', '🫧', '🔥', '🎉'],
  specialty: ['🏅', '✨', '🫧', '⚓', '💎'],
  bbyong: ['🫧', '✨', '💫', '🌊', '⭐']
};

const INITIAL_POST_LESSON_REMINDER = { active: false, cycleCount: 0, elapsedDays: 1, lastUpdatedAt: '' };

function TrainingRoster({tr, bookings}) {
  const rows = bookings.filter(b => b.category === 'training' && b.trainingId === tr.id);
  const confirmed = new Map();
  const waiting = [], cancelled = [];
  if (tr.host) confirmed.set(tr.host.user_id, tr.host.host_name + ' (개설자)');
  for (const b of rows) {
    const name = b.applicantName || '회원';
    const key = b.authUserId || b.id;
    if (!['approved','pending'].includes(b.status)) cancelled.push(name);
    else if (b.isWaitlist || b.status === 'pending') waiting.push(name);
    else if (!confirmed.has(key)) confirmed.set(key, name);
  }
  return <div className="mt-1 space-y-1 break-words text-xs">
    {confirmed.size > 0 && <p className="text-white">확정 · {[...confirmed.values()].join(', ')}</p>}
    {waiting.length > 0 && <p className="text-amber-200">대기 · {waiting.join(', ')}</p>}
    {cancelled.length > 0 && <p className="text-slate-400">취소·미참여 · {cancelled.join(', ')}</p>}
  </div>;
}

function DiveStarChart({ stats, pulseKey }) {
  const cx = 115;
  const cy = 108;
  const maxR = 72;
  const axes = [
    { key: 'sta', label: 'STA', max: 240, unit: 's' },
    { key: 'dyn', label: 'DYN', max: 75, unit: 'm' },
    { key: 'fim', label: 'FIM', max: 40, unit: 'm' },
    { key: 'cwt', label: 'CWT', max: 45, unit: 'm' },
    { key: 'rescue', label: '레스큐수심', max: 24, unit: 'm' }
  ];

  const getPoint = (index, ratio) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    const r = maxR * Math.max(0.08, Math.min(1, ratio));
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const statPoints = axes.map((ax, idx) => getPoint(idx, (stats[ax.key] || 0) / ax.max));
  const statPolygon = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div key={pulseKey} className="bg-slate-950/85 border border-cyan-500/35 rounded-2xl p-3 flex flex-col items-center bbyong-pop">
      <svg viewBox="0 0 230 216" className="w-full max-w-[240px] h-auto overflow-visible">
        {rings.map((ringRatio) => {
          const poly = axes
            .map((_, idx) => {
              const pt = getPoint(idx, ringRatio);
              return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
            })
            .join(' ');
          return <polygon key={ringRatio} points={poly} fill="none" stroke="rgba(148, 163, 184, 0.22)" strokeWidth="1" />;
        })}
        {axes.map((ax, idx) => {
          const outer = getPoint(idx, 1);
          const labelPt = getPoint(idx, 1.24);
          const val = stats[ax.key] ?? 0;
          return (
            <g key={ax.key}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(148, 163, 184, 0.25)" strokeWidth="1" />
              <text x={labelPt.x} y={labelPt.y} textAnchor="middle" dominantBaseline="middle" fill="#E2E8F0" fontSize="9.5" fontWeight="800">
                {ax.label}
              </text>
              <text x={labelPt.x} y={labelPt.y + 10.5} textAnchor="middle" dominantBaseline="middle" fill="#22D3EE" fontSize="8.5" fontWeight="700">
                {val}{ax.unit}
              </text>
            </g>
          );
        })}
        <polygon points={statPolygon} fill="rgba(34, 211, 238, 0.28)" stroke="#22D3EE" strokeWidth="2" />
        {statPoints.map((pt, idx) => (
          <circle key={axes[idx].key} cx={pt.x} cy={pt.y} r="3.8" fill="#FBBF24" stroke="#0F172A" strokeWidth="1.2" />
        ))}
      </svg>
    </div>
  );
}

const chargeAccount = '케이뱅크 100-300-142951 최창민(디오션51)';
const lessonReturnKey = 'o51:lessonReturnUntil';

function initialTab(userId) {
  if (/^\/tours\/?$/.test(window.location.pathname)) return 'tours';
  if (/^\/courses\/?$/.test(window.location.pathname)) return 'courses';
  if (/^\/lessons\/?$/.test(window.location.pathname)) return 'pass';
  try {
    if (userId && Number(window.sessionStorage.getItem(lessonReturnKey)) > Date.now()) return 'pass';
  } catch { /* Storage may be disabled. */ }
  return 'home';
}

const expired=new URLSearchParams(window.location.hash.slice(1)).has('error') || new URLSearchParams(window.location.search).has('error')
if (expired) window.history.replaceState(null,'',window.location.pathname)

export default function App() {
  const [recover,setRecover]=useState(false)
  const [googleError,setGoogleError]=useState(false)

  const [user, setUser] = useState(isSupabaseConfigured ? undefined : null);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event==='PASSWORD_RECOVERY') setRecover(true)
      if (event==='SIGNED_OUT') setRecover(false)
      setUser(session?.user?.email_confirmed_at ? session.user : null);
    });
    finishGoogleRedirect().catch(() => {
      try { sessionStorage.removeItem(lessonReturnKey) } catch { /* Storage disabled. */ }
      setGoogleError(true)
    })
    return () => data.subscription.unsubscribe();
  }, []);
  if (recover && user) return <main className="reset-shell"><AuthPanel initial="reset" finish={()=>setRecover(false)}/></main>
  return <OceanApp key={user?.id ?? 'guest'} authUser={user} googleError={googleError} />;
}

const navPaths = {
  home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  courses:'M2 6Q7 4 12 7Q17 4 22 6V20Q17 18 12 21Q7 18 2 20ZM12 7V21',
  pass:'M3 5H21V21H3ZM7 2V8M17 2V8M3 11H21M8 15L11 18 16 13',
  tours:'M3 11 12 8 21 11 18 18H6ZM7 9V4H17V9M3 21H21',
  logbook:'M5 3H20V21H5ZM2 7H8M2 12H8M2 17H8M12 8H17M12 12H17'
}
function OceanApp({authUser,googleError}) {
  const [ocean,setOcean]=useState(()=>{
    try {return localStorage.getItem('o51-theme')==='ocean'} catch {return false}
  })
  const [notice,setNotice]=useState(null)
  const [evening,setEvening]=useState({})
  const loginAction=new URLSearchParams(window.location.search)
  const eveningField=b=> b.slotId==='slot-3' && !['tour','training'].includes(b.category) && (
    b.status==='pending' ? <label className="block text-xs">3부 시작 시간 <input className="rounded p-1 bg-slate-800" type="time" value={evening[b.id]||''}
      onChange={e=>setEvening({...evening,[b.id]:e.target.value})}/></label>
    : b.lessonTime && <span> · {b.lessonTime} 시작</span>)

  const [lessonClock, setLessonClock] = useState(Date.now);
  const [today, setToday] = useState(todayInSeoul);
  const [TODAY_YEAR, TODAY_MONTH, TODAY_DAY] = today.split('-').map(Number);
  const TODAY_DATE_KEY = today;
  const userId = authUser?.id;
  const [ready, setReady] = useState(false);
  const [managerIds, setManagerIds] = useState(null);
  const [showPastLessons, setShowPastLessons] = useState(false);
  const [isDesignatedAdminAccount, setAdmin] = useState(false);
  const authLoading = authUser === undefined || Boolean(userId && !ready);
  const isLoggedInSession = Boolean(userId && ready);
  const isGuest = !isLoggedInSession;
  const [loadError, setLoadError] = useState(isSupabaseConfigured ? '' : 'Supabase 연결 설정이 필요합니다.');
  const saving = useRef(false);
  const reload = useRef(() => {});
  const action = (fn, needsSync = true) => async (...args) => {
    args.at(-1)?.preventDefault?.();
    if (saving.current) return;
    if (needsSync && (!ready || loadError)) {
      setGuestNotice('서버 연결을 확인한 후 다시 시도해 주세요.');
      reload.current();
      return;
    }
    saving.current = true;
    try {
      await fn(...args);
    } catch (error) {
      setGuestNotice(error.code === '23505' ? '이미 신청했거나 마감된 시간입니다.' :
        error.code === '23503' ? '연결된 예약 내역이 있어 변경할 수 없습니다.' :
        error.code === 'P0001' ? error.message.replace(/\bOP\b/g, 'DP').replace(/\bSP\b/g, 'BP') : '저장 결과를 확인할 수 없습니다. 내역을 확인해 주세요.');
    } finally {
      saving.current = false;
      reload.current();
    }
  };
  const [tab, setTab] = useState(() => initialTab(userId));
  const lastTab = useRef(tab);
  useEffect(() => {
    if (!userId) return;
    try { window.sessionStorage.removeItem(lessonReturnKey); } catch { /* Storage disabled. */ }
  }, [userId]);
  const [roleView, setRoleView] = useState('student');

  const [guestNotice, setGuestNotice] = useState('');

  const [nickname, setNickname] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [isSignupNicknamePrompt, setIsSignupNicknamePrompt] = useState(false);

  const [members, setMembers] = useState([]);
  const [memberGrade, setMemberGrade] = useState(null);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState(COURSE_COIN_PRESETS[0].id);
  const [grantOpInput, setGrantOpInput] = useState(String(COURSE_COIN_PRESETS[0].op));
  const [grantSpInput, setGrantSpInput] = useState(String(COURSE_COIN_PRESETS[0].sp));
  const [deductOpInput, setDeductOpInput] = useState('0');
  const [deductSpInput, setDeductSpInput] = useState('0');
  const [openAdminCoinBox, setOpenAdminCoinBox] = useState(false);

  const [chargeRequests, setChargeRequests] = useState([]);
  const [requestChargeCount, setRequestChargeCount] = useState('1');
  const [chargeMode, setChargeMode] = useState('op');

  const [postLessonReminder, setPostLessonReminder] = useState(() => readStorageJson(accountKey(userId, 'reminder'), INITIAL_POST_LESSON_REMINDER));

  const [logDate,setLogDate] = useState(today);
  const [logSite,setLogSite] = useState('');
  const [logMode, setLogMode] = useState('freediving');

  const [targetStat, setTargetStat] = useState('sta');
  const [newStatValue, setNewStatValue] = useState('');
  const [sessionNote, setSessionNote] = useState('');
  const [lastGainBanner, setLastGainBanner] = useState('로그를 올려 내 기록을 갱신해 보세요.');
  const [starPulseKey, setStarPulseKey] = useState(0);
  const [bbyongId, setBbyongId] = useState(null);
  const [quests, setQuests] = useState(() => readStorageJson(accountKey(userId,'quests'), INITIAL_QUESTS));

  const [federation, setFederation] = useState('PADI');
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(0);

  const [freedivingLogs, setFreedivingLogs] = useState([]);
  const [scubaLogs, setScubaLogs] = useState([]);
  const stats = bestStats(freedivingLogs);
  const [scubaPage, setScubaPage] = useState(1);
  const [openScubaLogsBox, setOpenScubaLogsBox] = useState(false);
  const [scDate, setScDate] = useState(TODAY_DATE_KEY);
  const [scSite, setScSite] = useState('');
  const [scDepth, setScDepth] = useState('');
  const [scTime, setScTime] = useState('');
  const [scTank, setScTank] = useState('');
  const [scNote, setScNote] = useState('');

  const [specialties, setSpecialties] = useState(() => restoreSpecialties(readStorageJson(accountKey(userId,'specialties'), [])));

  const [selectedYear, setSelectedYear] = useState(TODAY_YEAR);
  const [selectedMonth, setSelectedMonth] = useState(TODAY_MONTH);
  const [selectedDay, setSelectedDay] = useState(TODAY_DAY);
  const [selectedCourseId, setSelectedCourseId] = useState('fd-lv12');
  const [preferredSlot, setSelectedSlotId] = useState('slot-1');
  const [selectedVenueId] = useState('suwon');

  const [oceanPass, setOceanPass] = useState(0);
  const [servicePass, setServicePass] = useState(0);
  const [creditHistory, setCreditHistory] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [openTrainingsBox, setOpenTrainingsBox] = useState(true);

  const [openPassGuideBox, setOpenPassGuideBox] = useState(false);
  const [openPassRulesBox, setOpenPassRulesBox] = useState(false);
  const [openCreditHistoryBox, setOpenCreditHistoryBox] = useState(false);
  const [openSpDiscountBox, setOpenSpDiscountBox] = useState(false);
  const [openConsultationsBox, setOpenConsultationsBox] = useState(false);

  const [trainingPage, setTrainingPage] = useState(1);

  const [trTitle, setTrTitle] = useState('정기 트레이닝 세션');
  const [trTimeLabel, setTrTimeLabel] = useState('20:00');
  const [trVenueId, setTrVenueId] = useState('suwon');
  const [trUnlimited, setTrUnlimited] = useState(false);
  const [trCapacity, setTrCapacity] = useState(8);

  const [consultCourse, setConsultCourse] = useState(null);
  const [analogConsultText, setAnalogConsultText] = useState('');
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const [allConsultations, setConsultations] = useState([]);
  const consultations = roleView === 'admin' ? allConsultations : allConsultations.filter(c => c.authUserId === userId);
  const [openConsultReplyId, setOpenConsultReplyId] = useState(null);
  const [consultReplyInputs, setConsultReplyInputs] = useState({});

  const [closedSlotMap, setClosedSlotMap] = useState({});
  const [tours, setTours] = useState([]);
  const [tourPhoto,setTourPhoto] = useState({});
  const [editPhoto,setEditPhoto] = useState({});
  const [uploading,setUploading] = useState(false);
  const saveTour = async (request, photo) => {
    setUploading(photo !== undefined);
    try { return await request(); } finally { setUploading(false); }
  };
  const [tourTitle, setTourTitle] = useState('');
  const [tourPeriod, setTourPeriod] = useState('');
  const [tourRecruitmentNotice, setTourRecruitmentNotice] = useState('최대 8인 모집');
  const [tourDepositLabel, setTourDepositLabel] = useState('100,000원');
  const [tourTotalFeeLabel, setTourTotalFeeLabel] = useState('890,000원');
  const [tourDesc, setTourDesc] = useState('');
  const [tourUnlimited, setTourUnlimited] = useState(false);
  const [tourCapacity, setTourCapacity] = useState(8);
  const [tourInitialEnrolled, setTourInitialEnrolled] = useState(0);

  const [editingVersion, setEditingVersion] = useState(null);
  const [editingTourId, setEditingTourId] = useState(null);
  const [editTourTitle, setEditTourTitle] = useState('');
  const [editTourPeriod, setEditTourPeriod] = useState('');
  const [editTourRecruitmentNotice, setEditTourRecruitmentNotice] = useState('');
  const [editTourDepositLabel, setEditTourDepositLabel] = useState('');
  const [editTourTotalFeeLabel, setEditTourTotalFeeLabel] = useState('');
  const [editTourDesc, setEditTourDesc] = useState('');
  const [editTourUnlimited, setEditTourUnlimited] = useState(false);
  const [editTourCapacity, setEditTourCapacity] = useState(8);
  const [editTourEnrolled, setEditTourEnrolled] = useState(0);

  const [allBookings, setBookings] = useState([]);
  const bookings = roleView === 'admin' ? allBookings : allBookings.filter(b => b.authUserId === userId);
  const [openHomeBookingsBox, setOpenHomeBookingsBox] = useState(true);

  const [combo, setCombo] = useState(0);
  const [modal, setModal] = useState(null);
  const [moveDay, setMoveDay] = useState('');
  const [moveSlot, setMoveSlot] = useState('slot-1');
  const [endDay, setEndDay] = useState('');
  const [targetBookingId, setTargetBookingId] = useState(null);
  const [pops, setPops] = useState([]);
  const [poppingSlot, setPoppingSlot] = useState(null);
  const [justApprovedId, setJustApprovedId] = useState(null);

  const currentUserEmail = authUser?.email;

  const currentParticipantName =
    nickname ||
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split('@')[0] ||
    '회원';

  const isRegularMember = memberGrade === 'regular';

  const spawnPopAtElement = (type = 'attend', el, fallbackX, fallbackY) => {
    const emojis = POP_THEMES[type] || POP_THEMES.attend;
    let baseX = fallbackX ?? window.innerWidth / 2;
    let baseY = fallbackY ?? window.innerHeight * 0.55;
    if (el) {
      const rect = el.getBoundingClientRect();
      baseX = rect.left + rect.width / 2;
      baseY = rect.top + rect.height / 2;
    }
    const batch = Array.from({ length: 10 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 10 + (Math.random() - 0.5) * 0.35;
      const dist = 48 + Math.random() * 50;
      return {
        id: `${Date.now()}-${idx}-${Math.random()}`,
        emoji: emojis[idx % emojis.length],
        x: baseX,
        y: baseY,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 16,
        scale: 0.95 + Math.random() * 0.5
      };
    });
    setPops((prev) => [...prev, ...batch]);
  };

  const popBbyong = (type = 'bbyong', e, id = null) => {
    spawnPopAtElement(type, e?.currentTarget, e?.clientX, e?.clientY);
    if (id) {
      setBbyongId(id);
      setTimeout(() => setBbyongId((prev) => (prev === id ? null : prev)), 450);
    }
  };

  const blockRestrictedGuestAction = (featureName, e) => {
    if (!isGuest) return false;
    setGuestNotice(`게스트는 ${featureName} 이용이 불가합니다. 회원으로 전환해 주세요.`);
    popBbyong('bbyong', e, 'guest-lock');
    return true;
  };

  // The balance ledger is authoritative. Status messages are transient.
  const notifyPassChange = (label, detail) => setGuestNotice(label + ' · ' + detail);

  const activateFreshPostLessonCycle = () => {
    setPostLessonReminder((prev) => ({
      active: true,
      cycleCount: (prev.cycleCount || 0) + 1,
      elapsedDays: 0,
      lastUpdatedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    }));
  };

  const handleRoleSwitchClick = (e) => {
    popBbyong('bbyong', e, 'role-btn');
    if (roleView === 'admin') {
      setRoleView('student');
      return;
    }
    if (!currentUserEmail) {
      setGuestNotice('지정된 관리자 계정으로 먼저 로그인해 주세요.');
      return;
    }
    if (!isDesignatedAdminAccount) {
      setRoleView('student');
      setGuestNotice('관리자 화면은 지정된 관리자 계정만 이용할 수 있습니다.');
      return;
    }
    setRoleView('admin');
  };

  // A new authenticated identity remounts this component, including all drafts.
  useEffect(() => {
    if (authUser === undefined || !supabase) return;
    let active = true;
    let initial = true;
    let version = 0;
    let timer;

    function openNotification(adminAllowed) {
      const query = new URLSearchParams(window.location.search)
      let link = query.get('notice') && window.location.search
      try {
        if (!userId && link) sessionStorage.setItem('o51-notice',link)
        if (userId) {
          link ||= sessionStorage.getItem('o51-notice')
          sessionStorage.removeItem('o51-notice')
        }
      } catch { /* The current URL still works. */ }
      if (!userId || !link) return
      const params=new URLSearchParams(link)
      const [role,destination]= (params.get('view')||'').split('-')
      if (!['home','consult','pass','tours'].includes(destination)) return
      window.history.replaceState(null,'',window.location.pathname)
      if (role==='admin' && !adminAllowed) return
      const admin=role==='admin'
      setRoleView(admin?'admin':'student')
      setTab(destination==='consult'?'home':destination)
      setNotice({admin,id:params.get('notice'),event:params.get('event'),destination})
    }

    const refresh = async () => {
      const request = ++version;
      try {
        const closures = await supabase.rpc('o51_lesson_slots');
        if (!active || request !== version) return;
        if (closures.error) throw closures.error;
        let admin = false;
        let delegated = null;
        if (userId) {
          const { data, error } = await supabase.rpc('is_ocean51_admin');
          if (error) throw error;
          admin = data === true;
          if (!active || request !== version) return;
          if (admin) {
            const result = await supabase.rpc('o51_manager_ids');
            // Older installations support admin access before delegation is enabled.
            if (result.error && result.error.code !== 'PGRST202') throw result.error;
            if (Array.isArray(result.data)) delegated = result.data;
          }
          if (initial) await ensureMemberCloud(authUser);
        }
        const [sessions, trips, list, reservations, inquiries, charges, logs, history] = await Promise.all([
          fetchTrainingsCloud(admin), fetchToursCloud(),
          ...(userId ? [fetchMembersCloud(authUser), fetchBookingsCloud(authUser),
            fetchConsultationsCloud(authUser), fetchChargeRequestsCloud(authUser), fetchDiveLogsCloud(authUser),
            supabase.from('o51_pass_history').select('*').eq('auth_user_id', userId).order('created_at', {ascending:false}).limit(100)] : [])
        ]);
        if (!active || request !== version || saving.current) return;
        const closed = {};
        for (const {day, slot, state} of closures.data) (closed[day] ??= {})[slot] = state;
        setClosedSlotMap(closed);
        setTrainings(sessions);
        setTours(trips);
        if (userId) {
          const mine = row => row.authUserId === userId;
          const visible = row => admin || mine(row);
          const me = list.find(mine);
          if (!me) throw new Error('Missing member');
          if (history.error) throw history.error;
          setCreditHistory(history.data.map(row => ({
            id:row.id,
            label: (row.op_delta>0 ? '+' : '') + row.op_delta + ' DP · ' + (row.sp_delta>0 ? '+' : '') + row.sp_delta + ' BP',
            detail: '잔여 ' + row.op_balance + ' DP / ' + row.sp_balance + ' BP',
            time: new Date(row.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})
          })));
          setManagerIds(delegated);
          setAdmin(admin);
          if (!admin) setRoleView('student');
          setMembers(list.filter(visible));
          setSelectedMemberId(previous => list.some(m => m.id === previous) ? previous : me.id);
          setNickname(me.nickname);
          setOceanPass(me.oceanPass);
          if (me.oceanPass > 0) setPostLessonReminder(prev => prev.active ? {...prev,active:false} : prev);
          setServicePass(me.servicePass);
          setMemberGrade(me.grade);
          setBookings(reservations.filter(visible));
          setConsultations(inquiries.filter(visible));
          setChargeRequests(charges.filter(visible));
          setFreedivingLogs(logs.freediving);
          setScubaLogs(logs.scuba);
          if (initial && !me.nickname) {
            setIsSignupNicknamePrompt(true);
            setModal('nickname');
          }
        }
        if(initial) openNotification(admin);
        initial = false;
        setReady(true);
        setLoadError('');
      } catch (error) {
        if (active && request === version) setLoadError(error.code === 'PGRST202'
          ? '예약 시스템 업데이트 중 · 다시 시도' : '서버 동기화 실패 · 다시 시도');
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    reload.current = schedule;
    refresh();
    const unsubscribe = userId ? subscribeOcean51Realtime(authUser, schedule) : null;
    const onFocus = () => { setToday(todayInSeoul()); setLessonClock(Date.now()); schedule(); };
    window.addEventListener('focus', onFocus);
    const interval = setInterval(() => {
      if (!document.hidden && !saving.current) onFocus();
    }, 60000);
    return () => {
      active = false;
      unsubscribe?.();
      window.removeEventListener('focus', onFocus);
      clearTimeout(timer);
      clearInterval(interval);
      reload.current = () => {};
    };
  }, [authUser, userId]);

  useEffect(() => {
    if (!userId) return;
    writeStorageJson(accountKey(userId, 'reminder'), postLessonReminder);
    writeStorageJson(accountKey(userId, 'quests'), quests);
    writeStorageJson(accountKey(userId, 'specialties'), specialties.map(({id,cleared}) => ({id,cleared})));
  }, [userId, postLessonReminder, quests, specialties]);

  // Refresh when entering the calendar, including guests without realtime subscriptions.
  useEffect(() => {
    document.scrollingElement?.scrollTo({top:0, behavior:'instant'});
    if (lastTab.current !== tab && (tab === 'pass' || tab === 'courses')) reload.current();
    lastTab.current = tab;
  }, [tab]);

  const applyMember = member => {
    setMembers(prev => prev.map(m => m.id === member.id ? member : m));
    if (member.authUserId !== userId) return;
    setMemberGrade(member.grade);
    setOceanPass(member.oceanPass);
    setServicePass(member.servicePass);
  };

  useEffect(() => {
    if (pops.length === 0) return;
    const timer = setTimeout(() => setPops((prev) => prev.slice(1)), 900);
    return () => clearTimeout(timer);
  }, [pops]);

  useEffect(() => {
    if (!guestNotice) return;
    const t = setTimeout(() => setGuestNotice(''), 3200);
    return () => clearTimeout(t);
  }, [guestNotice]);

  useEffect(()=>{
    if (notice?.admin && notice.destination==='consult') {
      document.getElementById('inquiries')?.scrollIntoView?.({block:'center'})
    }
  },[notice])
  const detail=notice && allBookings.find(b=>b.id===notice.id && b.authUserId===userId)
  const prepareGoogleSignIn = useCallback(() => {
    try {
      if (tab === 'pass') sessionStorage.setItem(lessonReturnKey, String(Date.now() + 600000))
      else sessionStorage.removeItem(lessonReturnKey)
    } catch { /* Login still works if storage is blocked. */ }
    return () => {
      try { sessionStorage.removeItem(lessonReturnKey) } catch { /* Storage disabled. */ }
    }
  }, [tab])
  const handleGoogleAuthClick = action(async (e) => {
    popBbyong('bbyong', e, 'google-auth-btn');
    if (!isSupabaseConfigured || !supabase) {
      setGuestNotice('Supabase 환경 변수를 확인해 주세요.');
      return;
    }
    const clearReturn = prepareGoogleSignIn()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/' }
    });
    if (error) {
      clearReturn()
      setGuestNotice('Google 로그인에 실패했습니다. 다시 시도해 주세요.')
    }
  }, false);

  const handleLogoutClick = action(async (e) => {
    popBbyong('bbyong', e, 'logout-btn');
    try {await disconnectDevice()} catch { /* Do not block sign-out on notification service errors. */ }
    const { error } = await supabase.auth.signOut({scope:'local'});
    if (error) setGuestNotice('로그아웃 실패 · 다시 시도해 주세요.');
  }, false);

  const openNicknameModal = (e) => {
    popBbyong('bbyong', e, 'open-nickname-btn');
    setNicknameInput(nickname || '');
    setIsSignupNicknamePrompt(false);
    setModal('nickname');
  };

  const handleSaveNickname = action(async (e) => {
    e.preventDefault();
    const cleaned = nicknameInput.trim();
    if (!cleaned) return;
    applyMember(await saveNicknameCloud(authUser, cleaned));
    setNickname(cleaned);
    setModal(null);
    setIsSignupNicknamePrompt(false);
    popBbyong('approve', e, 'save-nickname-btn');
  });

  const clampDayToMonth = (yr, mo, day) => Math.min(day, new Date(yr, mo, 0).getDate());

  const cycleCalendarYear = (direction, e) => {
    const nextYr = selectedYear + direction;
    setSelectedYear(nextYr);
    setSelectedDay((d) => clampDayToMonth(nextYr, selectedMonth, d));
    popBbyong('bbyong', e, `cycle-year-${direction}`);
  };

  const cycleCalendarMonth = (direction, e) => {
    let nextMo = selectedMonth + direction;
    let nextYr = selectedYear;
    if (nextMo > 12) {
      nextMo = 1;
      nextYr++;
    } else if (nextMo < 1) {
      nextMo = 12;
      nextYr--;
    }
    setSelectedYear(nextYr);
    setSelectedMonth(nextMo);
    setSelectedDay((d) => clampDayToMonth(nextYr, nextMo, d));
    popBbyong('bbyong', e, `cycle-month-${direction}`);
  };

  const daysInSelectedMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const calDays = Array.from({ length: daysInSelectedMonth }, (_, i) => i + 1);
  const leadingBlanks = Array.from({ length: new Date(selectedYear, selectedMonth - 1, 1).getDay() }, () => null);
  const selectedDateKey = buildDateKey(selectedYear, selectedMonth, selectedDay);
  const isSelectedDatePast = isPastDateKey(selectedDateKey);
  const isFullClosed = !ready || Boolean(loadError) || tours.some(t => t.status === 'published' && getTourDatesInPeriod(t.period).includes(selectedDateKey));
  const slotStates = closedSlotMap[selectedDateKey] || {};
  const closedSlotsForDay = Object.keys(slotStates);
  const selectedSlotId = closedSlotsForDay.includes(preferredSlot)
    ? TIME_SLOTS.find(s => !closedSlotsForDay.includes(s.id))?.id ?? preferredSlot
    : preferredSlot;
  const cannotBook = isGuest || isFullClosed || closedSlotsForDay.includes(selectedSlotId) || isSelectedDatePast || oceanPass < 1;

  const selectedCourseObj = courses.find((c) => c.id === selectedCourseId) || courses.find(c => c.id === 'fd-lv12');

  const tourDateMap = tours
    .filter((t) => t.status !== 'cancelled')
    .reduce((acc, tr) => {
      getTourDatesInPeriod(tr.period).forEach((k) => {
        if (!acc[k]) acc[k] = [];
        acc[k].push(tr);
      });
      return acc;
    }, {});

  const upcomingTrainings = trainings.filter(tr => tr.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const trainingDateMap = trainings
    .filter((tr) => tr.isOpen)
    .reduce((acc, tr) => {
      if (!acc[tr.date]) acc[tr.date] = [];
      acc[tr.date].push(tr);
      return acc;
    }, {});

  const lessonBookings = bookings.filter((b) => b.category !== 'training' && b.category !== 'tour' && ['approved','pending'].includes(b.status));
  const activeBookings = bookings.filter((b) => ['approved','pending'].includes(b.status));
  const myHomeBookings = bookings.filter((b) => b.status !== 'declined');

  const spentOpSlots = Math.max(0, Math.min(3, 3 - oceanPass));
  const consecutiveDiscountPct = Math.min(10, servicePass * 5);

  const lessonEnded = booking => {
    if (booking.date !== today) return booking.date < today;
    const endHour = {'slot-1':13, 'slot-2':17}[booking.slotId];
    return endHour && lessonClock >= Date.parse(today + 'T' + endHour + ':00:00+09:00');
  };
  const lessonApplications = bookings.filter(b => ['freediving','scuba','hybrid'].includes(b.category));
  const pastLessons = lessonApplications.filter(lessonEnded);
  const newLessons = lessonApplications.filter(b => !lessonEnded(b) && ['approved','pending'].includes(b.status));
  const visibleLessons = showPastLessons ? pastLessons : newLessons;

  const getSlotObj = (slotId) => TIME_SLOTS.find((s) => s.id === slotId) || TIME_SLOTS[0];
  const getVenueObj = (venueId) => VENUES.find((v) => v.id === venueId) || VENUES[0];

  const handleApplyLessonWithOp = action(async (e) => {
    if (blockRestrictedGuestAction('강습 신청', e)) return;
    if (roleView === 'student' && isSelectedDatePast) {
      setGuestNotice('지난 일정에는 수강생 예약이 불가합니다.');
      return;
    }
    if (oceanPass < 1) {
      setModal('shortage');
      return;
    }
    if (isFullClosed || closedSlotsForDay.includes(selectedSlotId)) {
      setGuestNotice('마감된 날짜/시간대에는 강습 신청이 불가합니다.');
      return;
    }

    const slotObj = getSlotObj(selectedSlotId);
    const customTitle = `[강습 신청] ${slotObj.label} · 1 DP`;
    const nextOp = oceanPass - 1;
    const targetSlot = Math.min(3, Math.max(1, 3 - nextOp));
    const targetEl = document.getElementById('pass-slot-' + targetSlot);

    if (canSyncCloud(authUser)) {
      const rpcResult = await requestLessonBookingAtomicCloud({
        bookingDate: selectedDateKey,
        applicantName: currentParticipantName,
        customTitle,
        slotId: selectedSlotId,
        venueId: selectedVenueId,
        peopleCount: 1,
        consultRequired: slotObj.consult
      });
      const updatedOp = rpcResult?.member?.oceanPass ?? nextOp;
      const updatedSp = rpcResult?.member?.servicePass ?? servicePass;
      setOceanPass(updatedOp);
      setServicePass(updatedSp);
      if (rpcResult?.member) {
        setMembers((prev) => prev.map((m) => (m.id === rpcResult.member.id || m.authUserId === rpcResult.member.authUserId ? rpcResult.member : m)));
      }
      if (rpcResult?.booking) {
        setBookings(prev => mergeById(prev, rpcResult.booking));
      }
      setGuestNotice('강습 신청이 완료되었습니다. 관리자 승인 후 확정됩니다.');
      setPoppingSlot(targetSlot);
      setTimeout(() => setPoppingSlot(null), 420);
      spawnPopAtElement('request', targetEl, e?.clientX, e?.clientY);
      return;
    }

  });

  const handleCancelPendingLesson = action(async (bookingId, e) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target || target.status !== 'pending') return;
    if (canSyncCloud(authUser)) {
      const rpcResult = await cancelPendingLessonAtomicCloud(bookingId);
      const refundOp = rpcResult?.refundedOp ?? (target.opSpent || 0);
      if (rpcResult?.member) {
        setOceanPass(rpcResult.member.oceanPass ?? oceanPass);
        setServicePass(rpcResult.member.servicePass ?? servicePass);
        setMembers((prev) => prev.map((m) => (m.id === rpcResult.member.id || m.authUserId === rpcResult.member.authUserId ? rpcResult.member : m)));
      } else if (refundOp > 0) {
        setOceanPass((prevOp) => prevOp + refundOp);
      }
      if (refundOp > 0) notifyPassChange(`승인 대기 강습 취소 (+${refundOp} DP 반환)`, `${formatMonthDayWeekday(target.date)} 신청 취소`);
      setBookings((prev) => prev.filter((b) => b.id !== bookingId));
      popBbyong('change', e, `cancel-pending-${bookingId}`);
      return;
    }

  });

  const handleCancelOrChangeWithRule = action(async (modeType, e) => {
    if (blockRestrictedGuestAction('강습 취소', e)) return;
    const isSameDay = modeType === 'sameDay';

    if (targetBookingId && canSyncCloud(authUser)) {
      const rpcResult = await applyLessonRuleAtomicCloud(targetBookingId, modeType, null);
      const nextOp = rpcResult?.member?.oceanPass ?? oceanPass;
      const nextSp = rpcResult?.member?.servicePass ?? servicePass;
      const usedSp = rpcResult?.usedSp ?? 0;
      const usedOp = rpcResult?.usedOp ?? 0;

      setOceanPass(nextOp);
      setServicePass(nextSp);
      if (rpcResult?.member) {
        setMembers((prev) => prev.map((m) => (m.id === rpcResult.member.id || m.authUserId === rpcResult.member.authUserId ? rpcResult.member : m)));
      }
      if (rpcResult?.booking) {
        setBookings((prev) => prev.map((b) => (b.id === rpcResult.booking.id ? rpcResult.booking : b)));
      }
      setCombo(0);

      const reasonLabel = isSameDay ? '당일 취소(2 BP 또는 1 DP 차감)' : '사전 취소(1 BP 또는 1 DP 차감)';
      const deductText = [
        `1 DP 반환`,
        usedSp > 0 ? `${usedSp} BP 차감` : '',
        usedOp > 0 ? `BP 부족분 ${usedOp} DP 차감` : ''
      ]
        .filter(Boolean)
        .join(' · ');
      notifyPassChange(`${reasonLabel} (${deductText})`, `잔여 패스: ${nextOp} DP / ${nextSp} BP`);
      if (nextOp === 0 && bookings.some((b) => b.status === 'done' && b.category !== 'training')) {
        activateFreshPostLessonCycle();
      }
      popBbyong('change', e, targetBookingId);
      setModal(null);
      return;
    }

  });

  const handleMove = action(async () => {
    const {member,booking} = await moveLessonCloud(targetBookingId,moveDay,moveSlot);
    applyMember(member);
    setBookings(prev => mergeById(prev.filter(row => row.id !== targetBookingId),booking));
    setModal(null);
    setGuestNotice('일정을 변경했습니다. 관리자가 수락하면 예약이 확정됩니다.');
  });

  const handleFinish = action(async (bk, result) => {
    const warning = result === 'no_show'
      ? '노쇼를 확정하면 2 BP를 차감하고 1 DP를 반환합니다. 2 BP 미만이면 BP를 보존하고 예약한 1 DP만 사용합니다.'
      : '출석을 확정합니다. 과정 전체 종료일은 회원 관리에서 별도 등록합니다.';
    if (!window.confirm([bk.applicantName, bk.date, getSlotObj(bk.slotId).label, warning].join('\\n'))) return;
    const saved = await finishLessonCloud(bk.id,result);
    setBookings(prev => mergeById(prev,saved));
    setGuestNotice(result === 'no_show' ? '노쇼 처리가 완료됐습니다.' : '출석을 기록했습니다.');
  });

  const handleEndCourse = action(async () => {
    if (!endDay || endDay > today || !activeAdminMember || activeAdminMember.id !== selectedMemberId) return;
    const name = activeAdminMember.nickname || activeAdminMember.name || activeAdminMember.email;
    if (!window.confirm(name + ' · 강습 종료일 ' + endDay + '\\n이날까지 지급된 무료 BP에 3개월 유효기간을 설정합니다. 이미 기간이 지났다면 즉시 만료됩니다. 등록할까요?')) return;
    applyMember(await endCourseCloud(selectedMemberId,endDay));
    setEndDay('');
    setGuestNotice('강습 종료일을 등록했습니다.');
  });

  const handleDecision = action(async (bookingId, decision, e) => {
    const booking=bookings.find(b=>b.id===bookingId)
    const eveningLesson=decision==='approved' && booking?.slotId==='slot-3' && !['training','tour'].includes(booking.category)
    if (eveningLesson && !evening[bookingId]) return setGuestNotice('3부 시작 시간을 입력해 주세요.')
    const saved = await updateBookingCloud(bookingId, {status: decision,lessonTime:eveningLesson ? evening[bookingId] : undefined});
    setBookings(prev => mergeById(prev, saved));
    if (decision === 'approved') {
      setJustApprovedId(bookingId);
      setTimeout(() => setJustApprovedId(null), 900);
    }
    popBbyong(decision === 'approved' ? 'approve' : 'change', e, bookingId);
  });

  const handleSubmitChargeRequest = action(async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('패스 충전 요청', e)) return;
    const qty = Number(requestChargeCount);
    const unitPrice = chargeMode === 'sp' ? SP_CHARGE_UNIT_PRICE : 50000;
    const unitLabel = chargeMode === 'sp' ? 'BP' : 'DP';
    if (!Number.isSafeInteger(qty) || qty < 1 || qty * unitPrice > 2147483647) return setGuestNotice('충전 수량을 확인해 주세요.');
    const draftReq = {
      memberId: members.find(m => m.authUserId === userId)?.id,
      authUserId: authUser?.id || null,
      memberName: currentParticipantName,
      memberEmail: authUser?.email || '',
      chargeType: chargeMode,
      count: qty,
      amount: qty * unitPrice,
      status: 'pending',
      createdAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    };
    const saved = await insertChargeRequestCloud(draftReq, authUser);
    setChargeRequests(prev => mergeById(prev, saved));
    setModal(null);
    setGuestNotice(`${unitLabel} 충전 요청(${qty} ${unitLabel} · ${(qty * unitPrice).toLocaleString()}원)이 접수되었습니다.`);
  });

  const handleDecideChargeRequest = action(async (reqId, decision, e) => {
    const request = chargeRequests.find(r => r.id === reqId);
    if (request?.status !== 'pending') return;
    if (decision === 'approved') {
      const amount = request.amount.toLocaleString('ko-KR');
      if (!window.confirm(`${request.memberName} · ${amount}원 입금을 확인하셨나요?\n${request.count} ${request.chargeType.toUpperCase()}를 지급합니다.`)) return;
      const { member, chargeRequest } = await approveChargeRequestAtomicCloud(reqId);
      applyMember(member);
      setChargeRequests(prev => mergeById(prev, chargeRequest));
      notifyPassChange('충전 승인', request.memberName + ' +' + request.count + ' ' + request.chargeType.toUpperCase());
    } else {
      const saved = await updateChargeRequestCloud(reqId, {status:'declined'});
      setChargeRequests(prev => mergeById(prev, saved));
    }
    popBbyong('approve', e, reqId);
  });

  const handleChangeSelectedMemberGrade = action(async (grade, e) => {
    applyMember(await setGradeCloud(selectedMemberId, grade));
    popBbyong('approve', e, 'grade');
  });

  const handleGrantCourseCoins = action(async (e) => {
    const addOp = Math.max(0, Number(grantOpInput) || 0);
    const addSp = Math.max(0, Number(grantSpInput) || 0);
    if (![addOp,addSp].every(Number.isSafeInteger) || !(addOp || addSp)) return setGuestNotice('지급 개수를 정수로 입력해 주세요.');
    const preset = COURSE_COIN_PRESETS.find((p) => p.id === selectedPresetId) || COURSE_COIN_PRESETS[0];
    const note = preset.label + ' (+' + addOp + 'DP/+' + addSp + 'BP)';
    applyMember(await adjustMemberPassesAtomicCloud(selectedMemberId, addOp, addSp, preset.id === 'manual' ? null : note));
    notifyPassChange('코스 지급', note);
    popBbyong('approve', e, 'grant-course-coins-btn');
  });

  const handleDeductMemberCoins = action(async (e) => {
    const subOp = Math.max(0, Number(deductOpInput) || 0);
    const subSp = Math.max(0, Number(deductSpInput) || 0);
    if (![subOp,subSp].every(Number.isSafeInteger) || !(subOp || subSp)) return setGuestNotice('차감 개수를 정수로 입력해 주세요.');
    applyMember(await adjustMemberPassesAtomicCloud(selectedMemberId, -subOp, -subSp, null));
    notifyPassChange('패스 차감', subOp + ' DP / ' + subSp + ' BP');
    popBbyong('change', e, 'deduct');
  });
  const handleCreateTraining = action(async (e) => {
    e.preventDefault();
    if (!trTimeLabel) return setGuestNotice('트레이닝 시간을 설정하세요.')
    const draftTr = {
      date: selectedDateKey,
      timeLabel: trTimeLabel,
      venueId: trVenueId,
      title: trTitle.trim() || '정기 트레이닝 세션',
      unlimited: trUnlimited,
      capacity: trUnlimited ? null : Math.max(1, Number(trCapacity) || 1),
      enrolled: 1,
      participants: [],
      isOpen: true
    };
    const saved = await insertTrainingCloud(draftTr, authUser);
    const createdTraining = {...saved,host:{user_id:userId,host_name:currentParticipantName}};
    setTrainings(prev => mergeById(prev, createdTraining));
    setTrainingPage(1);
    setOpenTrainingsBox(true);
    popBbyong('approve', e, createdTraining.id);
  });

  const toggleTrainingOpen = action(async (id, e) => {
    popBbyong('bbyong', e, `tr-open-${id}`);
    const target = trainings.find((t) => t.id === id);
    const nextOpen = target ? !target.isOpen : false;
    const updated = await updateTrainingCloud(id, {isOpen: nextOpen});
    setTrainings(prev => mergeById(prev, {...updated,host:target?.host}));
  });

  const handleDeleteTraining = action(async (trItem, e) => {
    await deleteTrainingCloud(trItem.id);
    setTrainings(prev => prev.filter(t => t.id !== trItem.id));
    popBbyong('change', e, trItem.id);
  });

  const isAlreadyJoinedTraining = tr => (tr.host && tr.host.user_id === userId) || bookings.some(b => b.category === 'training' &&
    b.trainingId === tr.id && b.authUserId === userId && ['pending','approved'].includes(b.status));

  const handleJoinTraining = action(async (trItem, e) => {
    if (!isLoggedInSession || !authUser) {
      setModal('loginRequired');
      popBbyong('bbyong', e, `tr-login-${trItem.id}`);
      return;
    }
    if (roleView === 'student' && isPastDateKey(trItem.date)) {
      setGuestNotice('지난 일정에는 수강생 예약이 불가합니다.');
      return;
    }
    if (!trItem.isOpen || isAlreadyJoinedTraining(trItem)) return;
    if (!memberGrade) return setGuestNotice('관리자에게 회원 등급 확인을 요청해 주세요.');
    if (!isRegularMember && servicePass < 1) {
      setChargeMode('sp');
      setRequestChargeCount('1');
      setModal('spShortage');
      return;
    }
    const title = trItem.title + ' · ' + formatTrainingDateTime12h(trItem.date, trItem.timeLabel);
    const result = await joinTrainingAtomicCloud(trItem.id, currentParticipantName, title);
    applyMember(result.member);
    setTrainings(prev => mergeById(prev, result.training));
    setBookings(prev => mergeById(prev, result.booking));
    notifyPassChange(result.member.grade === 'regular' ? '정회원 무료 참여' : '트레이닝 참여 (-1 BP)', title);
    popBbyong('attend', e, trItem.id);
  });

  const handleCancelTrainingJoin = action(async (tr, e) => {
    const {training,member,refundedSp} = await cancelTrainingAtomicCloud(tr.id, currentParticipantName);
    applyMember(member);
    setTrainings(prev => mergeById(prev, training));
    notifyPassChange(refundedSp ? '참여 취소 · 1 BP 반환' : '참여 취소 · BP 차감 없음', tr.title);
    setBookings(prev => prev.filter(b => !(b.category === 'training' && b.trainingId === tr.id && b.authUserId === userId)));
    popBbyong('change', e, tr.id);
  });

  const openConsultForCourse = (courseObj, e) => {
    const targetCourse = courseObj || selectedCourseObj;
    popBbyong('request', e, `consult-${targetCourse.id}`);
    setSelectedCourseId(targetCourse.id);
    setConsultCourse(targetCourse);
    setConsultSubmitted(false);
    setAnalogConsultText(`성명:\n연락처:\n등록 상담 코스: ${targetCourse.name} (${targetCourse.base2Price})`);
    setModal('consult');
  };

  const handleSubmitConsult = action(async (e) => {
    e.preventDefault();
    if (!consultCourse || !analogConsultText.trim()) return;
    const draftConsult = {
      authUserId: authUser?.id || null,
      date: selectedDateKey,
      category: 'course',
      courseName: `${consultCourse.name} · ${consultCourse.base2Price}`,
      analogText: analogConsultText.trim(),
      isGuest,
      userEmail: authUser?.email || null,
      status: 'pending',
      adminReply: ''
    };
    const saved = await insertConsultationCloud(draftConsult, authUser);
    if (saved) setConsultations(prev => mergeById(prev, saved));
    setOpenConsultationsBox(true);
    setConsultSubmitted(true);
    popBbyong('request', e, 'consult-submit');
  });

  const handleSaveConsultReply = action(async (consultId, e) => {
    const draft = (consultReplyInputs[consultId] || '').trim();
    if (!draft) return;
    const updated = await updateConsultationCloud(consultId, {adminReply:draft, status:'answered'});
    setConsultations(prev => mergeById(prev, updated));
    setOpenConsultReplyId(null);
    popBbyong('approve', e, `cns-reply-${consultId}`);
  });

  const handleDeleteConsultation = action(async (consultId, e) => {
    popBbyong('change', e, `cns-del-${consultId}`);
    await deleteConsultationCloud(consultId);
    setConsultations(prev => prev.filter(c => c.id !== consultId));
  });

  const handleAddTour = action(async (e) => {
    e.preventDefault();
    if (!tourTitle.trim() || !tourPeriod.trim()) return;
    if (!validTourPeriod(tourPeriod)) return setGuestNotice('투어 기간을 YYYY.MM.DD ~ YYYY.MM.DD 순서로 입력해 주세요.');
    if (tourPhoto.busy) return;
    const draftTour = {
      photo: tourPhoto.src,
      title: tourTitle.trim(),
      period: tourPeriod.trim(),
      recruitmentNotice: tourRecruitmentNotice.trim() || '모집 안내',
      depositLabel: tourDepositLabel.trim() || '100,000원',
      totalFeeLabel: tourTotalFeeLabel.trim() || '890,000원',
      description: tourDesc.trim() || '상세 일정은 신청 후 안내드립니다.',
      status: 'published',
      unlimited: tourUnlimited,
      capacity: tourUnlimited ? null : Math.max(1, Number(tourCapacity) || 1),
      enrolled: Math.max(0, Number(tourInitialEnrolled) || 0)
    };
    const saved = await saveTour(() => insertTourCloud(draftTour, authUser), tourPhoto.src);
    setTourPhoto({});
    setTours(prev => mergeById(prev, saved));
    setTourTitle('');
    setTourDesc('');
    setTourInitialEnrolled(0);
    popBbyong('approve', e, saved.id);
  });

  const startEditingTour = (trItem, e) => {
    popBbyong('bbyong', e, `tour-edit-start-${trItem.id}`);
    setEditingVersion(trItem.version);
    setEditingTourId(trItem.id);
    setEditPhoto({});
    setEditTourTitle(trItem.title || '');
    setEditTourPeriod(trItem.period || '');
    setEditTourRecruitmentNotice(trItem.recruitmentNotice || '최대 8인 모집');
    setEditTourDepositLabel(trItem.depositLabel || '100,000원');
    setEditTourTotalFeeLabel(trItem.totalFeeLabel || '890,000원');
    setEditTourDesc(trItem.description || '');
    setEditTourUnlimited(Boolean(trItem.unlimited));
    setEditTourCapacity(trItem.capacity ?? 8);
    setEditTourEnrolled(trItem.enrolled ?? 0);
  };

  const handleSaveEditedTour = action(async (tourId, e) => {
    e.preventDefault();
    if (!editTourTitle.trim() || !editTourPeriod.trim()) return;
    if (!validTourPeriod(editTourPeriod)) return setGuestNotice('투어 기간을 YYYY.MM.DD ~ YYYY.MM.DD 순서로 입력해 주세요.');
    if (editPhoto.busy) return;
    const patch = {
      photo: editPhoto.src,
      title: editTourTitle.trim(),
      period: editTourPeriod.trim(),
      recruitmentNotice: editTourRecruitmentNotice.trim() || '모집 안내',
      depositLabel: editTourDepositLabel.trim() || '100,000원',
      totalFeeLabel: editTourTotalFeeLabel.trim() || '890,000원',
      description: editTourDesc.trim() || '상세 일정은 신청 후 안내드립니다.',
      unlimited: editTourUnlimited,
      capacity: editTourUnlimited ? null : Math.max(1, Number(editTourCapacity) || 1),
      enrolled: Math.max(0, Number(editTourEnrolled) || 0)
    };
    patch.version = editingVersion;
    const saved = await saveTour(() => updateTourCloud(tourId, patch), editPhoto.src);
    setTours(prev => mergeById(prev, saved));
    setEditingTourId(null);
    popBbyong('approve', e, `tour-edit-save-${tourId}`);
  });

  const handleDeleteTour = action(async (tourId, e) => {
    popBbyong('change', e, `tour-del-${tourId}`);
    await deleteTourCloud(tourId);
    if (editingTourId === tourId) setEditingTourId(null);
    setTours(prev => prev.filter(t => t.id !== tourId));
  });

  const handleRequestTourJoin = action(async (trItem, e) => {
    if (!isLoggedInSession || !authUser) {
      setModal('loginRequired');
      popBbyong('bbyong', e, `tour-login-${trItem.id}`);
      return;
    }
    const existing = bookings.find(
      (b) => b.authUserId === userId && b.category === 'tour' && b.tourId === trItem.id && b.status !== 'declined'
    );
    if (existing) return;

    const isFull = !trItem.unlimited && (trItem.enrolled || 0) >= (trItem.capacity || 0);
    if (isFull) {
      openConsultForCourse(
        {
          id: `tour-consult-${trItem.id}`,
          name: `[투어 모집 완료 문의] ${trItem.title}`,
          base2Price: formatTourOpenRange(trItem.period)
        },
        e
      );
      return;
    }

    const firstDate = getTourDatesInPeriod(trItem.period)[0];
    if (!firstDate || isPastDateKey(firstDate) || trItem.status !== 'published') return setGuestNotice('신청할 수 없는 일정입니다.');
    const draftBooking = {
      tourId: trItem.id,
      authUserId: authUser?.id || null,
      date: firstDate,
      applicantName: currentParticipantName,
      category: 'tour',
      customTitle: `[투어 참여] ${trItem.title}`,
      slotId: 'slot-1',
      venueId: selectedVenueId,
      peopleCount: 1,
      opSpent: 0,
      status: 'pending',
      isWaitlist: false,
      consultRequired: false
    };

    const saved = await insertBookingCloud(draftBooking, authUser);
    setBookings(prev => mergeById(prev, saved));
    setGuestNotice(`${trItem.title} 참여 요청이 접수되었습니다.`);
    popBbyong('attend', e, `tour-join-${trItem.id}`);
  });

  const handleCancelTourJoin = action(async (trItem, bookingObj, e) => {
    if (!bookingObj) return;
    await deleteBookingCloud(bookingObj.id);
    setBookings(prev => prev.filter(b => b.id !== bookingObj.id));
    setGuestNotice(`${trItem.title} 참여 요청이 취소되었습니다.`);
    popBbyong('change', e, `tour-cancel-${trItem.id}`);
  });

  const handleUpdateStatFromLog = action(async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('로그북 기록 변경', e)) return;
    const numeric = Number(newStatValue);
    if (!Number.isFinite(numeric) || numeric <= 0) return setGuestNotice('양수 기록을 입력해 주세요.');
    if (!logDate || logDate > todayInSeoul()) return setGuestNotice('오늘 또는 이전 날짜를 선택해 주세요.');
    const updatedVal = numeric;
    const labelMap = {
      sta: `STA ${updatedVal}초`,
      dyn: `DYN ${updatedVal}m`,
      fim: `FIM ${updatedVal}m`,
      cwt: `CWT ${updatedVal}m`,
      rescue: `레스큐수심 ${updatedVal}m`
    };
    const draftEntry = {
      logType: 'freediving',
      date: logDate,
      site: logSite.trim(),
      record: labelMap[targetStat],
      statKey: targetStat,
      statValue: updatedVal,
      note: sessionNote.trim()
    };
    const saved = await insertDiveLogCloud(draftEntry, authUser);
    const entry = {...draftEntry, id:saved.id};
    setFreedivingLogs(prev => mergeById(prev, entry));
    setSessionNote('');
    setNewStatValue('');
    setStarPulseKey((k) => k + 1);
    setLastGainBanner('저장 완료 · ' + labelMap[targetStat] + ' / 최고 ' + Math.max(numeric,stats[targetStat]));
  });

  const handleAddScubaLog = action(async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('스쿠버 로그북 저장', e)) return;
    if (!scDate || scDate > todayInSeoul() || !scSite.trim() || !scDepth.trim() || !scTime.trim()) return setGuestNotice('날짜, 장소, 수심, 시간을 입력해 주세요.');
    const draftEntry = {
      logType: 'scuba',
      date: scDate.trim() || TODAY_DATE_KEY,
      site: scSite.trim(),
      depth: scDepth.trim(),
      time: scTime.trim(),
      tank: scTank.trim() || '-',
      note: scNote.trim() || '스쿠버 로그 기록 완료'
    };
    const saved = await insertDiveLogCloud(draftEntry, authUser);
    const finalEntry = {...draftEntry, id:saved.id};
    setScubaLogs(prev => mergeById(prev, finalEntry));
    setScubaPage(1);
    setScNote('');
    popBbyong('specialty', e, finalEntry.id);
  });

  const renderStatusBadge = (status, isTrainingPassFree = false, isWaitlist = false) => {
    if (status === 'pending') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">{isWaitlist ? '⏳ 대기 요청' : '승인 대기'}</span>;
    if (status === 'approved') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-emerald-400 text-slate-950 shrink-0">{isTrainingPassFree ? '✨ 참여 확정' : '✨ 수락 완료'}</span>;
    if (status === 'no_show') return <span className="text-xs font-black text-rose-300">노쇼 확정</span>;
    if (status === 'done') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">출석 완료</span>;
    return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">반려됨</span>;
  };

  const renderCourseCardItem = (course, accentRing = 'ring-amber-300') => {
    const isPicked = selectedCourseId === course.id;
    return (
      <div
        key={course.id}
        role="button" tabIndex={0} aria-pressed={isPicked}
        onKeyDown={e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); setSelectedCourseId(course.id); } }}
        onClick={() => setSelectedCourseId(course.id)}
        className={`course-choice px-4 py-3.5 rounded-xl border text-left cursor-pointer transition ${
          course.featured ? 'bg-slate-950/90 border-amber-300/60' : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
        } ${isPicked ? `ring-1 ${accentRing}` : ''}`}
      >
        <div className="text-sm font-bold text-white leading-snug [word-break:keep-all]">{course.name}
          {course.detail && <small className="block mt-1 text-cyan-200">{course.detail}</small>}
        </div>
        <div className="course-prices">
          <div>2인 이상 등록 <b>{course.soloOnly ? '-' : course.base2Price}</b></div>
          <div>1인 개인 등록 <b>{course.soloPrice}</b></div>
        </div>
      </div>
    );
  };

  const renderLessonApplicationsCard = () => (
    <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3 space-y-2">
      <div className="text-xs font-black text-slate-200">
        {roleView === 'admin' ? '🛡️ 강습 신청 현황 (관리자 승인)' : '📋 강습 신청 현황'}
      </div>
      <div className="space-y-2">
        {lessonBookings.length === 0 ? (
          <div className="text-[11px] text-slate-400 px-2.5 py-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
            진행 중인 강습 신청이 없습니다.
          </div>
        ) : (
          lessonBookings.map((bk) => (
            <div
              key={bk.id}
              className={`p-2.5 rounded-xl border space-y-1.5 transition-all duration-300 ${bbyongId === bk.id ? 'bbyong-pop' : ''} ${
                bk.status === 'approved'
                  ? `bg-gradient-to-br from-emerald-500/25 via-teal-900/40 to-cyan-950/55 border-emerald-400/70 ${justApprovedId === bk.id ? 'approved-flash' : ''}`
                  : 'bg-slate-950/75 border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                  <span>{bk.customTitle || CATEGORY_LABELS[bk.category]}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/30 text-amber-200">
                    {bk.applicantName || '회원'} · {formatMonthDayWeekday(bk.date)} · {getVenueObj(bk.venueId).shortName}
                  </span>
                </div>
                {renderStatusBadge(bk.status, false, Boolean(bk.isWaitlist))}
              </div>

              {bk.status === 'pending' && !isGuest && roleView === 'student' && (
                <button
                  type="button"
                  onClick={(e) => handleCancelPendingLesson(bk.id, e)}
                  className="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black text-[11px] transition"
                >
                  신청 취소
                </button>
              )}

              {(roleView==='admin' || bk.status==='approved') && eveningField(bk)}
              {roleView === 'admin' && bk.status === 'pending' && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button type="button" onClick={(e) => handleDecision(bk.id, 'approved', e)} className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]">
                    수락
                  </button>
                  <button type="button" onClick={(e) => handleDecision(bk.id, 'declined', e)} className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                    반려
                  </button>
                </div>
              )}

              {roleView === 'admin' && bk.status === 'approved' && bk.date <= today && (
                <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                  <button type="button" onClick={() => handleFinish(bk,'attended')} className="rounded-lg bg-emerald-400 text-slate-950 py-2">출석 확정</button>
                  <button type="button" disabled={bk.date===today} onClick={() => handleFinish(bk,'no_show')} className="rounded-lg bg-rose-950 text-rose-200 disabled:opacity-60 py-2">
                    {bk.date===today ? '노쇼는 다음 날 확정' : '노쇼 확정'}
                  </button>
                </div>
              )}
              {bk.status === 'approved' && !isGuest && bk.authUserId === userId && bk.date >= today && (
                <div className="flex gap-2 text-[11px] font-bold">
                  {bk.date>today && <button type="button" className="flex-1 py-2 rounded-lg bg-slate-800 text-white"
                    onClick={() => {setMoveDay(bk.date); setMoveSlot(bk.slotId); setTargetBookingId(bk.id); setGuestNotice(''); setModal('move');}}>
                    일정 변경
                  </button>}
                  <button type="button" className="flex-1 py-2 rounded-lg bg-rose-950 text-rose-200"
                    onClick={() => {setTargetBookingId(bk.id); setModal(bk.date===today ? 'sameDay' : 'simple');}}>
                    {bk.date===today ? '당일 취소 · 2 BP 또는 1 DP' : '사전 취소 · 1 BP 또는 1 DP'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderHomeMyBookingsCard = () => {
    if (!isLoggedInSession || roleView !== 'student') return null;
    return (
      <div className="bg-slate-900/95 border border-amber-300/40 rounded-2xl p-3 space-y-2">
        <button
          type="button"
          onClick={() => setOpenHomeBookingsBox((v) => !v)}
          className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
        >
          <span>📋 나의 예약 현황 ({myHomeBookings.length}건)</span>
          <span className="text-[10px] text-slate-400">{openHomeBookingsBox ? '접기 ▲' : '펼치기 ▼'}</span>
        </button>

        {openHomeBookingsBox && (
          <div className="space-y-1.5 pt-0.5">
            {myHomeBookings.length === 0 ? (
              <div className="text-[11px] text-slate-400 px-2.5 py-2 rounded-xl bg-slate-950/75 border border-slate-800">
                현재 예약 내역이 없습니다.
              </div>
            ) : (
              myHomeBookings.map((bk) => (
                <div
                  key={bk.id}
                  className="p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1 text-[11px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-extrabold text-white leading-snug">
                      {bk.customTitle || CATEGORY_LABELS[bk.category]}
                    </div>
                    {renderStatusBadge(bk.status, bk.category === 'training', Boolean(bk.isWaitlist))}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {formatMonthDayWeekday(bk.date)} · {getVenueObj(bk.venueId).shortName}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  const renderConsultationsCard = () => (
    <div className="bg-slate-900/95 border border-amber-400/35 rounded-2xl p-3 space-y-1.5">
      <button
        type="button"
        onClick={() => (roleView === 'student' ? setOpenConsultationsBox((v) => !v) : undefined)}
        className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
      >
        <span>💬 상담 신청 내역 ({consultations.length}건)</span>
        {roleView === 'student' && (
          <span className="text-[10px] text-slate-400">{openConsultationsBox ? '접기 ▲' : '펼치기 ▼'}</span>
        )}
      </button>
      {(roleView === 'admin' || openConsultationsBox) && (
        <div className="space-y-1.5 pt-1">
          {consultations.length === 0 ? (
            <div className="text-[11px] text-slate-400 px-2.5 py-2 rounded-xl bg-slate-950/70 border border-slate-800">
              접수된 상담 신청이 없습니다.
            </div>
          ) : (
            consultations.map((cns) => (
              <div key={cns.id} className="p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-white truncate">{cns.courseName}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] text-slate-400">{formatMonthDayWeekday(cns.date)}</span>
                    {roleView === 'admin' && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConsultation(cns.id, e)}
                        className="px-1.5 py-0.5 rounded bg-rose-500/20 text-[10px] font-black text-rose-200 border border-rose-500/40"
                      >
                        삭제
                      </button>
                    )}
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-200 bg-slate-900/90 p-2 rounded-lg border border-slate-800/80 text-[11px]">
                  {cns.analogText}
                </pre>
                {cns.adminReply && (
                  <div className="text-[10px] text-amber-300 font-bold">↳ 답변: {cns.adminReply}</div>
                )}
                {roleView === 'admin' && (
                  <div className="pt-0.5 space-y-1">
                    {openConsultReplyId === cns.id ? (
                      <>
                        <input
                          type="text"
                          value={consultReplyInputs[cns.id] ?? cns.adminReply ?? ''}
                          onChange={(e) => setConsultReplyInputs((prev) => ({ ...prev, [cns.id]: e.target.value }))}
                          placeholder="답장 메모 입력"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[10px] text-white"
                        />
                        <button
                          type="button"
                          onClick={(e) => handleSaveConsultReply(cns.id, e)}
                          className="w-full py-1 rounded-lg bg-amber-300 text-slate-950 font-black text-[10px]"
                        >
                          저장
                        </button>
                      </>
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setOpenConsultReplyId(cns.id)}
                          className="px-2 py-0.5 rounded bg-amber-300/20 text-amber-200 border border-amber-300/35 text-[10px] font-black"
                        >
                          답장 메모
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  const activeAdminMember = members.find((m) => m.id === selectedMemberId) || members[0];
  const activeAdminMemberGrade = activeAdminMember?.grade;

  const isManager = managerIds?.includes(activeAdminMember?.id);
  const toggleManager = action(async () => {
    if (!activeAdminMember || !managerIds || activeAdminMember.authUserId === userId) return;
    const name = activeAdminMember.nickname || activeAdminMember.email;
    if (!window.confirm(name + ' 계정의 메니져 권한을 ' + (isManager ? '해제' : '위임') + '하시겠습니까?')) return;
    const {error} = await supabase.rpc('o51_set_manager', {p_id:activeAdminMember.id, p_enabled:!isManager});
    if (error) throw error;
  });

  const renderAdminCoinBox = () => (
    <div className="bg-slate-900/95 border border-amber-400/45 rounded-2xl p-3 space-y-2">
      <button
        type="button"
        onClick={() => setOpenAdminCoinBox((v) => !v)}
        className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
      >
        <span>🪙 회원 코인 지급 / 차감 &amp; 등급 관리</span>
        <span className="text-[10px] text-slate-400">{openAdminCoinBox ? '접기 ▲' : '펼치기 ▼'}</span>
      </button>

      {openAdminCoinBox && (
        <div className="space-y-2 pt-1">
          <select
            value={selectedMemberId}
            onChange={(e) => {setSelectedMemberId(e.target.value); setEndDay('');}}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                [{managerIds?.includes(m.id) ? '메니져' : gradeLabel(m.grade)}] {m.nickname || m.name || m.email} · {m.oceanPass ?? 0} DP / {m.servicePass ?? 0} BP
              </option>
            ))}
          </select>

          {activeAdminMember && (
            <div className="p-2 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-bold">회원 등급</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    activeAdminMemberGrade === 'regular'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-sky-400/20 text-sky-200 border border-sky-400/40'
                  }`}
                >
                  {!activeAdminMemberGrade ? '등급 미지정' : activeAdminMemberGrade === 'regular' ? '정회원 (트레이닝 무료)' : '준회원 (최초 가입 2 BP · 1 BP/회)'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={(e) => handleChangeSelectedMemberGrade('associate', e)}
                  className={`py-1.5 rounded-lg text-[10px] font-black border transition ${
                    activeAdminMemberGrade === 'associate'
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  준회원 전환
                </button>
                <button
                  type="button"
                  onClick={(e) => handleChangeSelectedMemberGrade('regular', e)}
                  className={`py-1.5 rounded-lg text-[10px] font-black border transition ${
                    activeAdminMemberGrade === 'regular'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  정회원 전환
                </button>
                {managerIds && activeAdminMember.authUserId !== userId && (
                  <button type="button" onClick={toggleManager}
                    className="col-span-2 rounded-lg bg-cyan-900 text-cyan-100 py-2 text-xs font-bold">
                    {isManager ? '메니져 해제' : '메니져 위임'}
                  </button>
                )}
              </div>
              <div className="border-t border-slate-700 pt-2 text-[11px] text-slate-300">
                <label htmlFor="course-end" className="font-bold text-white">강습 종료일 등록</label>
                {activeAdminMember.courseEndedOn && <p>최근 종료일 {activeAdminMember.courseEndedOn}</p>}
                <p className="my-1">종료일까지 지급된 무료 BP만 3개월 후 만료됩니다.</p>
                <div className="flex gap-1">
                  <input id="course-end" type="date" value={endDay} max={today} onChange={e => setEndDay(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg p-2 bg-slate-800 text-white" />
                  <button type="button" disabled={!endDay || endDay>today || endDay<=activeAdminMember.courseEndedOn}
                    onClick={handleEndCourse} className="rounded-lg bg-amber-300 px-3 font-black text-slate-950 disabled:opacity-40">종료 등록</button>
                </div>
              </div>
            </div>
          )}

          <select
            value={selectedPresetId}
            onChange={(e) => {
              setSelectedPresetId(e.target.value);
              const pr = COURSE_COIN_PRESETS.find((x) => x.id === e.target.value);
              if (pr) {
                setGrantOpInput(String(pr.op));
                setGrantSpInput(String(pr.sp));
              }
            }}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-amber-200"
          >
            {COURSE_COIN_PRESETS.map((pr) => (
              <option key={pr.id} value={pr.id}>{pr.label} {pr.manual ? '(수량 직접 입력)' : `(${pr.op} DP · ${pr.sp} BP)`}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <PassInput label="지급 DP" value={grantOpInput} onChange={setGrantOpInput} />
            <PassInput label="지급 BP" value={grantSpInput} onChange={setGrantSpInput} />
          </div>
          <button type="button" onClick={handleGrantCourseCoins} className="w-full py-2 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
            코인 지급
          </button>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <PassInput label="차감 DP" value={deductOpInput} onChange={setDeductOpInput} />
            <PassInput label="차감 BP" value={deductSpInput} onChange={setDeductSpInput} />
          </div>
          <button type="button" onClick={handleDeductMemberCoins} className="w-full py-1.5 rounded-xl bg-rose-500/20 text-rose-200 border border-rose-500/40 font-black text-xs">
            패스 차감
          </button>
        </div>
      )}
    </div>
  );

  const renderSharedCalendar = (calendarKeyPrefix = 'cal') => (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
      <div className="calendar-tools">
        <button type="button" aria-label={`오늘 ${formatMonthDayWeekday(today)}로 이동`}
          className="justify-self-start text-left font-bold leading-tight text-cyan-300"
          onClick={() => {
            setSelectedYear(TODAY_YEAR);
            setSelectedMonth(TODAY_MONTH);
            setSelectedDay(TODAY_DAY);
          }}>
          <span className="block text-[10px]">오늘</span>
          <span className="block whitespace-nowrap text-xs text-white">{formatMonthDayWeekday(today).replace('월 ','.').replace('일','')}</span>
        </button>
        <CalendarPicker unit="월" value={selectedMonth} onStep={cycleCalendarMonth} />
        <CalendarPicker unit="년" value={selectedYear} onStep={cycleCalendarYear} />
      </div>

      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-500">
        {WEEKDAY_NAMES.map((d) => <div key={d}>{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {leadingBlanks.map((_, idx) => <div key={`b-${idx}`} className="h-8" />)}
        {calDays.map((day) => {
          const dk = buildDateKey(selectedYear, selectedMonth, day);
          const isPast = isPastDateKey(dk);
          const isDisabledForStudent = roleView === 'student' && isPast;
          const isSelected = selectedDay === day && !isDisabledForStudent;
          const isToday = dk === TODAY_DATE_KEY;
          const hasBooking = activeBookings.some((b) => b.date === dk);
          const dayStates = Object.values(closedSlotMap[dk] || {});
          const hasTraining = Boolean(trainingDateMap[dk]?.length);
          const hasTour = Boolean(tourDateMap[dk]?.length);
          return (
            <button
              key={day}
              type="button"
              disabled={isDisabledForStudent}
              onClick={(e) => {
                setSelectedDay(day);
                popBbyong('bbyong', e, `${calendarKeyPrefix}-${dk}`);
              }}
              className={`h-8 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition ${
                isDisabledForStudent
                  ? 'bg-slate-900/40 text-slate-600 border border-slate-800/50 cursor-not-allowed opacity-50'
                  : hasTraining
                  ? `bg-emerald-300 text-slate-950 font-black ${isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-950' : ''}`
                  : isSelected
                  ? 'bg-cyan-400 text-slate-950 font-black'
                  : isToday
                  ? 'bg-violet-500/30 text-violet-100 border border-violet-300/70'
                  : 'bg-slate-800/45 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span>{day}</span>
              <div className="flex items-center gap-0.5 mt-0.5">
                {dayStates.includes('pending') && <span aria-label="강습 신청 중" className="w-1.5 h-1.5 rounded-full bg-amber-300" />}
                {(dayStates.includes('approved') || dayStates.includes('training')) && <span aria-label="예약 마감 시간대 있음" className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                {!isDisabledForStudent && ((hasBooking && !dayStates.length) || hasTraining || hasTour) && (
                  <span className={`w-1 h-1 rounded-full ${isSelected || hasTraining ? 'bg-slate-950' : 'bg-emerald-400'}`} />
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex justify-center gap-3 text-[10px] font-bold text-slate-200">
        <span><span className="text-amber-300">●</span> 강습 신청 중</span>
        <span><span className="text-rose-400">●</span> 예약 마감 시간대 있음</span>
        <span><span className="text-emerald-300">■</span> 정기 트레이닝</span>
      </div>
    </div>
  );

  const pageSize = 3;
  const totalTrainingPages = Math.max(1, Math.ceil(trainings.length / pageSize));
  const safeTrainingPage = Math.min(trainingPage, totalTrainingPages);
  const pagedTrainings = trainings.slice((safeTrainingPage - 1) * pageSize, safeTrainingPage * pageSize);

  const scubaPageSize = 5;
  const totalScubaPages = Math.max(1, Math.ceil(scubaLogs.length / scubaPageSize));
  const safeScubaPage = Math.min(scubaPage, totalScubaPages);
  const pagedScubaLogs = scubaLogs.slice((safeScubaPage - 1) * scubaPageSize, safeScubaPage * scubaPageSize);

  const levelList = FEDERATION_LEVELS[federation] || FEDERATION_LEVELS.PADI;
  const activeLevelObj = levelList[selectedLevelIdx] || levelList[0];

  return (
    <div data-theme={ocean?'ocean':'classic'} className="min-h-screen bg-[#071120] text-white flex justify-center font-sans relative overflow-hidden">
      <style>{`
        @keyframes popBurst {
          0% { opacity: 1; transform: translate(-50%, -50%) translate(0px, 0px) scale(0.35); }
          50% { opacity: 1; transform: translate(-50%, -50%) translate(var(--dx), var(--dy)) scale(var(--sc)); }
          100% { opacity: 0; transform: translate(-50%, -50%) translate(calc(var(--dx) * 1.25), calc(var(--dy) * 1.25 - 10px)) scale(0.5); }
        }
        @keyframes passBouncePop {
          0% { transform: scale(1); }
          35% { transform: scale(1.32) rotate(-6deg); }
          70% { transform: scale(0.88) rotate(5deg); }
          100% { transform: scale(0.9); }
        }
        @keyframes bbyongBounce {
          0% { transform: scale(1); }
          35% { transform: scale(1.12) translateY(-2px); }
          70% { transform: scale(0.95); }
          100% { transform: scale(1); }
        }
        @keyframes approvedFlash {
          0% { transform: scale(0.98); filter: brightness(1.35); }
          50% { transform: scale(1.02); filter: brightness(1.15); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        .pop-particle { position: fixed; pointer-events: none; z-index: 9999; animation: popBurst 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .pass-pop-anim { animation: passBouncePop 0.42s cubic-bezier(0.22, 1, 0.36, 1); }
        .bbyong-pop { animation: bbyongBounce 0.42s cubic-bezier(0.22, 1, 0.36, 1); }
        .approved-flash { animation: approvedFlash 0.65s ease-out; }
      `}</style>

      {pops.map((p) => (
        <span key={p.id} className="pop-particle text-lg select-none" style={{ left: `${p.x}px`, top: `${p.y}px`, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--sc': p.scale }}>
          {p.emoji}
        </span>
      ))}

      <div className="w-full max-w-md min-h-screen bg-[#0B192C] flex flex-col relative shadow-2xl border-x border-slate-800">
        <header className="px-4 py-3 text-center border-b border-slate-800/80 bg-[#0B192C]/95 sticky top-0 z-20">
          <h1 className="text-lg sm:text-xl font-black leading-tight text-cyan-300">THE OCEAN 51</h1>
          {roleView === 'student' && (
            <p className="mt-1 text-[11px] font-bold text-slate-300">디오션51 강습 예약 · 일정 조회</p>
          )}
          {isDesignatedAdminAccount && (
            <button type="button" onClick={handleRoleSwitchClick}
              className={`absolute top-1.5 left-1.5 px-2 py-1.5 rounded-full text-[11px] font-extrabold border ${roleView === 'admin' ? 'bg-amber-300 text-slate-950 border-amber-200' : 'bg-slate-800 text-cyan-300 border-slate-700'}`}>
              {roleView === 'student' ? '관리자' : '수강생'}<span className="max-[365px]:sr-only"> 화면</span>
            </button>
          )}
          <a href="https://ocean-51.com/" className="absolute top-1.5 right-1.5 px-2 py-1.5 rounded-full text-[11px] font-bold border border-sky-700 text-white">홈페이지</a>
        </header>

        {notice && isLoggedInSession && notice.admin===(roleView==='admin') &&
          <section className="pass-settings m-3" aria-label="예약 알림">
            <button className="float-right" onClick={()=>setNotice(null)}>닫기</button>
            {notice.admin ? <strong>{notice.destination==='consult'?<a href="#inquiries">접수된 상담 보기</a>:'예약 관리'}</strong> :
              detail ? <><strong>내 예약 상세 · {renderStatusBadge(detail.status)}</strong>
                <p>{detail.customTitle}</p>
                <p>{detail.date} {detail.lessonTime} {detail.category!=='tour' && getVenueObj(detail.venueId).name}</p></> :
              <p>{notice.event==='cancel'?'취소된 예약입니다.':'현재 계정에서 확인할 수 없는 예약입니다.'}</p>}
          </section>}
        {uploading && <p role="status" className="text-center text-white">투어 사진 저장 중…</p>}
        {loadError && <button className="p-2 bg-rose-950 text-white" onClick={() => reload.current()}>{loadError}</button>}
        {guestNotice && (
          <div role="status" className="fixed z-[80] top-16 inset-x-4 mx-auto max-w-sm px-3 py-2 rounded-xl bg-slate-950 border border-amber-300/40 text-amber-200 text-[11px] font-bold text-center">
            👀 {guestNotice}
          </div>
        )}

        <main className="flex-1 px-4 py-3 pb-20 space-y-3 overflow-y-auto">
          {tab === 'home' ? (
            <div className="space-y-3">
              <div className="mode-line">
                <button type="button" role="switch" aria-label="OCEAN MODE" aria-checked={ocean} onClick={()=>{
                  setOcean(!ocean)
                  try {localStorage.setItem('o51-theme',ocean?'classic':'ocean')} catch { /* Session only. */ }
                }}>
                  <svg viewBox="0 0 24 16" width="19" height="16" aria-hidden="true"><path d="M1 5 Q6 0 12 5T23 5M1 12Q6 7 12 12T23 12" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
                  {ocean?'OCEAN':'CLASSIC'} MODE<i/>
                </button>
              </div>
              {isLoggedInSession && <PushSettings/>}
              {!isLoggedInSession ? (
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
                  {userId && loadError ? (
                    <button type="button" onClick={handleLogoutClick} className="text-xs text-white">로그아웃</button>
                  ) : authLoading ? (
                    <div className="text-[11px] text-slate-400 text-center py-1">인증 상태 확인 중...</div>
                  ) : (
                    modal !== 'loginRequired' && <AuthPanel initial={loginAction.has('signup')?'signup':'login'} google={handleGoogleAuthClick} prepareGoogle={prepareGoogleSignIn} expired={expired} googleError={googleError}/>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('courses');
                    }}
                    className="w-full py-2 px-3 rounded-xl text-xs font-black bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/35 transition"
                  >
                    📘 코스 등록 바로 보기
                  </button>
                </div>
              ) : (
                <div className="bg-slate-900/95 border border-emerald-500/35 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-emerald-300 truncate">
                      ✨ {nickname ? `${nickname}님` : '회원'} ({gradeLabel(memberGrade)}) · <span className="text-amber-300">{oceanPass} DP</span> / <span className="text-sky-300">{servicePass} BP</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => setModal('account')} className="px-2.5 py-1.5 rounded-lg bg-cyan-400/20 text-cyan-200 border border-cyan-400/40 text-[10px] font-black">
                      계정 관리
                    </button>
                    <button type="button" onClick={handleLogoutClick} className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-rose-300 border border-slate-700 text-[10px] font-black">
                      로그아웃
                    </button>
                  </div>
                </div>
              )}

              {roleView === 'admin' && renderAdminCoinBox()}

              {roleView === 'admin' && (
                <div className="bg-slate-900/95 border border-amber-400/45 rounded-2xl p-3.5 space-y-2.5">
                  <div className="text-xs font-black text-amber-300">🛡️ 강습 신청자 승인</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[false,true].map(past => (
                      <button key={String(past)} type="button" aria-pressed={showPastLessons === past}
                        onClick={() => setShowPastLessons(past)}
                        className="rounded-lg py-2 text-xs font-bold bg-slate-800 aria-pressed:bg-amber-300 aria-pressed:text-slate-950">
                        {past ? "지난 강습" : "신규 강습 신청"} ({past ? pastLessons.length : newLessons.length})
                      </button>
                    ))}
                  </div>
                  {visibleLessons.length === 0 ? (
                    <div className="text-[11px] text-slate-400">접수된 신청이 없습니다.</div>
                  ) : (
                    visibleLessons.map((item) => (
                      <div key={item.id} className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-white">{item.date} · {item.applicantName || '회원'} · {item.customTitle}</span>
                          {renderStatusBadge(item.status)}
                        </div>
                        {eveningField(item)}
                        {item.status === 'pending' && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button type="button" onClick={(e) => handleDecision(item.id, 'approved', e)} className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]">
                              수락
                            </button>
                            <button type="button" onClick={(e) => handleDecision(item.id, 'declined', e)} className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                              반려
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}


              {roleView === 'admin' && (
                <section className="rounded-2xl border border-emerald-400/40 bg-slate-900/95 p-3.5">
                  <h3 className="text-xs font-black text-emerald-300">정기 트레이닝 참여 인원</h3>
                  {upcomingTrainings.length === 0 && (
                    <p className="mt-2 text-[11px] text-slate-400">예정된 정기 트레이닝이 없습니다.</p>
                  )}
                  <ul className="max-h-52 overflow-y-auto divide-y divide-slate-800">
                    {upcomingTrainings.map(tr => (
                      <li key={tr.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <div>
                          <div className="font-bold text-white">{formatTrainingDateTime12h(tr.date, tr.timeLabel)}</div>
                          <div className="text-[11px] text-slate-300">{getVenueObj(tr.venueId).shortName} · {tr.title}{!tr.isOpen && ' · 모집 마감'}</div>
                          {isDesignatedAdminAccount && <TrainingRoster tr={tr} bookings={bookings}/>}
                        </div>
                        <strong className="shrink-0 text-emerald-300">{tr.enrolled}명 / {tr.unlimited ? '무제한' : tr.capacity + '명'}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {roleView === 'admin' && chargeRequests.length > 0 && (
                <div className="bg-slate-900/95 border border-cyan-400/45 rounded-2xl p-3 space-y-1.5">
                  <div className="text-xs font-black text-cyan-300">💳 패스 충전 요청</div>
                  {chargeRequests.map((req) => (
                    <div key={req.id} className="p-2 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-white">
                          {req.memberName} · +{req.count} {req.chargeType === 'sp' ? 'BP' : 'DP'} · {req.amount.toLocaleString('ko-KR')}원
                        </span>
                        {renderStatusBadge(req.status)}
                      </div>
                      {req.status === 'pending' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button type="button" onClick={(e) => handleDecideChargeRequest(req.id, 'approved', e)} className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]">
                            충전 수락
                          </button>
                          <button type="button" onClick={(e) => handleDecideChargeRequest(req.id, 'declined', e)} className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                            반려
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {roleView === 'admin' && <div id="inquiries">{renderConsultationsCard()}</div>}
              {roleView==='admin' && isDesignatedAdminAccount && <ActionPublisher/>}

              <div className="bg-gradient-to-br from-cyan-950/90 via-slate-900 to-indigo-950/80 border border-cyan-400/35 rounded-2xl p-4 space-y-3 text-center shadow-[0_0_24px_rgba(34,211,238,0.14)]">
                <div className="space-y-1">
                  <h2 className="text-2xl font-black text-cyan-300 tracking-tight leading-tight">
                    THE OCEAN 51
                  </h2>
                  <p className="text-xs font-bold text-white">
                    성장의 속도를 바꿔드립니다.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p>
                    수원을 기반으로 프리다이빙 &amp; 스쿠버다이빙 교육,
                    <br />
                    정기 트레이닝, 국내외 다이빙 투어를 운영하는
                    <br />
                    다이빙 종합 교육 센터입니다.
                  </p>
                  <p>
                    1:1 프라이빗 교육과 무제한 무료 정기 트레이닝을 통해
                    <br />
                    다이버의 지속적인 성장을 함께합니다.
                  </p>
                  <p>
                    새로운 도전, 더 넓은 세상, 끝없는 모험.
                  </p>
                  <p className="font-black text-white">
                    세상의 모든 바다가 우리의 무대입니다.
                  </p>
                  <p className="text-slate-200 font-semibold">
                    당신의 다음 모험이 시작되는 곳.
                    <br />
                    디오션51
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(e) => openConsultForCourse(courses.find(c => c.id === 'fd-lv12'), e)}
                    className="py-2.5 px-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    상담 연결
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setTab('pass');
                      popBbyong('bbyong', e, 'hero-cal');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-cyan-200 border border-cyan-500/35 font-extrabold text-xs transition"
                  >
                    📆 다이빙 예약 일정 보기
                  </button>
                </div>
              </div>

              {renderHomeMyBookingsCard()}

              <div className="grid grid-cols-2 gap-2.5">
                {OCEAN51_SERVICES.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      if (svc.externalUrl) {
                        window.open(svc.externalUrl, '_blank', 'noopener,noreferrer');
                        return;
                      }
                      if (svc.targetTab) setTab(svc.targetTab);
                    }}
                    className="p-3.5 rounded-2xl bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-cyan-400/50 text-left space-y-1 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{svc.icon}</span>
                      {svc.externalUrl && <span className="text-[10px] font-black text-cyan-300">카페 ↗</span>}
                    </div>
                    <div className="text-xs font-black text-white">{svc.title}</div>
                    <div className="text-[11px] text-slate-400 leading-snug">{svc.subtitle}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <a
                  href={BLOG_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-2xl bg-slate-900/95 hover:bg-slate-900 border border-cyan-500/35 hover:border-cyan-300 text-left space-y-1 transition block"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">📝</span>
                    <span className="text-[10px] font-black text-cyan-300">블로그 ↗</span>
                  </div>
                  <div className="text-xs font-black text-white">디오션51 블로그</div>
                  <div className="text-[11px] text-slate-400 leading-snug">교육 후기 및 다이빙 기록</div>
                </a>

                <a
                  href={SMART_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-2xl bg-slate-900/95 hover:bg-slate-900 border border-amber-400/40 hover:border-amber-300 text-left space-y-1 transition block"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">🛍️</span>
                    <span className="text-[10px] font-black text-amber-300">스토어 ↗</span>
                  </div>
                  <div className="text-xs font-black text-white">네이버 스마트 스토어</div>
                  <div className="text-[11px] text-slate-400 leading-snug">장비 및 강습 상품 바로가기</div>
                </a>
              </div>
            </div>
          ) : tab === 'pass' ? (
            <>
              <div className="pt-1 text-center">
                <h2 className="text-xl font-black tracking-tight text-white">강습 신청하기</h2>
                <p className="mt-1 text-xs text-slate-300">다이빙 예약 날짜와 시간대를 선택하세요.</p>
              </div>
              {renderSharedCalendar('cal-main')}

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3 space-y-2">
                <button
                  type="button"
                  aria-expanded={openTrainingsBox}
                  onClick={() => setOpenTrainingsBox((v) => !v)}
                  className="w-full flex items-center justify-between text-left text-xs font-black text-cyan-300"
                >
                  <span>🌊 정기 트레이닝 일정 ({trainings.length}건)</span>
                  <span className="text-[10px] text-slate-400">{openTrainingsBox ? '접기 ▲' : '펼치기 ▼'}</span>
                </button>
                <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-2 text-[11px] font-bold leading-relaxed text-amber-200 [word-break:keep-all]">
                  ⚠️ 트레이닝 전날 낮 12시까지 참여 신청 인원이 없으면 해당 정기 트레이닝 일정은 취소됩니다.
                </p>
                {openTrainingsBox && (
                  <div className="space-y-2 pt-1">
                    {isLoggedInSession && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-sky-200">
                          {!memberGrade ? '참여 전 회원 등급 확인이 필요합니다.' : isRegularMember ? '정회원: BP 차감 없이 무료 참여' : `준회원(비강습회원): 참여 시 1 BP 차감 (보유 ${servicePass} BP)`}
                        </span>
                        {memberGrade === 'associate' && servicePass < 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setChargeMode('sp');
                              setRequestChargeCount('1');
                              setModal('spShortage');
                            }}
                            className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-black"
                          >
                            BP 충전
                          </button>
                        )}
                      </div>
                    )}

                    {roleView === 'admin' && (
                      <form onSubmit={handleCreateTraining} className="p-2.5 rounded-xl bg-slate-950/85 border border-amber-400/35 space-y-1.5">
                        <input type="text" value={trTitle} onChange={(e) => setTrTitle(e.target.value)} placeholder="트레이닝명" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white" />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input type="time" aria-label="정기 트레이닝 시작 시간" required value={trTimeLabel} onChange={(e) => setTrTimeLabel(e.target.value)} placeholder="오후 8시" className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-cyan-200" />
                          <select value={trVenueId} onChange={(e) => setTrVenueId(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-cyan-200">
                            {VENUES.map((v) => <option key={v.id} value={v.id}>{v.shortName}</option>)}
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1 text-[10px] text-slate-200">
                            <input type="checkbox" checked={trUnlimited} onChange={(e) => setTrUnlimited(e.target.checked)} />
                            무제한
                          </label>
                          {!trUnlimited && (
                            <input type="number" min="1" max="50" value={trCapacity} onChange={(e) => setTrCapacity(e.target.value)} className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-center text-cyan-300" />
                          )}
                          <button type="submit" className="py-1 px-2.5 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px]">등록</button>
                        </div>
                      </form>
                    )}
                    {pagedTrainings.map((tr) => {
                      const isJoined = isAlreadyJoinedTraining(tr);
                      const isFull = !tr.unlimited && tr.enrolled >= tr.capacity;
                      return (
                        <div key={tr.id} className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-white truncate">
                              {formatTrainingDateTime12h(tr.date, tr.timeLabel)} · {tr.title}
                            </div>
                            <div className="text-[10px] text-cyan-300">
                              {getVenueObj(tr.venueId).shortName} · {tr.unlimited ? `무제한(${tr.enrolled}명)` : `${tr.enrolled}/${tr.capacity}명`}
                            </div>
                            {isDesignatedAdminAccount && roleView === 'admin' && <TrainingRoster tr={tr} bookings={bookings}/>}
                          </div>
                          {roleView === 'admin' ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button type="button" onClick={(e) => toggleTrainingOpen(tr.id, e)} className="px-2 py-1 rounded bg-slate-800 text-[10px] font-black text-emerald-300">
                                {tr.isOpen ? '오픈중' : '마감'}
                              </button>
                              <button type="button" onClick={(e) => handleDeleteTraining(tr, e)} className="px-2 py-1 rounded bg-rose-500/20 text-[10px] font-black text-rose-200">
                                삭제
                              </button>
                            </div>
                          ) : tr.host && tr.host.user_id === userId ? <span className="text-xs text-cyan-200">개설자</span> : isJoined ? (
                            <button type="button" disabled={tr.date<today} onClick={(e) => handleCancelTrainingJoin(tr, e)} className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-500/40 text-[10px] font-black shrink-0">
                              {tr.date<today ? '종료' : '참여 취소'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!tr.isOpen || isFull}
                              onClick={(e) => handleJoinTraining(tr, e)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 ${!tr.isOpen || isFull ? 'bg-slate-800 text-slate-500' : 'bg-cyan-400 text-slate-950'}`}
                            >
                              {isFull ? '정원초과' : '참여하기'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {totalTrainingPages > 1 && (
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" disabled={safeTrainingPage <= 1} onClick={() => setTrainingPage((p) => Math.max(1, p - 1))} className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-cyan-300 disabled:opacity-40">‹</button>
                        <span className="text-[10px] text-slate-300">{safeTrainingPage}/{totalTrainingPages}</span>
                        <button type="button" disabled={safeTrainingPage >= totalTrainingPages} onClick={() => setTrainingPage((p) => Math.min(totalTrainingPages, p + 1))} className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-cyan-300 disabled:opacity-40">›</button>
                      </div>
                    )}

                    <div className="text-center space-y-2 pt-2 border-t border-slate-800/90">
                      <p className="text-[11px] font-bold text-slate-300 leading-relaxed [word-break:keep-all]">
                        준회원(비강습회원)은 최초 가입 시 2 BP 지급 · 참여 시 1 BP 차감.
                      </p>
                      <p className="rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-400/10 to-amber-300/5 px-2 py-3 text-sm font-black text-amber-200 [word-break:keep-all]">
                        정회원(강습회원) <strong className="text-amber-300">평생 무료 참여 가능.</strong>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative isolate bg-slate-900/95 border-2 border-emerald-400/65 rounded-2xl p-3.5 space-y-3 shadow-[0_0_24px_rgba(52,211,153,0.16)]">
                  <div className={isGuest ? 'space-y-3 select-none opacity-50 blur-[3px] pointer-events-none' : 'space-y-3'} inert={isGuest}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-emerald-300">🎟️ 강습 신청</span>
                  <span className="text-[11px] font-black">
                    보유 <strong className="text-amber-300">{oceanPass} DP</strong> · <strong className="text-sky-300">{servicePass} BP</strong>
                  </span>
                </div>

                    <div className="bg-gradient-to-br from-slate-800/90 to-slate-950 border border-slate-700/80 rounded-2xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-center gap-2">
                        {[1, 2, 3].map((slotIndex) => {
                          const isSpent = slotIndex <= spentOpSlots;
                          return (
                            <div
                              key={`op-${slotIndex}`}
                              id={'pass-slot-' + slotIndex}
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 ${
                                poppingSlot === slotIndex ? 'pass-pop-anim' : ''
                              } ${!isSpent ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-200' : 'bg-slate-950 text-slate-600 border-slate-800'}`}
                            >
                              {!isSpent ? 'DP' : '×'}
                            </div>
                          );
                        })}
                        <div className="w-px h-6 bg-slate-700 mx-0.5" />
                        {[1, 2].map((num) => (
                          <div
                            key={`sp-${num}`}
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 ${
                              num <= servicePass ? 'bg-gradient-to-b from-sky-300 to-blue-500 text-slate-950 border-sky-200' : 'bg-slate-950 text-slate-700 border-slate-800'
                            }`}
                          >
                            {num <= servicePass ? 'BP' : '×'}
                          </div>
                        ))}
                      </div>
                      <div className="text-center text-[10px] text-slate-400 font-bold">
                        다이브 패스(DP) <strong className="text-amber-300">{oceanPass}</strong> · 베네핏 패스(BP) <strong className="text-sky-300">{servicePass}</strong> · 🔥 {combo} 콤보
                      </div>
                    </div>

                    <div className="space-y-1">
                      {TIME_SLOTS.map((slot) => {
                        const closed = isFullClosed || closedSlotsForDay.includes(slot.id) || (roleView === 'student' && isSelectedDatePast);
                        const active = selectedSlotId === slot.id && !closed;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={closed}
                            onClick={() => setSelectedSlotId(slot.id)}
                            className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border ${
                              closed ? 'bg-slate-950/40 border-rose-500/25 text-slate-400 gap-1' : active ? 'bg-slate-800 border-amber-300 text-white' : 'bg-slate-950/60 border-slate-800 text-slate-400'
                            }`}
                          >
                            <span>{slot.label}</span>
                            <SlotBadge state={slotStates[slot.id]} />
                            {active && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">선택됨</span>}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={cannotBook}
                      onClick={handleApplyLessonWithOp}
                      className={`w-full py-2.5 px-3 rounded-xl font-black text-xs transition ${
                        cannotBook ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                      }`}
                    >
                      ✨ 강습 신청 (1 DP)
                    </button>
                  </div>
                  {isGuest && (
                    <div role="dialog" aria-labelledby="lesson-signup" className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-950/60 backdrop-blur-sm px-2">
                      <div className="w-full max-w-[17rem] rounded-2xl border border-emerald-300/30 bg-slate-950/90 px-3 py-5 text-center shadow-xl">
                        <svg aria-hidden="true" className="mx-auto mb-2 text-emerald-300" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="5" y="10" width="14" height="11" rx="3" />
                          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" strokeLinecap="round" />
                        </svg>
                        <h3 id="lesson-signup" className="text-sm font-black text-white [word-break:keep-all]">회원 가입 후 신청 가능합니다.</h3>
                        <button type="button" onClick={()=>setModal('loginRequired')} disabled={authLoading}
                          className="mt-3 rounded-full bg-emerald-300 px-2.5 py-2.5 text-xs tracking-tight font-black text-slate-950 disabled:opacity-50">
                          로그인 또는 회원가입
                        </button>
                      </div>
                    </div>
                  )}

                {renderLessonApplicationsCard()}

                <div className="bg-gradient-to-br from-slate-900 via-amber-950/35 to-slate-900 border border-amber-300/40 rounded-2xl p-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setOpenPassGuideBox((v) => !v)}
                    className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
                  >
                    <span className="[word-break:keep-all]">🌊 이용권 제도 안내</span>
                    <span className="text-[10px] shrink-0 text-slate-400">{openPassGuideBox ? '접기 ▲' : '펼치기 ▼'}</span>
                  </button>
                  {openPassGuideBox && (
                    <div className="space-y-1.5 pt-0.5 text-[11px] text-slate-200 leading-relaxed">
                      <p>디오션51은 모든 강습을 프라이빗 교육으로 진행하고 있습니다.</p>
                      <p className="text-slate-300">
                        잦은 예약 변경으로 인한 일정 운영의 어려움을 개선하고, 모든 회원님께 공정한 강습 기회를 제공하기 위해 다이브 패스(Dive Pass, DP)와 베네핏 패스(Benefit Pass, BP)를 사용합니다.
                      </p>
                      <p className="text-amber-200 font-semibold">
                        서로의 소중한 시간을 존중하고 보다 체계적인 교육 환경을 만들어 가기 위한 변화이니, 너른 이해와 협조 부탁드립니다. 😊
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2 text-[11px] text-slate-300">
                  <button
                    type="button"
                    onClick={() => setOpenPassRulesBox((v) => !v)}
                    className="w-full flex items-center justify-between text-left font-black text-amber-300"
                  >
                    <span className="[word-break:keep-all]">📌 다이브 패스 &amp; 베네핏 패스 규칙 <span className="text-rose-300">· 취소 정책</span></span>
                    <span className="text-[10px] shrink-0 text-slate-400">{openPassRulesBox ? '접기 ▲' : '펼치기 ▼'}</span>
                  </button>
                  {openPassRulesBox && (
                    <div className="space-y-1.5 pt-0.5">
                      <div>• 잔여 패스 : <strong className="text-amber-300">{oceanPass} DP</strong> <strong className="text-sky-300">{servicePass} BP</strong> ({gradeLabel(memberGrade)})</div>
                      <div>• 정회원(강습회원) : <strong className="text-emerald-300">정기 트레이닝 BP 차감 없이 무료 참여</strong></div>
                      <div>• 준회원(비강습회원) : <strong className="text-sky-300">최초 가입 시 2 BP 지급 · 정기 트레이닝 참여 시 1 BP 차감, 취소 시 반환</strong></div>
                      <div>• BP 충전 : <strong className="text-sky-300">1 BP = 10,000원</strong> · 다이브 패스 충전 : <strong className="text-amber-300">1 DP = 50,000원</strong></div>
                      <section aria-label="강습 취소 및 변경 규정" className="rounded-xl border-2 border-rose-400/70 bg-rose-950/40 p-3 text-xs leading-relaxed">
                        <h4 className="font-black text-rose-200">⚠ 강습 취소 및 변경 규정</h4>
                        <p className="mt-2 font-extrabold text-white">※ 강습 예약 1일 전 취소 또는 변경 시 <strong className="text-amber-300">1BP 차감</strong></p>
                        <p className="pl-3 text-rose-100">(BP 전부 소진 시 DP 차감)</p>
                        <p className="mt-2 border-t border-rose-300/30 pt-2 font-extrabold text-white">※ 당일 취소 시 <strong className="text-amber-300">2BP 차감</strong></p>
                        <p className="pl-3 text-rose-100">(BP 전부 소진 시 1 DP 차감)</p>
                        <p className="mt-2 text-[11px] text-slate-200">전날까지 같은 규정이 적용됩니다. 당일 1 BP만 남았다면 BP를 보존하고 1 DP만 차감합니다.</p>
                      </section>
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-400/10 border border-amber-300/40 font-bold text-amber-100">
                        패스 충전 계좌: {chargeAccount}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLoggedInSession || !authUser) {
                              setModal('loginRequired');
                              return;
                            }
                            setChargeMode('sp');
                            setRequestChargeCount('1');
                            setModal('chargeRequest');
                          }}
                          className="py-2.5 px-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-[11px] transition"
                        >
                          ⚡ BP 충전 (1BP=10,000원)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLoggedInSession || !authUser) {
                              setModal('loginRequired');
                              return;
                            }
                            setChargeMode('op');
                            setRequestChargeCount('1');
                            setModal('chargeRequest');
                          }}
                          className="py-2.5 px-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-[11px] transition"
                        >
                          💳 DP 충전 (1DP=50,000원)
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenCreditHistoryBox((v) => !v)}
                    className="w-full flex items-center justify-between text-left text-[11px] font-black text-amber-300"
                  >
                    <span>🧾 패스 이용 내역 ({creditHistory.length}건)</span>
                    <span className="text-[10px] text-slate-400">{openCreditHistoryBox ? '접기 ▲' : '펼치기 ▼'}</span>
                  </button>
                  {openCreditHistoryBox && (
                    <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
                      {creditHistory.map((item) => (
                        <div key={item.id} className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800/80 text-[10px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-white">{item.label}</span>
                            <span className="text-slate-400 shrink-0">{item.time}</span>
                          </div>
                          <div className="text-sky-200/90 mt-0.5">{item.detail}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-2xl bg-gradient-to-br from-sky-400/20 via-blue-500/15 to-amber-400/20 border-2 border-sky-300/70 space-y-1.5 text-[11px] text-center">
                  <button
                    type="button"
                    onClick={() => setOpenSpDiscountBox((v) => !v)}
                    className="w-full flex items-center justify-center gap-2"
                  >
                    <span className="text-xs font-black text-sky-300">✨ 잔여 BP 연속 강습 특별 할인</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-300 text-slate-950 font-black">적용 {consecutiveDiscountPct}%</span>
                    <span className="text-[10px] text-sky-200">{openSpDiscountBox ? '▲' : '▼'}</span>
                  </button>
                  {openSpDiscountBox && (
                    <div className="space-y-1 pt-1">
                      <p className="text-xs font-extrabold text-white">소중한 약속이 새로운 성장의 혜택으로 이어집니다.</p>
                      <p className="text-[11px] font-bold text-sky-300 whitespace-pre-line">
                        {'남은 베네핏 패스 1개당 5%, 최대 10%의 할인 혜택이\n다음 강습에 적용됩니다.'}
                      </p>
                      <p className="text-[10px] text-amber-200 font-semibold pt-0.5">
                        ※ 무료 지급 BP는 강습 종료일로부터 3개월까지 유효합니다. 유료 충전 BP는 만료되지 않습니다.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {renderConsultationsCard()}
            </>
          ) : tab === 'courses' ? (
            <div className="space-y-3">
              <h2 className="pt-1 text-center text-lg font-black text-white tracking-tight">가능한 일정과 코스 둘러 보기🌊</h2>
              <section className="course-intro relative isolate overflow-hidden rounded-2xl border border-cyan-400/35 px-3 py-4 text-center">
                <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 w-full text-cyan-300/20" viewBox="0 0 400 68" fill="none">
                  <path d="M-8 21 Q75 65 195 33 T410 30 V70 H-8Z" fill="currentColor" opacity=".22" />
                  <path d="M-8 21 Q75 65 195 33 T410 30 M-8 35 Q85 68 207 41 T410 42 M-8 47 Q85 80 211 51 T410 52" stroke="currentColor" />
                </svg>
                <p className="text-sm leading-relaxed font-black text-white [word-break:keep-all]">
                  모든 코스는 <strong className="text-cyan-200">1:1 프라이빗</strong>으로 안전하게 진행됩니다.
                </p>
                <p className="mt-2 text-xs font-semibold text-slate-100 leading-relaxed [word-break:keep-all]">
                  빠른 문의: 카카오 채널 '디오션51', 또는 <a className="whitespace-nowrap text-amber-200 font-bold" href="tel:01071288253">010-7128-8253</a>
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-950/50 px-3 py-1 text-[11px] font-bold text-cyan-100">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-300" />상담 시간: 06시~24시
                </p>
              </section>

              {renderSharedCalendar('cal-course')}

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">🕒 {formatMonthDayWeekday(selectedDateKey)} 시간대 현황</span>
                  <span className="text-[10px] font-black text-amber-300">일정 둘러보기</span>
                </div>
                <div className="space-y-1.5">
                  {TIME_SLOTS.map((slot) => {
                    const closed = isSelectedDatePast || isFullClosed || closedSlotsForDay.includes(slot.id);
                    return (
                      <div
                        key={slot.id}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          closed ? 'bg-rose-950/35 border-rose-500/35 text-slate-400' : 'bg-cyan-950/35 border-cyan-400/40 text-white'
                        }`}
                      >
                        <span className="font-bold">{slot.label}</span>
                        {closed ? (
                          <SlotBadge state={slotStates[slot.id] || 'approved'} />
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">강습 신청 가능</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-slate-800/90 text-center space-y-2">
                  <p className="text-xs font-black text-cyan-200">{isSelectedDatePast || isFullClosed || closedSlotsForDay.length===TIME_SLOTS.length ? '다른 일정을 선택해 주세요.' : '✨ 신청 가능한 시간대를 확인해 주세요.'}</p>
                  <button
                    type="button"
                    onClick={(e) => openConsultForCourse(selectedCourseObj, e)}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    상담 연결
                  </button>
                </div>
              </div>

              <div className="portal-rates">
                <details>
                  <summary>프리다이빙</summary>
                  {['AIDA','PADI'].map(agency=><section key={agency}>
                    <a href={`https://ocean-51.com/${agency.toLowerCase()}.html`} className="association">
                      {agency} 프리다이빙<img src={`/${agency.toLowerCase()}.png`} alt=""/>
                    </a>
                    {FREEDIVING_COURSES.filter(c=>c.agency===agency).map(fc=>renderCourseCardItem(fc,'ring-sky-300'))}
                  </section>)}
                  <h4>프리다이빙 레벨 비교</h4>
                  {levelPairs.map((name,i)=><div className="level-pair" key={name}><b>AIDA {i+1}</b> PADI {name}</div>)}
                  <p>{comparisonNote}</p>
                </details>
                <details>
                  <summary>PADI 스쿠버다이빙</summary>
                  <a href="https://ocean-51.com/padi.html" className="association">PADI 자격 과정<img src="/padi.png" alt=""/></a>
                  <p>자격 과정의 인증 요건을 충족하면 PADI 자격증이 발급됩니다. 체험 과정은 제외됩니다.</p>
                  {SCUBA_COURSES.map(sc=>renderCourseCardItem(sc,'ring-yellow-300'))}
                </details>
                <details>
                  <summary>블루 하이브리드</summary>
                  {HYBRID_COURSES.map(hy=>renderCourseCardItem(hy,'ring-amber-300'))}
                </details>
              </div>

              <section className="bg-blue-800 rounded-xl p-4 text-sm text-white">
                <h3 className="font-bold text-lg">함께할수록, 더 큰 혜택.</h3>
                <p>3인 이상 동반 등록 시 특별 혜택을 제공해 드립니다.</p>
                <p className="text-xs mt-1">AIDA 4와 PADI Master Freediver는 1인 개인 등록 전용입니다.</p>
                <a className="inline-block mt-3 bg-white text-blue-900 font-bold rounded px-3 py-3" href="https://pf.kakao.com/_jPddn" aria-controls="consult-dialog" aria-haspopup="dialog">단체 등록 혜택 문의하기</a>
              </section>
              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-4 space-y-3 text-center">
                <h3 className="text-base font-black text-amber-300">💰 가격에 포함된 사항</h3>
                <div className="space-y-0.5 text-[11px]">
                  <div className="text-xs font-black text-emerald-300">포함사항</div>
                  <div className="text-slate-200 leading-relaxed">
                    이론 강습, 라이선스 등록비, e-러닝(PADI 프리, 스쿠버과정), 장비렌탈
                  </div>
                </div>
                <div className="space-y-0.5 text-[11px]">
                  <div className="text-xs font-black text-amber-300">불포함사항</div>
                  <div className="text-slate-300 leading-relaxed">
                    다이빙 풀 입장료, 해양 실습 실비(스쿠버), 수원 성남 다이빙 풀 장비 렌탈
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-base text-center font-black text-amber-300">📍 강습 가능 다이빙 풀</h3>
                {VENUES.map((v) => (
                  <div key={v.id} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-center">
                    <div className="text-xs font-extrabold text-white">{v.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{v.info}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'tours' ? (
            <div className="space-y-3">
              <div className="bg-gradient-to-r from-cyan-950/90 via-indigo-950/90 to-sky-950/90 border border-cyan-400/50 rounded-2xl p-3.5 text-center space-y-1 shadow-[0_0_24px_rgba(34,211,238,0.16)]">
                <div className="text-xs font-black text-cyan-300 tracking-wide">
                  🚤 THE OCEAN 51 SPECIAL DIVE TOUR ✨
                </div>
                <p className="text-[11px] text-slate-200 font-bold">
                  푸른 바다 속 새로운 모험 · 선착순 마감 전 지금 참여하세요!
                </p>
              </div>

              {roleView === 'admin' && (
                <form onSubmit={handleAddTour} className="bg-slate-900/95 border border-amber-400/40 rounded-2xl p-3.5 space-y-2">
                  <div className="text-xs font-black text-amber-300">➕ 새 투어 일정 등록 (관리자)</div>
                  <input type="text" value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} placeholder="투어 제목" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                  <input type="text" value={tourPeriod} onChange={(e) => setTourPeriod(e.target.value)} placeholder="YYYY.MM.DD ~ YYYY.MM.DD" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                  <TourPhotoField draft={tourPhoto} change={setTourPhoto}/>
                  <input type="text" value={tourRecruitmentNotice} onChange={(e) => setTourRecruitmentNotice(e.target.value)} placeholder="모집 안내 (예: 최대 8인 모집 / 8인 모집 완료)" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-amber-200" />
                  <textarea aria-label="투어 설명" rows={2} value={tourDesc} onChange={(e) => setTourDesc(e.target.value)} placeholder="설명" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="space-y-1">
                      <label className="text-[10px] text-amber-200 font-bold block">예약금</label>
                      <input type="text" value={tourDepositLabel} onChange={(e) => setTourDepositLabel(e.target.value)} placeholder="100,000원" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-amber-300 font-bold" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-sky-200 font-bold block">투어비(예약금포함)</label>
                      <input type="text" value={tourTotalFeeLabel} onChange={(e) => setTourTotalFeeLabel(e.target.value)} placeholder="890,000원" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-sky-300 font-bold" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label className="flex items-center gap-1 text-slate-200">
                      <input type="checkbox" checked={tourUnlimited} onChange={(e) => setTourUnlimited(e.target.checked)} />
                      인원 제한 없음
                    </label>
                    <input type="number" min="0" value={tourInitialEnrolled} onChange={(e) => setTourInitialEnrolled(e.target.value)} className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-center text-amber-300" />
                    {!tourUnlimited && (
                      <input type="number" min="1" value={tourCapacity} onChange={(e) => setTourCapacity(e.target.value)} className="w-14 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-center text-sky-300" />
                    )}
                  </div>
                  <button type="submit" disabled={uploading || tourPhoto.busy} className="w-full py-2 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">투어 게시 및 캘린더 연동</button>
                </form>
              )}

              {tours.map((tr) => {
                const isEditingThis = editingTourId === tr.id;
                const myTourBooking = bookings.find(
                  (b) => b.authUserId === userId && b.category === 'tour' && b.tourId === tr.id && b.status !== 'declined'
                );
                const isTourFull = !tr.unlimited && (tr.enrolled || 0) >= (tr.capacity || 0);

                return (
                  <div
                    key={tr.id}
                    className={`rounded-2xl p-4 space-y-2.5 transition ${
                      isTourFull
                        ? 'bg-gradient-to-br from-slate-900 via-rose-950/35 to-slate-900 border-2 border-rose-400/50 shadow-[0_0_20px_rgba(251,113,133,0.14)]'
                        : 'bg-gradient-to-br from-cyan-950/65 via-slate-900 to-indigo-950/65 border-2 border-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.14)]'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-2">
                      <div className="text-sm font-black text-white leading-snug text-center flex-1 min-w-0">
                        {tr.title}
                      </div>

                      <div className="empty:hidden flex items-center gap-1 shrink-0">
                        {isTourFull && <span className="text-xs text-rose-200">모집 완료</span>}

                        {roleView === 'admin' && (
                          <>
                            <button
                              type="button"
                              onClick={(e) =>
                                isEditingThis ? setEditingTourId(null) : startEditingTour(tr, e)
                              }
                              className="px-2 py-0.5 rounded bg-sky-400/20 text-sky-200 border border-sky-400/40 text-[10px] font-black"
                            >
                              {isEditingThis ? '취소' : '수정'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteTour(tr.id, e)}
                              className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40 text-[10px] font-black"
                            >
                              삭제
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="bg-gradient-to-r from-amber-300/20 via-sky-400/15 to-amber-300/20 border border-amber-300/50 rounded-xl px-3 py-1.5 text-center space-y-0.5 shadow-[0_0_16px_rgba(251,191,36,0.16)]">
                      <div className="text-sm font-black text-amber-300 tracking-tight leading-tight">
                        {formatTourOpenRange(tr.period)}
                      </div>
                      <div className="text-xs font-extrabold text-sky-200 leading-tight">
                        {tr.recruitmentNotice || (tr.unlimited ? '인원 제한 없음' : isTourFull ? `${tr.capacity || 8}인 모집 완료` : `최대 ${tr.capacity || 8}인 모집`)}
                      </div>
                    </div>

                    {!isEditingThis && <TourPhoto tour={tr}/>}
                    {tr.description && <p className="whitespace-pre-wrap break-words rounded-xl border border-slate-600 bg-slate-950/60 p-3 text-xs text-slate-200 leading-relaxed">{tr.description}</p>}
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="rounded-xl bg-slate-950/90 border border-amber-300/45 px-2 py-1.5 flex flex-col items-center justify-center text-center leading-tight">
                        <div className="text-[10px] font-extrabold text-amber-200 leading-tight">예약금</div>
                        <div className="text-xs font-black text-amber-300 leading-tight mt-0.5">{tr.depositLabel || '100,000원'}</div>
                      </div>
                      <div className="rounded-xl bg-slate-950/90 border border-sky-400/50 px-2 py-1.5 flex flex-col items-center justify-center text-center leading-tight">
                        <div className="text-[10px] font-extrabold text-sky-200 leading-tight">투어비(예약금포함)</div>
                        <div className="text-xs font-black text-sky-300 leading-tight mt-0.5">{tr.totalFeeLabel || '890,000원'}</div>
                      </div>
                    </div>


                    {roleView === 'admin' && isEditingThis && (
                      <form onSubmit={(e) => handleSaveEditedTour(tr.id, e)} className="p-2.5 rounded-xl bg-slate-950/90 border border-amber-300/40 space-y-2">
                        <div className="text-[11px] font-black text-amber-300">✏️ 게시된 투어 수정</div>
                        <input
                          type="text"
                          value={editTourTitle}
                          onChange={(e) => setEditTourTitle(e.target.value)}
                          placeholder="투어 제목"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={editTourPeriod}
                          onChange={(e) => setEditTourPeriod(e.target.value)}
                          placeholder="YYYY.MM.DD ~ YYYY.MM.DD"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <TourPhotoField key={tr.id} tour={tr} draft={editPhoto} change={setEditPhoto}/>
                        <input
                          type="text"
                          value={editTourRecruitmentNotice}
                          onChange={(e) => setEditTourRecruitmentNotice(e.target.value)}
                          placeholder="모집 안내 문구 (임의 입력)"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-200"
                        />
                        <textarea aria-label="투어 설명"
                          rows={2}
                          value={editTourDesc}
                          onChange={(e) => setEditTourDesc(e.target.value)}
                          placeholder="투어 설명"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <div className="space-y-1">
                            <label className="text-[10px] text-amber-200 font-bold block">예약금</label>
                            <input
                              type="text"
                              value={editTourDepositLabel}
                              onChange={(e) => setEditTourDepositLabel(e.target.value)}
                              placeholder="100,000원"
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-amber-300 font-bold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-sky-200 font-bold block">투어비(예약금포함)</label>
                            <input
                              type="text"
                              value={editTourTotalFeeLabel}
                              onChange={(e) => setEditTourTotalFeeLabel(e.target.value)}
                              placeholder="890,000원"
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-sky-300 font-bold"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <label className="flex items-center gap-1 text-slate-200">
                            <input
                              type="checkbox"
                              checked={editTourUnlimited}
                              onChange={(e) => setEditTourUnlimited(e.target.checked)}
                            />
                            인원 제한 없음
                          </label>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400">신청</span>
                            <input
                              type="number"
                              min="0"
                              value={editTourEnrolled}
                              onChange={(e) => setEditTourEnrolled(e.target.value)}
                              className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-amber-300"
                            />
                          </div>
                          {!editTourUnlimited && (
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400">정원</span>
                              <input
                                type="number"
                                min="1"
                                value={editTourCapacity}
                                onChange={(e) => setEditTourCapacity(e.target.value)}
                                className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-sky-300"
                              />
                            </div>
                          )}
                        </div>
                        <button
                          type="submit" disabled={uploading || editPhoto.busy}
                          className="w-full py-1.5 rounded-lg bg-amber-300 text-slate-950 font-black text-xs"
                        >
                          수정 내용 저장
                        </button>
                      </form>
                    )}

                    {roleView === 'student' && (
                      <div className="pt-1 space-y-1.5">
                        {myTourBooking && (
                          <div className="flex justify-center">
                            {renderStatusBadge(myTourBooking.status, false, Boolean(myTourBooking.isWaitlist))}
                          </div>
                        )}

                        {myTourBooking ? (
                          <button
                            type="button"
                            onClick={(e) => handleCancelTourJoin(tr, myTourBooking, e)}
                            className="w-full py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black text-xs transition"
                          >
                            참여 요청 취소
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleRequestTourJoin(tr, e)}
                            className={`w-full py-2.5 px-3 rounded-xl font-black text-xs transition shadow-lg ${
                              isTourFull
                                ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-sky-300 hover:brightness-105 text-slate-950'
                                : 'bg-gradient-to-r from-amber-300 via-yellow-300 to-sky-300 hover:brightness-105 text-slate-950'
                            }`}
                          >
                            {isTourFull
                              ? '🔥모집 완료!  참여 가능 여부 문의하기🌊'
                              : '투어 참여 하기🔥'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-amber-300">📓 다이빙 로그북</h2>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setLogMode('freediving')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${logMode === 'freediving' ? 'bg-sky-300 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>프리</button>
                    <button type="button" onClick={() => setLogMode('scuba')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${logMode === 'scuba' ? 'bg-yellow-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>스쿠버</button>
                  </div>
                </div>

                {logMode === 'freediving' ? (
                  <>
                    <DiveStarChart stats={stats} pulseKey={starPulseKey} />
                    <div className="text-[11px] text-sky-200 font-bold">{lastGainBanner}</div>
                    <form onSubmit={handleUpdateStatFromLog} className="space-y-2">
                      <input aria-label="프리다이빙 날짜" type="date" max={today} value={logDate} onChange={e=>setLogDate(e.target.value)} required className="w-full rounded-xl bg-slate-950 border border-slate-700 px-2 py-1 text-xs" />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={targetStat}
                          onChange={(e) => {
                            setTargetStat(e.target.value);
                            setNewStatValue('');
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-sky-200 font-bold"
                        >
                          <option value="sta">STA (초)</option>
                          <option value="dyn">DYN (m)</option>
                          <option value="fim">FIM (m)</option>
                          <option value="cwt">CWT (m)</option>
                          <option value="rescue">레스큐수심 (m)</option>
                        </select>
                        <input type="number" min="0.01" step="any" required value={newStatValue} onChange={(e) => setNewStatValue(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold" />
                      </div>
                      <input type="text" value={logSite} onChange={e=>setLogSite(e.target.value)} placeholder="다이빙 장소" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-1 text-xs" />
                      <input type="text" value={sessionNote} onChange={(e) => setSessionNote(e.target.value)} placeholder="세션 메모" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                      <button type="submit" className="w-full py-2 rounded-xl bg-sky-300 text-slate-950 font-black text-xs">기록 저장 및 반영</button>
                    </form>

                    <div className="space-y-1.5 pt-1">
                      {freedivingLogs.map((fd) => (
                        <div key={fd.id} className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] flex items-center justify-between">
                          <span className="font-bold text-white">{fd.record} · {[fd.site,fd.note].filter(Boolean).join(' · ')}</span>
                          <span className="text-[10px] text-sky-300">{formatMonthDayWeekday(fd.date)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="bg-slate-950/80 border border-indigo-400/35 rounded-2xl p-3 space-y-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-indigo-200">🏅 레벨 및 합격 기준</span>
                        <div className="flex gap-1">
                          {['PADI', 'AIDA'].map((fed) => (
                            <button
                              key={fed}
                              type="button"
                              onClick={() => {
                                setFederation(fed);
                                setSelectedLevelIdx(0);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${federation === fed ? 'bg-sky-300 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                            >
                              {fed}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {levelList.map((lv, idx) => (
                          <button
                            key={lv.level}
                            type="button"
                            onClick={() => setSelectedLevelIdx(idx)}
                            className={`py-1.5 px-2 rounded-xl text-[11px] font-black border truncate ${selectedLevelIdx === idx ? 'bg-sky-300 text-slate-950 border-sky-200' : 'bg-slate-900 text-slate-300 border-slate-800'}`}
                          >
                            {lv.level}
                          </button>
                        ))}
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-0.5">
                        <div className="font-black text-white">{federation !== 'AIDA' && federation + ' · '}{activeLevelObj.level}</div>
                        <div className="text-slate-300">CWT: <strong className="text-sky-300">{activeLevelObj.cwtPass}</strong> · STA: <strong className="text-sky-300">{activeLevelObj.staLabel}</strong> · DYN: <strong className="text-sky-300">{activeLevelObj.dynLabel}</strong></div>
                      </div>
                    </div>

                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-2 mt-2">
                      <div className="text-xs font-black text-sky-300">⚔️ 달성 퀘스트</div>
                      {quests.map((q) => {
                        const done = q.done || (stats[q.statKey] || 0) >= q.threshold;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={(e) => {
                              if (blockRestrictedGuestAction('퀘스트 달성 체크', e)) return;
                              setQuests((prev) => prev.map((item) => (item.id === q.id ? { ...item, done: !item.done } : item)));
                            }}
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs ${done ? 'bg-emerald-500/15 border-emerald-400/45 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}
                          >
                            <span>{q.title} ({q.targetLabel})</span>
                            <span className="text-[10px] font-black">{done ? '✨ 달성' : '도전중'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <form onSubmit={handleAddScubaLog} className="bg-slate-950/85 border border-yellow-500/35 rounded-2xl p-3 space-y-2">
                      <div className="text-xs font-black text-yellow-300">📝 스쿠버 로그북 작성</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={scDate}
                          onChange={(e) => setScDate(e.target.value)}
                          placeholder="YYYY-MM-DD"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={scSite}
                          onChange={(e) => setScSite(e.target.value)}
                          placeholder="다이빙 장소"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={scDepth}
                          onChange={(e) => setScDepth(e.target.value)}
                          placeholder="최대 수심"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={scTime}
                          onChange={(e) => setScTime(e.target.value)}
                          placeholder="잠수 시간"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={scTank}
                          onChange={(e) => setScTank(e.target.value)}
                          placeholder="탱크 압력"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={scNote}
                        onChange={(e) => setScNote(e.target.value)}
                        placeholder="로그 메모"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                      />
                      <button type="submit" className="w-full py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black text-xs transition">
                        로그북 저장
                      </button>
                    </form>

                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setOpenScubaLogsBox((v) => !v)}
                        className="w-full flex items-center justify-between text-left text-xs font-black text-yellow-200"
                      >
                        <span>📖 지난 로그북 ({scubaLogs.length}개)</span>
                        <span className="text-[10px] text-slate-400">{openScubaLogsBox ? '접기 ▲' : '펼치기 ▼'}</span>
                      </button>

                      {openScubaLogsBox && (
                        <div className="space-y-2 pt-1">
                          <div className="space-y-1.5">
                            {pagedScubaLogs.map((sc) => (
                              <div key={sc.id} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-white">{sc.site} · {sc.depth} · {sc.time}</span>
                                  <span className="text-[10px] text-yellow-300 shrink-0">{formatMonthDayWeekday(sc.date)}</span>
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {sc.tank} {sc.note ? `· ${sc.note}` : ''}
                                </div>
                              </div>
                            ))}
                          </div>

                          {totalScubaPages > 1 && (
                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                disabled={safeScubaPage <= 1}
                                onClick={() => setScubaPage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 disabled:opacity-40 text-[10px] font-black text-yellow-300"
                              >
                                ‹ 이전
                              </button>
                              <span className="text-[10px] font-bold text-slate-300">
                                {safeScubaPage} / {totalScubaPages} 페이지 (5개씩 보기)
                              </span>
                              <button
                                type="button"
                                disabled={safeScubaPage >= totalScubaPages}
                                onClick={() => setScubaPage((p) => Math.min(totalScubaPages, p + 1))}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 disabled:opacity-40 text-[10px] font-black text-yellow-300"
                              >
                                다음 ›
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="specialty-list bg-slate-950/80 border border-yellow-500/35 rounded-2xl p-2 space-y-1.5 mt-2">
                      <h3 className="flex items-center justify-between pb-1 text-sm font-black text-yellow-200">
                        ⚓ 스페셜티
                        <span className="text-[11px] font-bold text-slate-300">{specialties.filter(sp => sp.cleared).length} / {specialties.length} 완료</span>
                      </h3>
                      {specialties.map((sp) => (
                        <div key={sp.id} className="px-2 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-1 text-xs text-left tracking-tight">
                          <div className="min-w-0 leading-snug [word-break:keep-all]">
                            <div className="font-bold text-white">{sp.koName}</div>
                            <div lang="en" className="mt-0.5 text-[11px] text-slate-400">{sp.enName}</div>
                          </div>
                          <button aria-pressed={sp.cleared} aria-label={sp.koName + ' 완료 표시'}
                            type="button"
                            onClick={(e) => {
                              if (blockRestrictedGuestAction('스페셜티 변경', e)) return;
                              setSpecialties((prev) => prev.map((item) => (item.id === sp.id ? { ...item, cleared: !item.cleared } : item)));
                            }}
                            className={`px-2 py-2 rounded-lg text-[11px] font-black shrink-0 ${sp.cleared ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-yellow-200'}`}
                          >
                            {sp.cleared ? '완료' : '도전'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          <div className="flex justify-center gap-4 py-4 text-xs text-slate-300">
            <a href="https://ocean-51.com/privacy-policy.html" className="font-bold underline">개인정보처리방침</a>
            <a href="https://ocean-51.com/terms.html" className="underline">이용약관</a>
          </div>
        </main>

        <nav className="fixed bottom-0 w-full max-w-md bg-slate-950/95 border-t border-slate-800 grid grid-cols-5 py-2 px-1 z-20">
          {[
            { id: 'home', label: '홈', icon: '🏝️' },
            { id: 'courses', label: '코스 등록', icon: '📘' },
            { id: 'pass', label: '예약', icon: '📆' },
            { id: 'tours', label: '투어', icon: '🚤' },
            { id: 'logbook', label: '로그북', icon: '📓' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab===item.id?"page":undefined} onClick={() => {setNotice(null);setTab(item.id)}}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${tab === item.id ? 'text-amber-300' : 'text-slate-500'}`}
            >
              {ocean?<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" aria-hidden="true"><path d={navPaths[item.id]}/></svg>:<span className="text-base leading-none">{item.icon}</span>}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {modal && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-5 z-50">
            <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl bbyong-pop">
              {modal === 'account' ? (
                <div role="dialog" aria-label="계정 관리" className="grid gap-3 text-center text-sm text-white">
                  <h3 className="font-bold">계정 관리</h3>
                  <button className="rounded-xl bg-sky-700 p-3" onClick={openNicknameModal}>닉네임 변경</button>
                  <a className="rounded-xl bg-slate-700 p-3" href="https://pf.kakao.com/_jPddn" target="_blank" rel="noopener noreferrer">관리자 문의</a>
                  <button className="p-2 text-rose-300" onClick={() => setModal('withdraw')}>탈퇴</button>
                  <button onClick={() => setModal(null)}>닫기</button>
                </div>
              ) : modal === 'withdraw' ? (
                <div role="dialog" aria-label="탈퇴 확인" className="grid gap-4 text-sm text-white">
                  <p>탈퇴하면 남은 DP(다이브 패스) {oceanPass}개와 BP(베네핏 패스) {servicePass}개가 모두 사라집니다. 탈퇴를 진행하시겠습니까?</p>
                  <p>관리자에게 탈퇴 요청을 보내 주세요. 본인 확인 후 처리됩니다.</p>
                  <a className="rounded-xl bg-rose-800 text-center p-3" href="mailto:ccmzwiz@naver.com?subject=Ocean%20Pass%20회원%20탈퇴%20요청">탈퇴 요청 메일 작성</a>
                  <button onClick={() => setModal('account')}>취소</button>
                </div>
              ) : modal === 'move' ? (
                <>
                  <h3 className="font-black text-sm text-amber-300">강습 일정 변경</h3>
                  <p className="text-xs leading-relaxed text-slate-200">전날까지 변경할 수 있습니다. 1 BP를 차감하며 BP가 없으면 1 DP를 추가로 사용합니다. 변경한 강습은 관리자 수락이 필요합니다.</p>
                  <input type="date" aria-label="변경할 날짜" value={moveDay} min={today} onChange={e => setMoveDay(e.target.value)}
                    className="block min-w-0 w-full rounded-lg p-2 bg-slate-800 text-sm text-white" />
                  <select value={moveSlot} aria-label="변경할 시간대" onChange={e => setMoveSlot(e.target.value)} className="w-full rounded-lg p-2 bg-slate-800 text-xs text-white">
                    {TIME_SLOTS.map(s => <option key={s.id} value={s.id} disabled={!!closedSlotMap[moveDay]?.[s.id]}>{s.label}{closedSlotMap[moveDay]?.[s.id] ? ' · 마감' : ''}</option>)}
                  </select>
                  {guestNotice && <p role="status" className="text-xs text-rose-200">{guestNotice}</p>}
                  <button type="button" disabled={!moveDay || moveDay<=today || !!closedSlotMap[moveDay]?.[moveSlot]} onClick={handleMove}
                    className="w-full rounded-xl py-2 font-black text-sm bg-amber-300 text-slate-950 disabled:opacity-40">변경 신청</button>
                  <button type="button" className="w-full py-2 text-xs text-white" onClick={()=>setModal(null)}>기존 예약 유지</button>
                </>
              ) : modal === 'loginRequired' ? (
                <div className="space-y-3 text-center">
                  <h3 className="text-sm font-black text-amber-300">🌊 안내</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    회원 가입 후 이용이 가능합니다.
                  </p>
                  <AuthPanel google={handleGoogleAuthClick} prepareGoogle={prepareGoogleSignIn}/>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
                    닫기
                  </button>
                </div>
              ) : modal === 'spShortage' ? (
                <div className="space-y-3 text-center">
                  <h3 className="text-sm font-black text-sky-300">BP가 부족합니다</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    준회원 BP(최초 가입 시 2 BP 지급)를 모두 소진하셨습니다.
                    <br />
                    BP 충전(1 BP = 10,000원) 후 정기 트레이닝에 참여할 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setChargeMode('sp');
                      setRequestChargeCount('1');
                      setModal('chargeRequest');
                    }}
                    className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs transition"
                  >
                    ⚡ BP 충전하기 (1 BP = 10,000원)
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
                    닫기
                  </button>
                </div>
              ) : modal === 'nickname' ? (
                <form onSubmit={handleSaveNickname} className="space-y-2.5 text-center">
                  <h3 className="text-sm font-black text-amber-300">
                    {isSignupNicknamePrompt ? '회원 가입 닉네임 설정' : '닉네임 변경'}
                  </h3>
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    placeholder="닉네임 입력"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white text-center"
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
                    저장하기
                  </button>
                  {!isSignupNicknamePrompt && (
                    <button type="button" onClick={() => setModal(null)} className="w-full py-1 text-xs text-slate-400">
                      닫기
                    </button>
                  )}
                </form>
              ) : modal === 'consult' && consultCourse ? (
                consultSubmitted ? (
                  <div className="space-y-3 text-center py-1">
                    <h3 className="text-sm font-black text-emerald-300">상담 요청이 접수되었습니다!</h3>
                    <button type="button" onClick={() => setModal(null)} className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
                      확인 완료
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitConsult} className="space-y-2.5">
                    <h3 className="text-sm font-black text-amber-300">상담 연결</h3>
                    <textarea
                      rows={5}
                      required
                      value={analogConsultText}
                      onChange={(e) => setAnalogConsultText(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white"
                    />
                    <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
                      상담 등록
                    </button>
                    <button type="button" onClick={() => setModal(null)} className="w-full py-1 text-xs text-slate-400">
                      닫기
                    </button>
                  </form>
                )
              ) : modal === 'chargeRequest' ? (
                <form onSubmit={handleSubmitChargeRequest} className="space-y-2.5">
                  <h3 className="text-sm font-black text-amber-300">
                    {chargeMode === 'sp'
                      ? `BP 충전 (1 BP = ${SP_CHARGE_UNIT_PRICE.toLocaleString()}원)`
                      : '다이브 패스 충전 (1 DP = 50,000원)'}
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChargeMode('sp')}
                      className={`py-1.5 rounded-lg text-[11px] font-black border ${
                        chargeMode === 'sp'
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-slate-950 text-slate-300 border-slate-700'
                      }`}
                    >
                      BP (10,000원)
                    </button>
                    <button
                      type="button"
                      onClick={() => setChargeMode('op')}
                      className={`py-1.5 rounded-lg text-[11px] font-black border ${
                        chargeMode === 'op'
                          ? 'bg-amber-300 text-slate-950 border-amber-200'
                          : 'bg-slate-950 text-slate-300 border-slate-700'
                      }`}
                    >
                      DP (50,000원)
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200">충전 계좌: {chargeAccount}</p>
                  <div className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <span>충전 개수 ({chargeMode === 'sp' ? 'BP' : 'DP'})</span>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      required
                      value={requestChargeCount}
                      onChange={(e) => setRequestChargeCount(e.target.value)}
                      className={`w-16 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-black ${
                        chargeMode === 'sp' ? 'text-sky-300' : 'text-amber-300'
                      }`}
                    />
                  </div>
                  <div className="text-center text-[11px] font-bold text-amber-200">
                    충전 금액: {(Math.max(1, Number(requestChargeCount) || 1) * (chargeMode === 'sp' ? SP_CHARGE_UNIT_PRICE : 50000)).toLocaleString()}원
                  </div>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
                    관리자에게 충전 요청
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1 text-xs text-slate-400">
                    닫기
                  </button>
                </form>
              ) : modal === 'shortage' ? (
                <>
                  <h3 className="text-sm font-black text-amber-300">다이브 패스가 부족합니다</h3>
                  <p className="text-xs text-slate-300">관리자 코인 지급 또는 충전 승인 후 이용해 주세요.</p>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-2 rounded-xl bg-slate-800 text-xs text-white font-bold">
                    닫기
                  </button>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-black text-white">
                    {modal === 'simple' ? '사전 취소(1 BP 또는 1 DP 차감)' : '당일 취소(2 BP 또는 1 DP 차감)'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {modal === 'simple'
                      ? '1 BP를 차감하고 예약에 사용한 1 DP를 반환합니다. BP가 없으면 예약한 1 DP만 사용합니다.'
                      : '2 BP가 있으면 2 BP를 차감하고 예약에 사용한 1 DP를 반환합니다. 2 BP 미만이면 남은 BP는 보존하고 예약한 1 DP만 사용합니다.'}
                  </p>
                  <div className="space-y-1.5">
                    <button type="button" onClick={() => setModal(null)} className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
                      유지하기
                    </button>
                    <button type="button" onClick={(e) => handleCancelOrChangeWithRule(modal, e)} className="w-full py-2 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs border border-slate-700">
                      규정에 따라 적용
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
