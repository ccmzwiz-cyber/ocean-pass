import React, { useState, useEffect, useRef } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  canSyncCloud,
  mapMemberRow,
  mapBookingRow,
  mapTrainingRow,
  mapTourRow,
  mapConsultationRow,
  mapChargeRequestRow,
  upsertMemberCloud,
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
  adjustMemberPassesAtomicCloud,
  approveChargeRequestAtomicCloud,
  requestLessonBookingAtomicCloud,
  cancelPendingLessonAtomicCloud,
  applyLessonRuleAtomicCloud,
  subscribeOcean51Realtime
} from './lib/ocean51Cloud';
import {
  WEEKDAY_NAMES,
  TODAY_YEAR,
  TODAY_MONTH,
  TODAY_DAY,
  TODAY_DATE_KEY,
  buildDateKey,
  readStorageJson,
  writeStorageJson,
  isPastDateKey,
  formatMonthDayWeekday,
  formatTrainingDateTime12h,
  getTourDatesInPeriod
} from './utils/ocean51Helpers';

const STORAGE_KEYS = {
  bookings: 'ocean51_v2_bookings',
  consultations: 'ocean51_v2_consultations',
  chargeRequests: 'ocean51_v2_charge_requests',
  members: 'ocean51_v2_members',
  nickname: 'ocean51_v2_nickname',
  oceanPass: 'ocean51_v2_ocean_pass',
  servicePass: 'ocean51_v2_service_pass',
  creditHistory: 'ocean51_v2_credit_history',
  trainings: 'ocean51_v2_trainings',
  tours: 'ocean51_v2_tours',
  closedFullDates: 'ocean51_v2_closed_full_dates',
  closedSlotMap: 'ocean51_v2_closed_slot_map',
  stats: 'ocean51_v2_stats',
  quests: 'ocean51_v2_quests',
  scubaLogs: 'ocean51_v2_scuba_logs',
  freedivingLogs: 'ocean51_v2_freediving_logs',
  specialties: 'ocean51_v2_specialties',
  postLessonReminder: 'ocean51_v2_post_lesson_reminder'
};

const ADMIN_GOOGLE_EMAILS = ['ccmzwizard@gmail.com'];
const CAFE_COMMUNITY_URL = 'https://cafe.naver.com/theocean51';
const BLOG_URL = 'https://blog.naver.com/the_ocean51_freedive';
const SMART_STORE_URL = 'https://mkt.shopping.naver.com/link/6afeb44cf072e06bc99b4ea3';

const ASSOCIATE_INITIAL_SP = 4;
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
  { id: 'preset-fd-lv1', label: '프리다이빙 Level 1', op: 1, sp: 1 },
  { id: 'preset-fd-lv2', label: '프리다이빙 Level 2', op: 2, sp: 1 },
  { id: 'preset-fd-lv12', label: '★ 프리다이빙 Level 1+2', op: 3, sp: 2 },
  { id: 'preset-fd-lv123', label: '★ 프리다이빙 Level 1+2+3 패키지', op: 6, sp: 2 },
  { id: 'preset-sc-ow', label: '스쿠버 오픈 워터 다이버', op: 3, sp: 2 },
  { id: 'preset-sc-aow', label: '스쿠버 어드밴스드 오픈 워터', op: 2, sp: 1 },
  { id: 'preset-sc-oa', label: '★ 스쿠버 오픈+어드 패키지', op: 5, sp: 2 },
  { id: 'preset-hy-fw', label: '블루 하이브리드 Lv 1+2 + 오픈 워터', op: 7, sp: 2 },
  { id: 'preset-hy-foad', label: '★ 블루 하이브리드 Lv 1+2 & 오픈 + 어드', op: 9, sp: 2 }
];

const FREEDIVING_COURSES = [
  { id: 'fd-trial', category: 'freediving', name: '체험', scheduleText: '3시간 체험', base2Price: '70,000원', soloAddText: '3시간 체험 · 1인 개인 등록 +30,000원', featured: false },
  { id: 'fd-lv1', category: 'freediving', name: 'Level 1', scheduleText: '', base2Price: '120,000원', soloAddText: '1인 개인 등록 +30,000원', featured: false },
  { id: 'fd-lv2-pool2', category: 'freediving', name: 'Level 2', scheduleText: '2회 풀장 강습', base2Price: '250,000원', soloAddText: '2회 풀장 강습 · 1인 개인 등록 추가금 없음', featured: false },
  { id: 'fd-lv12', category: 'freediving', name: '★ Level 1+2', scheduleText: '3회 풀장 강습', base2Price: '290,000원', soloAddText: '3회 풀장 강습 · 1인 개인 등록 +50,000원', featured: true },
  { id: 'fd-lv123', category: 'freediving', name: '★ Level 1+2+3 패키지', scheduleText: '6회 풀장 강습', base2Price: '590,000원', soloAddText: '6회 풀장 강습 · 1인 개인 등록 +70,000원', featured: true }
];

const SCUBA_COURSES = [
  { id: 'sc-trial', category: 'scuba', name: '스쿠버 체험', scheduleText: '3시간 진행', base2Price: '70,000원', soloAddText: '3시간 진행 · 1인 개인 등록 +30,000원', featured: false },
  { id: 'sc-ow', category: 'scuba', name: '오픈 워터 다이버', scheduleText: '3일 과정', base2Price: '490,000원', soloAddText: '3일 과정 · 1인 개인 등록 +70,000원', featured: false },
  { id: 'sc-aow', category: 'scuba', name: '어드밴스드 오픈 워터', scheduleText: '2일 과정', base2Price: '450,000원', soloAddText: '2일 과정 · 1인 개인 등록 +40,000원', featured: false },
  { id: 'sc-oa', category: 'scuba', name: '★ 오픈+어드 패키지', scheduleText: '5일 과정', base2Price: '890,000원', soloAddText: '5일 과정 · 1인 개인 등록 +100,000원', featured: true }
];

const HYBRID_COURSES = [
  { id: 'hy-fw', category: 'hybrid', name: '프리다이빙 Lv 1+2 + 오픈 워터', scheduleText: '', base2Price: '750,000원', soloAddText: '1인 개인 등록 +100,000원', featured: false },
  { id: 'hy-foad', category: 'hybrid', name: '★ 프리다이빙 Lv 1+2 & 오픈 + 어드', scheduleText: '', base2Price: '1,150,000원', soloAddText: '1인 개인 등록 +150,000원', featured: true }
];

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

const INITIAL_FREEDIVING_LOGS = [
  { id: 'fdl-1', date: '2026-12-04', site: '수원 스포츠아일랜드', record: 'STA 105초', note: '이완 호흡 및 릴랙스 유지' },
  { id: 'fdl-2', date: '2026-12-08', site: '오산 테마잠수풀', record: 'DYN 28m', note: '덕다이빙 진입 각도 개선' },
  { id: 'fdl-3', date: '2026-12-11', site: '용인 딥스테이션', record: 'CWT 16m', note: '이퀄라이징 타이밍 안정' }
];

const INITIAL_SCUBA_LOGS = [
  { id: 'scl-1', date: '2026-12-01', site: '수원 스포츠아일랜드', depth: '12m', time: '40분', tank: '200→90bar', note: '중성부력 기본 연습' },
  { id: 'scl-2', date: '2026-12-03', site: '오산 테마잠수풀', depth: '18m', time: '45분', tank: '200→75bar', note: '트림 자세 교정' },
  { id: 'scl-3', date: '2026-12-05', site: '용인 딥스테이션', depth: '22m', time: '38분', tank: '200→70bar', note: '호흡 페이스 안정' }
];

const INITIAL_SPECIALTIES = [
  { id: 'sp-1', koName: '엔리치드 에어 (나이트록스) 다이버', reason: '잠수시간 연장', cleared: false },
  { id: 'sp-2', koName: '딥 다이버', reason: '심해 수심 확장', cleared: false },
  { id: 'sp-3', koName: '픽 퍼포먼스 보얀시 (정밀 중성부력)', reason: '부력 정밀 제어', cleared: true },
  { id: 'sp-4', koName: '드라이슈트 다이버', reason: '저수온 보온', cleared: false },
  { id: 'sp-5', koName: '난파선 (렉) 다이버', reason: '침몰선 탐사', cleared: false }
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

const CYCLE_YEARS = [2025, 2026, 2027];

const INITIAL_TOURS = [
  {
    id: 'tour-1',
    title: '발리 누사페니다 만타 & 드리프트 투어',
    period: '2026.12.26 ~ 2026.12.28',
    recruitmentNotice: '최대 8인 모집',
    depositLabel: '100,000원',
    totalFeeLabel: '890,000원',
    description: '만타레이 포인트와 크리스탈 베이 중심 3일 집중 펀다이빙 투어입니다.',
    status: 'published',
    unlimited: false,
    capacity: 8,
    enrolled: 0
  },
  {
    id: 'tour-2',
    title: '연말 스페셜 펀다이빙 투어',
    period: '2026.12.29 ~ 2026.12.31',
    recruitmentNotice: '인원 제한 없음',
    depositLabel: '100,000원',
    totalFeeLabel: '650,000원',
    description: '시즌 마무리 투어로, 해당 기간에는 투어 일정이 캘린더에 함께 표시됩니다.',
    status: 'published',
    unlimited: true,
    capacity: null,
    enrolled: 0
  }
];

function createSafeUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '').trim()
  );
}

function normalizeTrainingListIds(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    ...item,
    id: isValidUuid(item?.id) ? item.id : createSafeUuid()
  }));
}

const INITIAL_TRAININGS = normalizeTrainingListIds([
  { date: '2026-12-13', timeLabel: '07:00', venueId: 'suwon', title: '정기 트레이닝 (스테틱 & 다이나믹)', unlimited: false, capacity: 8, enrolled: 3, participants: ['김민지', '이서준', '박도윤'], isOpen: true },
  { date: '2026-12-13', timeLabel: '20:00', venueId: 'osan', title: '정기 트레이닝 (심도·버디 스킬)', unlimited: true, capacity: null, enrolled: 2, participants: ['최하늘', '정유진'], isOpen: true }
]);

const INITIAL_BOOKINGS = [];
const INITIAL_CONSULTATIONS = [];
const INITIAL_CHARGE_REQUESTS = [];
const INITIAL_MEMBERS = [];
const INITIAL_CREDIT_HISTORY = [
  { id: 'ch-init-1', label: '잔여 크레딧 시작 (0 OP + 0 SP)', detail: '회원 가입 확인 후 코스에 맞는 코인을 관리자가 지급합니다.', time: '초기 설정' }
];
const INITIAL_POST_LESSON_REMINDER = { active: false, cycleCount: 0, elapsedDays: 1, lastUpdatedAt: '' };

function formatMonthDayOnlyPart(partStr) {
  const cleaned = String(partStr || '').trim();
  const match = cleaned.match(/^(?:\d{4}[./-]|(?:\d{2,4}년\s*))?(\d{1,2})[./월-](\d{1,2})일?$/);
  if (!match) return cleaned;
  return `${Number(match[1])}/${Number(match[2])}`;
}

function formatTourOpenRange(periodStr) {
  if (!periodStr) return '';
  const parts = String(periodStr).split('~').map((p) => p.trim());
  if (parts.length === 2) {
    return `${formatMonthDayOnlyPart(parts[0])} ~ ${formatMonthDayOnlyPart(parts[1])}`;
  }
  return formatMonthDayOnlyPart(periodStr);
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

export default function App() {
  const [tab, setTab] = useState('home');
  const [roleView, setRoleView] = useState('student');
  const [memberType, setMemberType] = useState('member');
  const [guestNotice, setGuestNotice] = useState('');

  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [isLoggedInSession, setIsLoggedInSession] = useState(false);

  const [nickname, setNickname] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [isSignupNicknamePrompt, setIsSignupNicknamePrompt] = useState(false);

  const [members, setMembers] = useState(() => readStorageJson(STORAGE_KEYS.members, INITIAL_MEMBERS));
  const [memberGrade, setMemberGrade] = useState('associate');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState(COURSE_COIN_PRESETS[2].id);
  const [grantOpInput, setGrantOpInput] = useState(String(COURSE_COIN_PRESETS[2].op));
  const [grantSpInput, setGrantSpInput] = useState(String(COURSE_COIN_PRESETS[2].sp));
  const [deductOpInput, setDeductOpInput] = useState('1');
  const [deductSpInput, setDeductSpInput] = useState('1');
  const [openAdminCoinBox, setOpenAdminCoinBox] = useState(false);

  const [chargeRequests, setChargeRequests] = useState([]);
  const [requestChargeCount, setRequestChargeCount] = useState('1');
  const [chargeMode, setChargeMode] = useState('op');

  const [postLessonReminder, setPostLessonReminder] = useState(() => readStorageJson(STORAGE_KEYS.postLessonReminder, INITIAL_POST_LESSON_REMINDER));

  const [logMode, setLogMode] = useState('freediving');
  const [stats, setStats] = useState(() => readStorageJson(STORAGE_KEYS.stats, { sta: 105, dyn: 28, fim: 15, cwt: 16, rescue: 8 }));
  const [targetStat, setTargetStat] = useState('sta');
  const [newStatValue, setNewStatValue] = useState('125');
  const [sessionNote, setSessionNote] = useState('');
  const [lastGainBanner, setLastGainBanner] = useState('로그를 올려 내 기록을 갱신해 보세요.');
  const [starPulseKey, setStarPulseKey] = useState(0);
  const [bbyongId, setBbyongId] = useState(null);
  const [quests, setQuests] = useState(() => readStorageJson(STORAGE_KEYS.quests, INITIAL_QUESTS));

  const [federation, setFederation] = useState('PADI');
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(1);

  const [freedivingLogs, setFreedivingLogs] = useState(() => readStorageJson(STORAGE_KEYS.freedivingLogs, INITIAL_FREEDIVING_LOGS));
  const [scubaLogs, setScubaLogs] = useState(() => readStorageJson(STORAGE_KEYS.scubaLogs, INITIAL_SCUBA_LOGS));
  const [scubaPage, setScubaPage] = useState(1);
  const [openScubaLogsBox, setOpenScubaLogsBox] = useState(false);
  const [scDate, setScDate] = useState(TODAY_DATE_KEY);
  const [scSite, setScSite] = useState('수원 스포츠아일랜드');
  const [scDepth, setScDepth] = useState('18m');
  const [scTime, setScTime] = useState('40분');
  const [scTank, setScTank] = useState('200→75bar');
  const [scNote, setScNote] = useState('');

  const [specialties, setSpecialties] = useState(() => readStorageJson(STORAGE_KEYS.specialties, INITIAL_SPECIALTIES));

  const [selectedYear, setSelectedYear] = useState(TODAY_YEAR);
  const [selectedMonth, setSelectedMonth] = useState(TODAY_MONTH);
  const [selectedDay, setSelectedDay] = useState(TODAY_DAY);
  const [selectedCourseId, setSelectedCourseId] = useState('fd-lv12');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-1');
  const [selectedVenueId] = useState('suwon');

  const [oceanPass, setOceanPass] = useState(0);
  const [servicePass, setServicePass] = useState(0);
  const [creditHistory, setCreditHistory] = useState(INITIAL_CREDIT_HISTORY);

  const [trainings, setTrainings] = useState(() =>
    normalizeTrainingListIds(readStorageJson(STORAGE_KEYS.trainings, INITIAL_TRAININGS))
  );
  const [openTrainingsBox, setOpenTrainingsBox] = useState(false);

  const [openPassGuideBox, setOpenPassGuideBox] = useState(false);
  const [openPassRulesBox, setOpenPassRulesBox] = useState(false);
  const [openCreditHistoryBox, setOpenCreditHistoryBox] = useState(false);
  const [openSpDiscountBox, setOpenSpDiscountBox] = useState(false);
  const [openConsultationsBox, setOpenConsultationsBox] = useState(false);

  const [trainingPage, setTrainingPage] = useState(1);
  const [joinedTrainingIds, setJoinedTrainingIds] = useState([]);
  const [trTitle, setTrTitle] = useState('정기 트레이닝 세션');
  const [trTimeLabel, setTrTimeLabel] = useState('오후 8시');
  const [trVenueId, setTrVenueId] = useState('suwon');
  const [trUnlimited, setTrUnlimited] = useState(false);
  const [trCapacity, setTrCapacity] = useState(8);

  const [consultCourse, setConsultCourse] = useState(null);
  const [analogConsultText, setAnalogConsultText] = useState('');
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const [consultations, setConsultations] = useState([]);
  const [openConsultReplyId, setOpenConsultReplyId] = useState(null);
  const [consultReplyInputs, setConsultReplyInputs] = useState({});

  const [closedFullDates, setClosedFullDates] = useState(() => readStorageJson(STORAGE_KEYS.closedFullDates, []));
  const [closedSlotMap, setClosedSlotMap] = useState(() => readStorageJson(STORAGE_KEYS.closedSlotMap, {}));

  const [tours, setTours] = useState(() => readStorageJson(STORAGE_KEYS.tours, INITIAL_TOURS));
  const [tourTitle, setTourTitle] = useState('');
  const [tourPeriod, setTourPeriod] = useState('2026.12.22 ~ 2026.12.24');
  const [tourRecruitmentNotice, setTourRecruitmentNotice] = useState('최대 8인 모집');
  const [tourDepositLabel, setTourDepositLabel] = useState('100,000원');
  const [tourTotalFeeLabel, setTourTotalFeeLabel] = useState('890,000원');
  const [tourDesc, setTourDesc] = useState('');
  const [tourUnlimited, setTourUnlimited] = useState(false);
  const [tourCapacity, setTourCapacity] = useState(8);
  const [tourInitialEnrolled, setTourInitialEnrolled] = useState(0);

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

  const [bookings, setBookings] = useState([]);
  const [openHomeBookingsBox, setOpenHomeBookingsBox] = useState(false);

  const [combo, setCombo] = useState(0);
  const [modal, setModal] = useState(null);
  const [targetBookingId, setTargetBookingId] = useState(null);
  const [pops, setPops] = useState([]);
  const [poppingSlot, setPoppingSlot] = useState(null);
  const [justApprovedId, setJustApprovedId] = useState(null);

  const passSlotRefs = useRef({});
  const isGuest = memberType === 'guest' && roleView === 'student';

  const normalizedAllowedAdmins = ADMIN_GOOGLE_EMAILS.map((e) => e.trim().toLowerCase());
  const currentUserEmail = (authUser?.email || '').trim().toLowerCase();
  const isDesignatedAdminAccount = Boolean(currentUserEmail && normalizedAllowedAdmins.includes(currentUserEmail));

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

  const appendCreditLog = (label, detail) => {
    setCreditHistory((prev) => [
      {
        id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        detail,
        time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
      },
      ...prev
    ]);
  };

  const activateFreshPostLessonCycle = () => {
    setPostLessonReminder((prev) => ({
      active: true,
      cycleCount: (prev.cycleCount || 0) + 1,
      elapsedDays: 0,
      lastUpdatedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    }));
  };

  const resetAccountSessionState = () => {
    setNickname('');
    setNicknameInput('');
    setIsSignupNicknamePrompt(false);
    setMemberGrade('associate');
    setSelectedMemberId('');
    setOceanPass(0);
    setServicePass(0);
    setBookings([]);
    setChargeRequests([]);
    setConsultations([]);
    setJoinedTrainingIds([]);
    setCreditHistory(INITIAL_CREDIT_HISTORY);
  };

  const handleRoleSwitchClick = (e) => {
    popBbyong('bbyong', e, 'role-btn');
    if (roleView === 'admin') {
      setRoleView('student');
      return;
    }
    if (!currentUserEmail) {
      setGuestNotice('지정된 관리자 Google 계정으로 먼저 로그인해 주세요.');
      return;
    }
    if (!isDesignatedAdminAccount) {
      setRoleView('student');
      setGuestNotice('관리자 화면은 지정된 관리자 Google 계정만 이용할 수 있습니다.');
      return;
    }
    setRoleView('admin');
  };

  useEffect(() => {
    if (roleView === 'admin' && !isDesignatedAdminAccount) setRoleView('student');
  }, [roleView, isDesignatedAdminAccount]);

  useEffect(() => {
    if (oceanPass > 0) setPostLessonReminder((prev) => (prev.active ? { ...prev, active: false } : prev));
  }, [oceanPass]);

  const applyAuthenticatedMember = (user) => {
    if (!user?.id) return;
    const googleDefaultName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      '다이버';
    const userEmailLower = (user.email || '').trim().toLowerCase();

    const matchedMember = members.find(
      (m) =>
        m.authUserId === user.id ||
        m.id === user.id ||
        (userEmailLower && (m.email || '').trim().toLowerCase() === userEmailLower)
    );

    if (matchedMember) {
      const nextNick = (matchedMember.nickname || '').trim();
      const resolvedGrade = matchedMember.grade === 'regular' ? 'regular' : 'associate';
      const resolvedSp =
        matchedMember.servicePass !== undefined && matchedMember.servicePass !== null
          ? Math.max(0, Number(matchedMember.servicePass) || 0)
          : resolvedGrade === 'associate'
          ? ASSOCIATE_INITIAL_SP
          : 0;
      setSelectedMemberId(matchedMember.id);
      setMemberGrade(resolvedGrade);
      setOceanPass(Math.max(0, Number(matchedMember.oceanPass) || 0));
      setServicePass(resolvedSp);
      setNickname(nextNick);
      setNicknameInput(nextNick);
      setIsLoggedInSession(true);
      setMemberType('member');

      if (!nextNick) {
        setIsSignupNicknamePrompt(true);
        setModal('nickname');
      } else {
        setIsSignupNicknamePrompt(false);
      }
      return;
    }

    const created = {
      id: user.id,
      authUserId: user.id,
      name: googleDefaultName,
      nickname: '',
      email: user.email || '',
      provider: 'google',
      grade: 'associate',
      oceanPass: 0,
      servicePass: ASSOCIATE_INITIAL_SP,
      grantedCourses: [],
      joinedAt: TODAY_DATE_KEY
    };

    setMembers((prev) => [created, ...prev]);
    setSelectedMemberId(created.id);
    setMemberGrade('associate');
    setOceanPass(0);
    setServicePass(ASSOCIATE_INITIAL_SP);
    setNickname('');
    setNicknameInput('');
    setIsLoggedInSession(true);
    setMemberType('member');
    setIsSignupNicknamePrompt(true);
    setModal('nickname');
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const user = data?.session?.user ?? null;
      setAuthUser(user);
      if (user) applyAuthenticatedMember(user);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (user) applyAuthenticatedMember(user);
      else {
        setIsLoggedInSession(false);
        resetAccountSessionState();
      }
      setAuthLoading(false);
    });
    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!canSyncCloud(authUser)) return;
    let active = true;
    const userEmailLower = (authUser.email || '').trim().toLowerCase();
    const isAdminUser = normalizedAllowedAdmins.includes(userEmailLower);

    (async () => {
      const fallbackName =
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.name ||
        authUser.email?.split('@')[0] ||
        '회원';

      const existingLocalMember = members.find(
        (m) =>
          m.authUserId === authUser.id ||
          m.id === authUser.id ||
          (userEmailLower && (m.email || '').trim().toLowerCase() === userEmailLower)
      );

      const initialSpForNew = existingLocalMember?.servicePass ?? ASSOCIATE_INITIAL_SP;

      const me = await upsertMemberCloud(
        {
          name: existingLocalMember?.nickname || existingLocalMember?.name || fallbackName,
          nickname: existingLocalMember?.nickname || '',
          email: authUser.email,
          oceanPass: existingLocalMember?.oceanPass ?? 0,
          servicePass: initialSpForNew
        },
        authUser
      );

      if (!active) return;

      if (me) {
        const syncedNick = (me.nickname || '').trim();
        setSelectedMemberId(me.id);
        setOceanPass(Math.max(0, Number(me.oceanPass) || 0));
        setServicePass(Math.max(0, Number(me.servicePass) ?? initialSpForNew));
        setNickname(syncedNick);
        setNicknameInput(syncedNick);
        if (!syncedNick) {
          setIsSignupNicknamePrompt(true);
          setModal('nickname');
        }
      }

      const [
        remoteMembers,
        remoteBookings,
        remoteTrainings,
        remoteTours,
        remoteConsultations,
        remoteCharges,
        remoteLogs
      ] = await Promise.all([
        fetchMembersCloud(authUser),
        fetchBookingsCloud(authUser),
        fetchTrainingsCloud(),
        fetchToursCloud(),
        fetchConsultationsCloud(authUser),
        fetchChargeRequestsCloud(authUser),
        fetchDiveLogsCloud(authUser)
      ]);

      if (!active) return;

      if (remoteMembers?.length) {
        setMembers((prev) =>
          remoteMembers.map((rm) => {
            const localMatch = prev.find(
              (lm) =>
                lm.id === rm.id ||
                (rm.authUserId && lm.authUserId === rm.authUserId) ||
                (rm.email && lm.email && lm.email.toLowerCase() === rm.email.toLowerCase())
            );
            return {
              ...rm,
              grade: localMatch?.grade || rm.grade || 'associate'
            };
          })
        );
        const myRemote = remoteMembers.find(
          (m) =>
            m.authUserId === authUser.id ||
            (userEmailLower && (m.email || '').trim().toLowerCase() === userEmailLower)
        );
        if (myRemote) {
          const rNick = (myRemote.nickname || '').trim();
          setSelectedMemberId(myRemote.id);
          setOceanPass(Math.max(0, Number(myRemote.oceanPass) || 0));
          setServicePass(Math.max(0, Number(myRemote.servicePass) || 0));
          setNickname(rNick);
          setNicknameInput(rNick);
        }
      }

      if (remoteBookings) {
        setBookings(
          isAdminUser
            ? remoteBookings
            : remoteBookings.filter((b) => !b.authUserId || b.authUserId === authUser.id)
        );
      }
      if (remoteTrainings?.length) setTrainings(remoteTrainings);
      if (remoteTours?.length) setTours(remoteTours);
      if (remoteConsultations) {
        setConsultations(
          isAdminUser
            ? remoteConsultations
            : remoteConsultations.filter((c) => !c.authUserId || c.authUserId === authUser.id)
        );
      }
      if (remoteCharges) {
        setChargeRequests(
          isAdminUser
            ? remoteCharges
            : remoteCharges.filter(
                (r) =>
                  r.authUserId === authUser.id ||
                  (userEmailLower && (r.memberEmail || '').trim().toLowerCase() === userEmailLower)
              )
        );
      }
      if (remoteLogs) {
        setFreedivingLogs(remoteLogs.freediving.length ? remoteLogs.freediving : INITIAL_FREEDIVING_LOGS);
        setScubaLogs(remoteLogs.scuba.length ? remoteLogs.scuba : INITIAL_SCUBA_LOGS);
      }
    })();

    return () => {
      active = false;
    };
  }, [authUser?.id]);

  useEffect(() => {
    if (!canSyncCloud(authUser)) return;
    const userEmailLower = (authUser.email || '').trim().toLowerCase();
    const isAdminUser = normalizedAllowedAdmins.includes(userEmailLower);

    return subscribeOcean51Realtime({
      authUser,
      onMemberChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setMembers((prev) => prev.filter((m) => m.id !== oldId));
          return;
        }
        const mapped = mapMemberRow(payload.new);
        setMembers((prev) => {
          const exists = prev.some((m) => m.id === mapped.id || m.authUserId === mapped.authUserId);
          return exists
            ? prev.map((m) =>
                m.id === mapped.id || m.authUserId === mapped.authUserId
                  ? { ...mapped, grade: m.grade || mapped.grade || 'associate' }
                  : m
              )
            : [{ ...mapped, grade: mapped.grade || 'associate' }, ...prev];
        });
        if (mapped.authUserId === authUser.id) {
          setOceanPass(mapped.oceanPass ?? 0);
          setServicePass(mapped.servicePass ?? 0);
          const nextNick = (mapped.nickname || '').trim();
          setNickname(nextNick);
          setNicknameInput(nextNick);
        }
      },
      onBookingChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setBookings((prev) => prev.filter((b) => b.id !== oldId));
          return;
        }
        const mapped = mapBookingRow(payload.new);
        if (!isAdminUser && mapped.authUserId && mapped.authUserId !== authUser.id) return;
        setBookings((prev) => (prev.some((b) => b.id === mapped.id) ? prev.map((b) => (b.id === mapped.id ? mapped : b)) : [mapped, ...prev]));
      },
      onTrainingChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setTrainings((prev) => prev.filter((t) => t.id !== oldId));
          return;
        }
        const mapped = mapTrainingRow(payload.new);
        setTrainings((prev) => (prev.some((t) => t.id === mapped.id) ? prev.map((t) => (t.id === mapped.id ? mapped : t)) : [mapped, ...prev]));
      },
      onTourChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setTours((prev) => prev.filter((t) => t.id !== oldId));
          return;
        }
        const mapped = mapTourRow(payload.new);
        setTours((prev) => (prev.some((t) => t.id === mapped.id) ? prev.map((t) => (t.id === mapped.id ? mapped : t)) : [mapped, ...prev]));
      },
      onConsultationChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setConsultations((prev) => prev.filter((c) => c.id !== oldId));
          return;
        }
        const mapped = mapConsultationRow(payload.new);
        if (!isAdminUser && mapped.authUserId && mapped.authUserId !== authUser.id) return;
        setConsultations((prev) => (prev.some((c) => c.id === mapped.id) ? prev.map((c) => (c.id === mapped.id ? mapped : c)) : [mapped, ...prev]));
      },
      onChargeRequestChange: (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId) setChargeRequests((prev) => prev.filter((r) => r.id !== oldId));
          return;
        }
        const mapped = mapChargeRequestRow(payload.new);
        if (!isAdminUser && mapped.authUserId && mapped.authUserId !== authUser.id) return;
        setChargeRequests((prev) => (prev.some((r) => r.id === mapped.id) ? prev.map((r) => (r.id === mapped.id ? mapped : r)) : [mapped, ...prev]));
      }
    });
  }, [authUser?.id]);

  useEffect(() => {
    if (isLoggedInSession && authUser?.id) {
      writeStorageJson(`${STORAGE_KEYS.nickname}_${authUser.id}`, nickname);
    }
  }, [nickname, isLoggedInSession, authUser?.id]);

  useEffect(() => { writeStorageJson(STORAGE_KEYS.members, members); }, [members]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.postLessonReminder, postLessonReminder); }, [postLessonReminder]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.trainings, trainings); }, [trainings]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.tours, tours); }, [tours]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.closedFullDates, closedFullDates); }, [closedFullDates]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.closedSlotMap, closedSlotMap); }, [closedSlotMap]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.stats, stats); }, [stats]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.quests, quests); }, [quests]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.freedivingLogs, freedivingLogs); }, [freedivingLogs]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.scubaLogs, scubaLogs); }, [scubaLogs]);
  useEffect(() => { writeStorageJson(STORAGE_KEYS.specialties, specialties); }, [specialties]);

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

  const handleGoogleAuthClick = async (e) => {
    popBbyong('bbyong', e, 'google-auth-btn');
    if (!isSupabaseConfigured || !supabase) {
      setGuestNotice('Supabase 환경 변수를 확인해 주세요.');
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    if (error) setGuestNotice(`Google 로그인 오류: ${error.message}`);
  };

  const handleLogoutClick = async (e) => {
    popBbyong('bbyong', e, 'logout-btn');
    if (isSupabaseConfigured && supabase) await supabase.auth.signOut();
    setAuthUser(null);
    setIsLoggedInSession(false);
    setRoleView('student');
    setMemberType('guest');
    resetAccountSessionState();
  };

  const openNicknameModal = (e) => {
    popBbyong('bbyong', e, 'open-nickname-btn');
    setNicknameInput(nickname || '');
    setIsSignupNicknamePrompt(false);
    setModal('nickname');
  };

  const handleSaveNickname = (e) => {
    e.preventDefault();
    const cleaned = nicknameInput.trim();
    if (!cleaned) return;
    setNickname(cleaned);
    setMembers((prev) =>
      prev.map((m) =>
        m.id === selectedMemberId || (authUser?.id && m.authUserId === authUser.id)
          ? { ...m, nickname: cleaned, name: cleaned }
          : m
      )
    );
    if (canSyncCloud(authUser)) {
      upsertMemberCloud({ name: cleaned, nickname: cleaned, email: authUser.email, oceanPass, servicePass }, authUser);
    }
    setModal(null);
    setIsSignupNicknamePrompt(false);
    popBbyong('approve', e, 'save-nickname-btn');
  };

  const clampDayToMonth = (yr, mo, day) => Math.min(day, new Date(yr, mo, 0).getDate());

  const cycleCalendarYear = (direction, e) => {
    const idx = CYCLE_YEARS.indexOf(selectedYear);
    const nextYr = CYCLE_YEARS[((idx >= 0 ? idx : 1) + direction + CYCLE_YEARS.length) % CYCLE_YEARS.length];
    setSelectedYear(nextYr);
    setSelectedDay((d) => clampDayToMonth(nextYr, selectedMonth, d));
    popBbyong('bbyong', e, `cycle-year-${direction}`);
  };

  const cycleCalendarMonth = (direction, e) => {
    let nextMo = selectedMonth + direction;
    let nextYr = selectedYear;
    if (nextMo > 12) {
      nextMo = 1;
      const yIdx = CYCLE_YEARS.indexOf(selectedYear);
      nextYr = CYCLE_YEARS[(yIdx + 1) % CYCLE_YEARS.length];
    } else if (nextMo < 1) {
      nextMo = 12;
      const yIdx = CYCLE_YEARS.indexOf(selectedYear);
      nextYr = CYCLE_YEARS[(yIdx - 1 + CYCLE_YEARS.length) % CYCLE_YEARS.length];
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
  const isFullClosed = closedFullDates.includes(selectedDateKey);
  const closedSlotsForDay = closedSlotMap[selectedDateKey] || [];

  const allCourses = [...FREEDIVING_COURSES, ...SCUBA_COURSES, ...HYBRID_COURSES];
  const selectedCourseObj = allCourses.find((c) => c.id === selectedCourseId) || FREEDIVING_COURSES[3];

  const tourDateMap = tours
    .filter((t) => t.status !== 'cancelled')
    .reduce((acc, tr) => {
      getTourDatesInPeriod(tr.period).forEach((k) => {
        if (!acc[k]) acc[k] = [];
        acc[k].push(tr);
      });
      return acc;
    }, {});

  const trainingDateMap = trainings
    .filter((tr) => tr.isOpen)
    .reduce((acc, tr) => {
      if (!acc[tr.date]) acc[tr.date] = [];
      acc[tr.date].push(tr);
      return acc;
    }, {});

  const lessonBookings = bookings.filter((b) => b.category !== 'training' && b.category !== 'tour' && b.status !== 'done' && b.status !== 'declined');
  const activeBookings = bookings.filter((b) => b.status !== 'done' && b.status !== 'declined');
  const myHomeBookings = bookings.filter((b) => b.status !== 'declined');

  useEffect(() => {
    setOpenHomeBookingsBox(myHomeBookings.length > 0);
  }, [myHomeBookings.length]);

  const spentOpSlots = Math.max(0, Math.min(3, 3 - oceanPass));
  const consecutiveDiscountPct = Math.min(10, servicePass * 5);

  const getSlotObj = (slotId) => TIME_SLOTS.find((s) => s.id === slotId) || TIME_SLOTS[0];
  const getVenueObj = (venueId) => VENUES.find((v) => v.id === venueId) || VENUES[0];

  const handleApplyLessonWithOp = async (e) => {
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
    const customTitle = `[강습 신청] ${slotObj.label} · 1 OP 사용`;
    const nextOp = oceanPass - 1;
    const targetSlot = Math.min(3, Math.max(1, 3 - nextOp));
    const targetEl = passSlotRefs.current[targetSlot];

    try {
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
          setBookings((prev) => [rpcResult.booking, ...prev]);
        }
        appendCreditLog(`강습 신청 제출 (-1 OP · 관리자 승인 대기)`, `${formatMonthDayWeekday(selectedDateKey)} · ${slotObj.label} → 잔여 ${updatedOp} OP / ${updatedSp} SP`);
        setGuestNotice('강습 신청이 완료되었습니다. 관리자 승인 후 확정됩니다.');
        setPoppingSlot(targetSlot);
        setTimeout(() => setPoppingSlot(null), 420);
        spawnPopAtElement('request', targetEl, e?.clientX, e?.clientY);
        return;
      }
    } catch (err) {
      setGuestNotice(err?.message || '강습 신청 처리 중 오류가 발생했습니다.');
      return;
    }

    const draftBooking = {
      id: `bk-${Date.now()}`,
      authUserId: authUser?.id || null,
      date: selectedDateKey,
      applicantName: currentParticipantName,
      category: 'freediving',
      customTitle,
      slotId: selectedSlotId,
      venueId: selectedVenueId,
      peopleCount: 1,
      opSpent: 1,
      status: 'pending',
      consultRequired: slotObj.consult
    };
    setOceanPass(nextOp);
    const saved = await insertBookingCloud(draftBooking, authUser);
    setBookings((prev) => [saved || draftBooking, ...prev]);
    appendCreditLog(`강습 신청 제출 (-1 OP · 관리자 승인 대기)`, `${formatMonthDayWeekday(selectedDateKey)} · ${slotObj.label}`);
    setPoppingSlot(targetSlot);
    setTimeout(() => setPoppingSlot(null), 420);
    spawnPopAtElement('request', targetEl, e?.clientX, e?.clientY);
  };

  const handleCancelPendingLesson = async (bookingId, e) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target || target.status !== 'pending') return;
    try {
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
        if (refundOp > 0) appendCreditLog(`승인 대기 강습 취소 (+${refundOp} OP 반환)`, `${formatMonthDayWeekday(target.date)} 신청 취소`);
        setBookings((prev) => prev.filter((b) => b.id !== bookingId));
        popBbyong('change', e, `cancel-pending-${bookingId}`);
        return;
      }
    } catch (err) {
      setGuestNotice(err?.message || '신청 취소 중 오류가 발생했습니다.');
      return;
    }
    const refundOp = target.opSpent || 0;
    if (refundOp > 0) setOceanPass((prevOp) => prevOp + refundOp);
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    if (canSyncCloud(authUser)) await deleteBookingCloud(bookingId);
    popBbyong('change', e, `cancel-pending-${bookingId}`);
  };

  const handleCancelOrChangeWithRule = async (modeType, e) => {
    if (blockRestrictedGuestAction('강습 취소', e)) return;
    const isSameDay = modeType === 'sameDay';
    const requiredSp = isSameDay ? 2 : 1;
    const targetBooking = bookings.find((b) => b.id === targetBookingId);
    const refundOp = Math.max(0, Number(targetBooking?.opSpent) || 1);

    if (targetBookingId && canSyncCloud(authUser)) {
      try {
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

        const reasonLabel = isSameDay ? '당일 취소(2 SP 또는 1 OP 차감)' : '1일 전 취소(1 SP 또는 1 OP 차감)';
        const deductText = [
          `1 OP 반환`,
          usedSp > 0 ? `${usedSp} SP 차감` : '',
          usedOp > 0 ? `SP 부족분 ${usedOp} OP 차감` : ''
        ]
          .filter(Boolean)
          .join(' · ');
        appendCreditLog(`${reasonLabel} (${deductText})`, `잔여 크레딧: ${nextOp} OP / ${nextSp} SP`);
        if (nextOp === 0 && bookings.some((b) => b.status === 'done' && b.category !== 'training')) {
          activateFreshPostLessonCycle();
        }
        popBbyong('change', e, targetBookingId);
        setModal(null);
        return;
      } catch (err) {
        setGuestNotice(err?.message || '취소 처리 중 오류가 발생했습니다.');
        return;
      }
    }

    let nextSp = servicePass;
    let nextOp = oceanPass + refundOp;
    let usedSp = 0;
    let usedOp = 0;

    if (nextSp >= requiredSp) {
      usedSp = requiredSp;
      nextSp -= requiredSp;
    } else {
      usedSp = nextSp;
      const deficit = requiredSp - nextSp;
      nextSp = 0;
      if (nextOp < deficit) {
        setModal('shortage');
        return;
      }
      usedOp = deficit;
      nextOp -= deficit;
    }

    setOceanPass(nextOp);
    setServicePass(nextSp);
    setCombo(0);

    if (targetBookingId) {
      setBookings((prev) => prev.map((b) => (b.id === targetBookingId ? { ...b, status: 'declined' } : b)));
      if (canSyncCloud(authUser)) await updateBookingCloud(targetBookingId, { status: 'declined' });
    }

    const reasonLabel = isSameDay ? '당일 취소(2 SP 또는 1 OP 차감)' : '1일 전 취소(1 SP 또는 1 OP 차감)';
    const deductText = [
      `${refundOp} OP 반환`,
      usedSp > 0 ? `${usedSp} SP 차감` : '',
      usedOp > 0 ? `SP 부족분 ${usedOp} OP 차감` : ''
    ]
      .filter(Boolean)
      .join(' · ');
    appendCreditLog(`${reasonLabel} (${deductText})`, `잔여 크레딧: ${nextOp} OP / ${nextSp} SP`);
    popBbyong('change', e, targetBookingId || 'rule-cancel');
    setModal(null);
  };

  const handleDecision = async (bookingId, decision, e) => {
    const targetBooking = bookings.find((b) => b.id === bookingId);
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: decision } : b)));
    if (canSyncCloud(authUser)) await updateBookingCloud(bookingId, { status: decision });
    if (decision === 'approved') {
      setJustApprovedId(bookingId);
      setTimeout(() => setJustApprovedId(null), 900);
      popBbyong('approve', e, bookingId);
    } else {
      if (targetBooking && targetBooking.status === 'pending' && (targetBooking.opSpent || 0) > 0) {
        setOceanPass((prevOp) => prevOp + targetBooking.opSpent);
      }
      popBbyong('bbyong', e, bookingId);
    }
  };

  const handleSubmitChargeRequest = async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('포인트 충전 요청', e)) return;
    const qty = Math.max(1, Number(requestChargeCount) || 1);
    const unitPrice = chargeMode === 'sp' ? SP_CHARGE_UNIT_PRICE : 50000;
    const unitLabel = chargeMode === 'sp' ? 'SP' : 'OP';
    const draftReq = {
      id: `cr-${Date.now()}`,
      memberId: selectedMemberId || authUser?.id || null,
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
    setChargeRequests((prev) => [saved || draftReq, ...prev]);
    setModal(null);
    setGuestNotice(`${unitLabel} 포인트 충전 요청(${qty} ${unitLabel} · ${(qty * unitPrice).toLocaleString()}원)이 접수되었습니다.`);
  };

  const handleDecideChargeRequest = async (reqId, decision, e) => {
    const targetReq = chargeRequests.find((r) => r.id === reqId);
    if (!targetReq) return;
    if (decision === 'approved') {
      if (targetReq.chargeType === 'sp') {
        const addSp = Number(targetReq.count) || 1;
        setChargeRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status: 'approved' } : r)));
        if (canSyncCloud(authUser)) await updateChargeRequestCloud(reqId, { status: 'approved' });
        setServicePass((prevSp) => prevSp + addSp);
        setMembers((prev) =>
          prev.map((m) =>
            m.id === targetReq.memberId || (targetReq.authUserId && m.authUserId === targetReq.authUserId)
              ? { ...m, servicePass: (m.servicePass || 0) + addSp }
              : m
          )
        );
        appendCreditLog(`SP 포인트 충전 수락 (+${addSp} SP)`, `${targetReq.memberName} · ${(addSp * SP_CHARGE_UNIT_PRICE).toLocaleString()}원`);
        popBbyong('buy', e, `charge-approve-${reqId}`);
        return;
      }

      try {
        if (canSyncCloud(authUser)) {
          const rpcResult = await approveChargeRequestAtomicCloud(reqId);
          setChargeRequests((prev) => prev.map((r) => (r.id === reqId ? rpcResult?.chargeRequest || { ...r, status: 'approved' } : r)));
          if (rpcResult?.member) {
            setMembers((prev) => prev.map((m) => (m.id === rpcResult.member.id || m.authUserId === rpcResult.member.authUserId ? rpcResult.member : m)));
            if (authUser?.id === rpcResult.member.authUserId || selectedMemberId === rpcResult.member.id) {
              setOceanPass(rpcResult.member.oceanPass ?? 0);
              setServicePass(rpcResult.member.servicePass ?? 0);
            }
          } else {
            setOceanPass((prevOp) => prevOp + (Number(targetReq.count) || 1));
          }
          appendCreditLog(`오션 패스 충전 수락 (+${targetReq.count} OP)`, `${targetReq.memberName} 충전 승인 완료`);
          popBbyong('buy', e, `charge-approve-${reqId}`);
          return;
        }
      } catch (err) {
        setGuestNotice(err?.message || '충전 승인 중 오류가 발생했습니다.');
        return;
      }
      setChargeRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status: 'approved' } : r)));
      setOceanPass((prevOp) => prevOp + (Number(targetReq.count) || 1));
      popBbyong('buy', e, `charge-approve-${reqId}`);
      return;
    }
    setChargeRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status: 'declined' } : r)));
    if (canSyncCloud(authUser)) await updateChargeRequestCloud(reqId, { status: 'declined' });
    popBbyong('bbyong', e, `charge-decline-${reqId}`);
  };

  const handleChangeSelectedMemberGrade = async (nextGrade, e) => {
    const targetMember = members.find((m) => m.id === selectedMemberId) || members[0];
    if (!targetMember) return;
    const isSwitchingToAssociate = nextGrade === 'associate';
    const nextSpForAssociate =
      isSwitchingToAssociate && (Number(targetMember.servicePass) || 0) === 0
        ? ASSOCIATE_INITIAL_SP
        : Math.max(0, Number(targetMember.servicePass) || 0);

    setMembers((prev) =>
      prev.map((m) =>
        m.id === targetMember.id
          ? {
              ...m,
              grade: nextGrade,
              servicePass: isSwitchingToAssociate ? nextSpForAssociate : m.servicePass
            }
          : m
      )
    );

    if (authUser?.id === targetMember.authUserId || authUser?.id === targetMember.id) {
      setMemberGrade(nextGrade);
      if (isSwitchingToAssociate && servicePass === 0) {
        setServicePass(ASSOCIATE_INITIAL_SP);
      }
    }

    if (canSyncCloud(authUser) && isSwitchingToAssociate && nextSpForAssociate > (targetMember.servicePass || 0)) {
      const diffSp = nextSpForAssociate - (targetMember.servicePass || 0);
      try {
        const updated = await adjustMemberPassesAtomicCloud(
          targetMember.id,
          0,
          diffSp,
          `준회원 등급 전환 (${diffSp} SP 지급)`
        );
        if (updated) {
          setMembers((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...updated, grade: nextGrade } : m))
          );
          if (authUser?.id === updated.authUserId) {
            setServicePass(updated.servicePass ?? nextSpForAssociate);
          }
        }
      } catch (err) {
        setGuestNotice(err?.message || '준회원 SP 반영 중 오류가 발생했습니다.');
      }
    }

    appendCreditLog(
      `회원 등급 변경 (${targetMember.nickname || targetMember.name}) → ${nextGrade === 'regular' ? '정회원' : '준회원'}`,
      nextGrade === 'regular' ? '정기 트레이닝 SP 차감 없이 무료 참여' : `비강습 준회원 · 보유 SP ${nextSpForAssociate}`
    );
    popBbyong('approve', e, 'change-member-grade-btn');
  };

  const handleGrantCourseCoins = async (e) => {
    const addOp = Math.max(0, Number(grantOpInput) || 0);
    const addSp = Math.max(0, Number(grantSpInput) || 0);
    if (addOp === 0 && addSp === 0) return;
    const preset = COURSE_COIN_PRESETS.find((p) => p.id === selectedPresetId) || COURSE_COIN_PRESETS[0];
    const targetMember = members.find((m) => m.id === selectedMemberId) || members[0];
    if (!targetMember) return;
    try {
      if (canSyncCloud(authUser)) {
        const updated = await adjustMemberPassesAtomicCloud(targetMember.id, addOp, addSp, `${preset.label} (+${addOp}OP/+${addSp}SP)`);
        if (updated) {
          setMembers((prev) =>
            prev.map((m) =>
              m.id === updated.id ? { ...updated, grade: 'regular' } : m
            )
          );
          if (authUser?.id === updated.authUserId || selectedMemberId === updated.id) {
            setOceanPass(updated.oceanPass ?? 0);
            setServicePass(updated.servicePass ?? 0);
          }
          if (authUser?.id === updated.authUserId) {
            setMemberGrade('regular');
          }
          appendCreditLog(`코스 코인 지급 (${updated.nickname || updated.name}) · +${addOp} OP / +${addSp} SP`, preset.label);
          popBbyong('approve', e, 'grant-course-coins-btn');
          return;
        }
      }
    } catch (err) {
      setGuestNotice(err?.message || '코인 지급 중 오류가 발생했습니다.');
      return;
    }
    const nextOp = (targetMember.oceanPass || 0) + addOp;
    const nextSp = (targetMember.servicePass || 0) + addSp;
    setMembers((prev) =>
      prev.map((m) =>
        m.id === targetMember.id
          ? { ...m, grade: 'regular', oceanPass: nextOp, servicePass: nextSp }
          : m
      )
    );
    if (selectedMemberId === targetMember.id) {
      setOceanPass(nextOp);
      setServicePass(nextSp);
    }
    if (authUser?.id === targetMember.authUserId) {
      setMemberGrade('regular');
    }
    popBbyong('approve', e, 'grant-course-coins-btn');
  };

  const handleDeductMemberCoins = async (e) => {
    const subOp = Math.max(0, Number(deductOpInput) || 0);
    const subSp = Math.max(0, Number(deductSpInput) || 0);
    if (subOp === 0 && subSp === 0) return;
    const targetMember = members.find((m) => m.id === selectedMemberId) || members[0];
    if (!targetMember) return;
    try {
      if (canSyncCloud(authUser)) {
        const updated = await adjustMemberPassesAtomicCloud(targetMember.id, -subOp, -subSp, null);
        if (updated) {
          setMembers((prev) =>
            prev.map((m) =>
              m.id === updated.id ? { ...updated, grade: m.grade || targetMember.grade || 'associate' } : m
            )
          );
          if (authUser?.id === updated.authUserId || selectedMemberId === updated.id) {
            setOceanPass(updated.oceanPass ?? 0);
            setServicePass(updated.servicePass ?? 0);
          }
          appendCreditLog(`관리자 패스 차감 (${updated.nickname || updated.name}) · -${subOp} OP / -${subSp} SP`, `잔여 ${updated.oceanPass} OP / ${updated.servicePass} SP`);
          popBbyong('change', e, 'deduct-member-coins-btn');
          return;
        }
      }
    } catch (err) {
      setGuestNotice(err?.message || '패스 차감 중 오류가 발생했습니다.');
      return;
    }
    const nextOp = Math.max(0, (targetMember.oceanPass || 0) - subOp);
    const nextSp = Math.max(0, (targetMember.servicePass || 0) - subSp);
    setMembers((prev) => prev.map((m) => (m.id === targetMember.id ? { ...m, oceanPass: nextOp, servicePass: nextSp } : m)));
    if (selectedMemberId === targetMember.id) {
      setOceanPass(nextOp);
      setServicePass(nextSp);
    }
    popBbyong('change', e, 'deduct-member-coins-btn');
  };

  const handleCreateTraining = async (e) => {
    e.preventDefault();
    const draftTr = {
      id: createSafeUuid(),
      date: selectedDateKey,
      timeLabel: trTimeLabel.trim() || '오후 8시',
      venueId: trVenueId,
      title: trTitle.trim() || '정기 트레이닝 세션',
      unlimited: trUnlimited,
      capacity: trUnlimited ? null : Math.max(1, Number(trCapacity) || 1),
      enrolled: 0,
      participants: [],
      isOpen: true
    };
    const saved = await insertTrainingCloud(draftTr, authUser);
    const createdTraining = saved || draftTr;
    setTrainings((prev) => [createdTraining, ...prev]);
    setTrainingPage(1);
    setOpenTrainingsBox(true);
    popBbyong('approve', e, createdTraining.id);
  };

  const toggleTrainingOpen = async (id, e) => {
    popBbyong('bbyong', e, `tr-open-${id}`);
    const target = trainings.find((t) => t.id === id);
    const nextOpen = target ? !target.isOpen : false;
    setTrainings((prev) => prev.map((t) => (t.id === id ? { ...t, isOpen: nextOpen } : t)));
    if (canSyncCloud(authUser)) await updateTrainingCloud(id, { isOpen: nextOpen });
  };

  const handleDeleteTraining = async (trItem, e) => {
    popBbyong('change', e, `tr-del-${trItem.id}`);
    setTrainings((prev) => prev.filter((t) => t.id !== trItem.id));
    setJoinedTrainingIds((prev) => prev.filter((id) => id !== trItem.id));
    setBookings((prev) => prev.filter((b) => !(b.category === 'training' && b.trainingId === trItem.id)));
    if (canSyncCloud(authUser) && isValidUuid(trItem.id)) await deleteTrainingCloud(trItem.id);
  };

  const isAlreadyJoinedTraining = (trItem) => {
    if (joinedTrainingIds.includes(trItem.id)) return true;
    const hasBookingForTr = bookings.some(
      (b) =>
        b.category === 'training' &&
        b.trainingId === trItem.id &&
        b.status !== 'declined' &&
        (!authUser?.id || !b.authUserId || b.authUserId === authUser.id)
    );
    if (hasBookingForTr) return true;
    return Array.isArray(trItem.participants) && trItem.participants.includes(currentParticipantName);
  };

  const handleJoinTraining = async (trItem, e) => {
    if (!isLoggedInSession || !authUser) {
      setModal('loginRequired');
      popBbyong('bbyong', e, `tr-login-${trItem.id}`);
      return;
    }
    if (roleView === 'student' && isPastDateKey(trItem.date)) {
      setGuestNotice('지난 일정에는 수강생 예약이 불가합니다.');
      return;
    }
    if (!trItem.isOpen || isAlreadyJoinedTraining(trItem)) {
      if (isAlreadyJoinedTraining(trItem)) {
        setJoinedTrainingIds((prev) => (prev.includes(trItem.id) ? prev : [...prev, trItem.id]));
      }
      return;
    }
    if (!trItem.unlimited && trItem.enrolled >= trItem.capacity) return;

    const safeTrainingId = isValidUuid(trItem.id) ? trItem.id : createSafeUuid();
    if (!isValidUuid(trItem.id)) {
      setTrainings((prev) =>
        prev.map((t) => (t.id === trItem.id ? { ...t, id: safeTrainingId } : t))
      );
    }

    if (!isRegularMember) {
      if (servicePass < 1) {
        setChargeMode('sp');
        setRequestChargeCount('1');
        setModal('spShortage');
        return;
      }
      const nextSp = servicePass - 1;
      setServicePass(nextSp);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === selectedMemberId || (authUser?.id && m.authUserId === authUser.id)
            ? { ...m, servicePass: nextSp }
            : m
        )
      );
      if (canSyncCloud(authUser) && selectedMemberId) {
        try {
          await adjustMemberPassesAtomicCloud(selectedMemberId, 0, -1, null);
        } catch (_err) {
          // 로컬 잔액과 이력을 우선 반영
        }
      }
      appendCreditLog(
        `준회원 정기 트레이닝 참여 (-1 SP)`,
        `${trItem.title} · 잔여 ${nextSp} SP`
      );
    } else {
      appendCreditLog(
        `정회원 정기 트레이닝 무료 참여 (SP 차감 없음)`,
        trItem.title
      );
    }

    const customTitle = `${trItem.title} · ${formatTrainingDateTime12h(trItem.date, trItem.timeLabel)}`;
    setJoinedTrainingIds((prev) => (prev.includes(safeTrainingId) ? prev : [...prev, safeTrainingId]));
    try {
      if (canSyncCloud(authUser)) {
        const rpcResult = await joinTrainingAtomicCloud(safeTrainingId, currentParticipantName, customTitle);
        if (rpcResult?.training) setTrainings((prev) => prev.map((tr) => (tr.id === rpcResult.training.id || tr.id === trItem.id ? rpcResult.training : tr)));
        if (rpcResult?.booking) setBookings((prev) => [rpcResult.booking, ...prev]);
        popBbyong('attend', e, safeTrainingId);
        return;
      }
    } catch (err) {
      setGuestNotice(err?.message || '참여 처리 중 오류가 발생했습니다.');
      return;
    }
    setTrainings((prev) => prev.map((tr) => (tr.id === safeTrainingId || tr.id === trItem.id ? { ...tr, id: safeTrainingId, enrolled: tr.enrolled + 1, participants: [...(tr.participants || []), currentParticipantName] } : tr)));
    setBookings((prev) => [{ id: `bk-tr-${safeTrainingId}-${Date.now()}`, authUserId: authUser?.id || null, trainingId: safeTrainingId, date: trItem.date, applicantName: currentParticipantName, category: 'training', customTitle, isSpecial: true, slotId: 'slot-1', venueId: trItem.venueId, peopleCount: 1, opSpent: 0, status: 'approved', consultRequired: false }, ...prev]);
    popBbyong('attend', e, safeTrainingId);
  };

  const handleCancelTrainingJoin = async (trItem, e) => {
    const safeTrainingId = isValidUuid(trItem.id) ? trItem.id : createSafeUuid();
    try {
      if (canSyncCloud(authUser)) {
        const updatedTr = await cancelTrainingAtomicCloud(safeTrainingId, currentParticipantName);
        if (updatedTr) setTrainings((prev) => prev.map((tr) => (tr.id === updatedTr.id || tr.id === trItem.id ? updatedTr : tr)));
        setJoinedTrainingIds((prev) => prev.filter((id) => id !== trItem.id && id !== safeTrainingId));
        setBookings((prev) => prev.filter((b) => !(b.category === 'training' && (b.trainingId === trItem.id || b.trainingId === safeTrainingId))));
        popBbyong('change', e, `tr-cancel-${safeTrainingId}`);
        return;
      }
    } catch (err) {
      setGuestNotice(err?.message || '참여 취소 중 오류가 발생했습니다.');
      return;
    }
    setJoinedTrainingIds((prev) => prev.filter((id) => id !== trItem.id && id !== safeTrainingId));
    setBookings((prev) => prev.filter((b) => !(b.category === 'training' && (b.trainingId === trItem.id || b.trainingId === safeTrainingId))));
    popBbyong('change', e, `tr-cancel-${safeTrainingId}`);
  };

  const openConsultForCourse = (courseObj, e) => {
    const targetCourse = courseObj || selectedCourseObj;
    popBbyong('request', e, `consult-${targetCourse.id}`);
    setSelectedCourseId(targetCourse.id);
    setConsultCourse(targetCourse);
    setConsultSubmitted(false);
    setAnalogConsultText(`성명:\n연락처:\n등록 상담 코스: ${targetCourse.name} (${targetCourse.base2Price})`);
    setModal('consult');
  };

  const handleSubmitConsult = async (e) => {
    e.preventDefault();
    if (!consultCourse || !analogConsultText.trim()) return;
    const draftConsult = {
      id: `cns-${Date.now()}`,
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
    setConsultations((prev) => [saved || draftConsult, ...prev]);
    setOpenConsultationsBox(true);
    setConsultSubmitted(true);
    popBbyong('request', e, 'consult-submit');
  };

  const handleSaveConsultReply = async (consultId, e) => {
    const draft = (consultReplyInputs[consultId] || '').trim();
    if (!draft) return;
    setConsultations((prev) => prev.map((c) => (c.id === consultId ? { ...c, adminReply: draft, status: 'answered' } : c)));
    if (canSyncCloud(authUser)) await updateConsultationCloud(consultId, { adminReply: draft, status: 'answered' });
    setOpenConsultReplyId(null);
    popBbyong('approve', e, `cns-reply-${consultId}`);
  };

  const handleDeleteConsultation = async (consultId, e) => {
    popBbyong('change', e, `cns-del-${consultId}`);
    setConsultations((prev) => prev.filter((c) => c.id !== consultId));
    if (canSyncCloud(authUser)) await deleteConsultationCloud(consultId);
  };

  const handleAddTour = async (e) => {
    e.preventDefault();
    if (!tourTitle.trim() || !tourPeriod.trim()) return;
    const draftTour = {
      id: `tour-${Date.now()}`,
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
    const saved = await insertTourCloud(draftTour, authUser);
    setTours((prev) => [saved || draftTour, ...prev]);
    setTourTitle('');
    setTourDesc('');
    setTourInitialEnrolled(0);
    popBbyong('approve', e, (saved || draftTour).id);
  };

  const startEditingTour = (trItem, e) => {
    popBbyong('bbyong', e, `tour-edit-start-${trItem.id}`);
    setEditingTourId(trItem.id);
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

  const handleSaveEditedTour = async (tourId, e) => {
    e.preventDefault();
    if (!editTourTitle.trim() || !editTourPeriod.trim()) return;
    const patch = {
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
    setTours((prev) => prev.map((t) => (t.id === tourId ? { ...t, ...patch } : t)));
    if (canSyncCloud(authUser)) await updateTourCloud(tourId, patch);
    setEditingTourId(null);
    popBbyong('approve', e, `tour-edit-save-${tourId}`);
  };

  const handleDeleteTour = async (tourId, e) => {
    popBbyong('change', e, `tour-del-${tourId}`);
    if (editingTourId === tourId) setEditingTourId(null);
    setTours((prev) => prev.filter((t) => t.id !== tourId));
    setBookings((prev) => prev.filter((b) => !(b.category === 'tour' && b.tourId === tourId)));
    if (canSyncCloud(authUser)) await deleteTourCloud(tourId);
  };

  const handleRequestTourJoin = async (trItem, e) => {
    if (!isLoggedInSession || !authUser) {
      setModal('loginRequired');
      popBbyong('bbyong', e, `tour-login-${trItem.id}`);
      return;
    }
    const existing = bookings.find(
      (b) => b.category === 'tour' && b.tourId === trItem.id && b.status !== 'declined'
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

    const firstDate = getTourDatesInPeriod(trItem.period)[0] || selectedDateKey;
    const draftBooking = {
      id: `bk-tour-${trItem.id}-${Date.now()}`,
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
    setBookings((prev) => [saved || draftBooking, ...prev]);
    setTours((prev) =>
      prev.map((t) => (t.id === trItem.id ? { ...t, enrolled: (t.enrolled || 0) + 1 } : t))
    );
    setGuestNotice(`${trItem.title} 참여 요청이 접수되었습니다.`);
    popBbyong('attend', e, `tour-join-${trItem.id}`);
  };

  const handleCancelTourJoin = async (trItem, bookingObj, e) => {
    if (!bookingObj) return;
    setBookings((prev) => prev.filter((b) => b.id !== bookingObj.id));
    setTours((prev) =>
      prev.map((t) =>
        t.id === trItem.id ? { ...t, enrolled: Math.max(0, (t.enrolled || 0) - 1) } : t
      )
    );
    if (canSyncCloud(authUser)) await deleteBookingCloud(bookingObj.id);
    setGuestNotice(`${trItem.title} 참여 요청이 취소되었습니다.`);
    popBbyong('change', e, `tour-cancel-${trItem.id}`);
  };

  const handleUpdateStatFromLog = async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('로그북 기록 변경', e)) return;
    const numeric = Number(newStatValue);
    if (Number.isNaN(numeric) || numeric <= 0) return;
    const prevVal = stats[targetStat] || 0;
    const updatedVal = Math.max(prevVal, numeric);
    const nextStats = { ...stats, [targetStat]: updatedVal };
    setStats(nextStats);
    const labelMap = {
      sta: `STA ${updatedVal}초`,
      dyn: `DYN ${updatedVal}m`,
      fim: `FIM ${updatedVal}m`,
      cwt: `CWT ${updatedVal}m`,
      rescue: `레스큐수심 ${updatedVal}m`
    };
    const draftEntry = {
      id: `fdl-${Date.now()}`,
      logType: 'freediving',
      date: selectedDateKey,
      site: getVenueObj(selectedVenueId).shortName,
      record: labelMap[targetStat],
      statKey: targetStat,
      statValue: updatedVal,
      note: sessionNote.trim() || `${labelMap[targetStat]} 기록 갱신`
    };
    const saved = await insertDiveLogCloud(draftEntry, authUser);
    setFreedivingLogs((prev) => [
      saved
        ? { id: saved.id, date: saved.log_date, site: saved.site, record: saved.record_label, note: saved.note }
        : draftEntry,
      ...prev
    ]);
    setSessionNote('');
    setStarPulseKey((k) => k + 1);
    setLastGainBanner(`기록 저장됨! 현재 최고 기록 ${labelMap[targetStat]}`);
  };

  const handleAddScubaLog = async (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('스쿠버 로그북 저장', e)) return;
    const draftEntry = {
      id: `scl-${Date.now()}`,
      logType: 'scuba',
      date: scDate.trim() || TODAY_DATE_KEY,
      site: scSite.trim() || '수원 스포츠아일랜드',
      depth: scDepth.trim() || '18m',
      time: scTime.trim() || '40분',
      tank: scTank.trim() || '200→75bar',
      note: scNote.trim() || '스쿠버 로그 기록 완료'
    };
    const saved = await insertDiveLogCloud(draftEntry, authUser);
    const finalEntry = saved
      ? {
          id: saved.id,
          date: saved.log_date,
          site: saved.site,
          depth: saved.depth || '-',
          time: saved.dive_time || '-',
          tank: saved.tank || '-',
          note: saved.note || ''
        }
      : draftEntry;

    setScubaLogs((prev) => [finalEntry, ...prev]);
    setScubaPage(1);
    setScNote('');
    popBbyong('specialty', e, finalEntry.id);
  };

  const renderStatusBadge = (status, isTrainingPassFree = false, isWaitlist = false) => {
    if (status === 'pending') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">{isWaitlist ? '⏳ 대기 요청' : '승인 대기'}</span>;
    if (status === 'approved') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-emerald-400 text-slate-950 shrink-0">{isTrainingPassFree ? '✨ 참여 확정' : '✨ 수락 완료'}</span>;
    if (status === 'done') return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">출석 완료</span>;
    return <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">반려됨</span>;
  };

  const renderCourseCardItem = (course, accentRing = 'ring-amber-300') => {
    const isPicked = selectedCourseId === course.id;
    return (
      <div
        key={course.id}
        onClick={() => setSelectedCourseId(course.id)}
        className={`px-4 py-3.5 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer transition ${
          course.featured ? 'bg-slate-950/90 border-amber-300/60' : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
        } ${isPicked ? `ring-1 ${accentRing}` : ''}`}
      >
        <div className="text-xs font-black text-white leading-snug">{course.name}</div>
        <div className="text-right shrink-0 space-y-0.5">
          <div className="text-sm font-black text-amber-300 leading-tight">{course.base2Price}</div>
          <div className="text-[10px] text-slate-400 leading-tight">{course.soloAddText}</div>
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

              {bk.status === 'approved' && !isGuest && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      popBbyong('change', e, `chg-btn-${bk.id}`);
                      setTargetBookingId(bk.id);
                      setModal('simple');
                    }}
                    className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-[10px] truncate"
                  >
                    1일 전 취소(1 SP 또는 1 OP 차감)
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      popBbyong('change', e, `same-btn-${bk.id}`);
                      setTargetBookingId(bk.id);
                      setModal('sameDay');
                    }}
                    className="py-1.5 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 font-bold text-[10px] truncate"
                  >
                    ⚡ 당일 취소(2 SP 또는 1 OP 차감)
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
  const activeAdminMemberGrade = activeAdminMember?.grade === 'regular' ? 'regular' : 'associate';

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
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.grade === 'regular' ? '정회원' : '준회원'}] {m.nickname || m.name || m.email} · {m.oceanPass ?? 0} OP / {m.servicePass ?? 0} SP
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
                  {activeAdminMemberGrade === 'regular' ? '정회원 (트레이닝 무료)' : '준회원 (4 SP 지급 · 1 SP/회)'}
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
              <option key={pr.id} value={pr.id}>{pr.label} ({pr.op} OP · {pr.sp} SP)</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" value={grantOpInput} onChange={(e) => setGrantOpInput(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1 text-xs text-center text-amber-300 font-black" />
            <input type="number" min="0" value={grantSpInput} onChange={(e) => setGrantSpInput(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1 text-xs text-center text-sky-300 font-black" />
          </div>
          <button type="button" onClick={handleGrantCourseCoins} className="w-full py-2 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">
            코인 지급
          </button>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <input type="number" min="0" value={deductOpInput} onChange={(e) => setDeductOpInput(e.target.value)} className="bg-slate-950 border border-amber-400/30 rounded-xl px-2 py-1 text-xs text-center text-amber-200 font-black" />
            <input type="number" min="0" value={deductSpInput} onChange={(e) => setDeductSpInput(e.target.value)} className="bg-slate-950 border border-sky-400/30 rounded-xl px-2 py-1 text-xs text-center text-sky-200 font-black" />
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
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1">
          <button type="button" onClick={(e) => cycleCalendarYear(-1, e)} className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-black text-cyan-300">←</button>
          <span className="text-xs font-black text-white">📆 {selectedYear}년</span>
          <button type="button" onClick={(e) => cycleCalendarYear(1, e)} className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-black text-cyan-300">→</button>
          <button type="button" onClick={(e) => cycleCalendarMonth(-1, e)} className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-black text-cyan-300 ml-1">‹</button>
          <span className="text-xs font-black text-cyan-200">{selectedMonth}월</span>
          <button type="button" onClick={(e) => cycleCalendarMonth(1, e)} className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-black text-cyan-300">›</button>
        </div>
        <div className="text-[10px] text-slate-400">{formatMonthDayWeekday(selectedDateKey)}</div>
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
                  : isSelected
                  ? 'bg-cyan-400 text-slate-950 font-black'
                  : isToday
                  ? 'bg-violet-500/30 text-violet-100 border border-violet-300/70'
                  : 'bg-slate-800/45 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span>{day}</span>
              <div className="flex items-center gap-0.5 mt-0.5">
                {!isDisabledForStudent && (hasBooking || hasTraining || hasTour) && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-slate-950' : 'bg-emerald-400'}`} />
                )}
              </div>
            </button>
          );
        })}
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
    <div className="min-h-screen bg-[#071120] text-white flex justify-center font-sans relative overflow-hidden">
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
        <header className="px-4 py-3 flex items-center justify-between border-b border-slate-800/80 bg-[#0B192C]/95 sticky top-0 z-20">
          <div>
            <h1 className="text-base font-black tracking-wider text-cyan-400">🌊 THE OCEAN 51</h1>
            <p className="text-[10px] text-slate-400">
              {roleView === 'admin'
                ? '관리자 승인·코인·등급 관리'
                : isGuest
                ? '게스트 모드'
                : isLoggedInSession
                ? `${nickname ? `${nickname} · ` : ''}${isRegularMember ? '정회원' : '준회원'} · ${authUser?.email || '회원'}`
                : '디오션51'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRoleSwitchClick}
            className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${roleView === 'admin' ? 'bg-amber-300 text-slate-950 border-amber-200' : 'bg-slate-800 text-cyan-300 border-slate-700'}`}
          >
            {roleView === 'student' ? '🛡️ 관리자 화면' : '🤿 수강생 화면'}
          </button>
        </header>

        {guestNotice && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-300/40 text-amber-200 text-[11px] font-bold text-center">
            👀 {guestNotice}
          </div>
        )}

        <main className="flex-1 px-4 py-3 pb-20 space-y-3 overflow-y-auto">
          {tab === 'home' ? (
            <div className="space-y-3">
              {!isLoggedInSession ? (
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
                  {authLoading ? (
                    <div className="text-[11px] text-slate-400 text-center py-1">인증 상태 확인 중...</div>
                  ) : (
                    <button type="button" onClick={handleGoogleAuthClick} className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition">
                      <span>G</span>
                      <span>Google로 로그인 & 회원 가입</span>
                    </button>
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
                      ✨ {nickname ? `${nickname}님` : '회원'} ({isRegularMember ? '정회원' : '준회원'}) · <span className="text-amber-300">{oceanPass} OP</span> / <span className="text-sky-300">{servicePass} SP</span>
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{authUser?.email || 'Google 계정'}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={openNicknameModal} className="px-2.5 py-1.5 rounded-lg bg-cyan-400/20 text-cyan-200 border border-cyan-400/40 text-[10px] font-black">
                      닉네임 변경
                    </button>
                    <button type="button" onClick={handleLogoutClick} className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-rose-300 border border-slate-700 text-[10px] font-black">
                      로그아웃
                    </button>
                  </div>
                </div>
              )}

              {roleView === 'admin' && (
                <div className="bg-slate-900/95 border border-amber-400/45 rounded-2xl p-3.5 space-y-2.5">
                  <div className="text-xs font-black text-amber-300">🛡️ 강습 신청자 승인</div>
                  {activeBookings.length === 0 ? (
                    <div className="text-[11px] text-slate-400">접수된 신청이 없습니다.</div>
                  ) : (
                    activeBookings.map((item) => (
                      <div key={item.id} className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-white">{item.applicantName || '회원'} · {item.customTitle}</span>
                          {renderStatusBadge(item.status)}
                        </div>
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

              {roleView === 'admin' && chargeRequests.length > 0 && (
                <div className="bg-slate-900/95 border border-cyan-400/45 rounded-2xl p-3 space-y-1.5">
                  <div className="text-xs font-black text-cyan-300">💳 포인트 충전 요청</div>
                  {chargeRequests.map((req) => (
                    <div key={req.id} className="p-2 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-white">
                          {req.memberName} · +{req.count} {req.chargeType === 'sp' ? 'SP' : 'OP'}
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

              {roleView === 'admin' && renderConsultationsCard()}
              {roleView === 'admin' && renderAdminCoinBox()}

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
                    onClick={(e) => openConsultForCourse(FREEDIVING_COURSES[3], e)}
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
                    📆 캘린더 일정 보기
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
              {renderSharedCalendar('cal-main')}

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setOpenTrainingsBox((v) => !v)}
                  className="w-full flex items-center justify-between text-left text-xs font-black text-cyan-300"
                >
                  <span>🌊 정기 트레이닝 일정 ({trainings.length}건)</span>
                  <span className="text-[10px] text-slate-400">{openTrainingsBox ? '접기 ▲' : '펼치기 ▼'}</span>
                </button>
                {openTrainingsBox && (
                  <div className="space-y-2 pt-1">
                    {isLoggedInSession && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-sky-200">
                          {isRegularMember ? '정회원: SP 차감 없이 무료 참여' : `준회원: 참여 시 1 SP 차감 (보유 ${servicePass} SP)`}
                        </span>
                        {!isRegularMember && servicePass < 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setChargeMode('sp');
                              setRequestChargeCount('1');
                              setModal('spShortage');
                            }}
                            className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-black"
                          >
                            SP 충전
                          </button>
                        )}
                      </div>
                    )}

                    {roleView === 'admin' && (
                      <form onSubmit={handleCreateTraining} className="p-2.5 rounded-xl bg-slate-950/85 border border-amber-400/35 space-y-1.5">
                        <input type="text" value={trTitle} onChange={(e) => setTrTitle(e.target.value)} placeholder="트레이닝명" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white" />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input type="text" value={trTimeLabel} onChange={(e) => setTrTimeLabel(e.target.value)} placeholder="오후 8시" className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-cyan-200" />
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
                          ) : isJoined ? (
                            <button type="button" onClick={(e) => handleCancelTrainingJoin(tr, e)} className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-500/40 text-[10px] font-black shrink-0">
                              참여 취소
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

                    <div className="text-center space-y-1 pt-2 border-t border-slate-800/90">
                      <div className="text-[11px] font-bold text-white leading-snug">
                        준회원(비강습회원) 무료 2회 참여 가능.
                        <br />
                        (소진 시 충전 후 이용)
                      </div>
                      <div className="text-[11px] font-black text-white tracking-wide">
                        정회원(강습회원) 평생 무료 참여 가능.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-slate-900/95 border-2 border-emerald-400/65 rounded-2xl p-3.5 space-y-3 shadow-[0_0_24px_rgba(52,211,153,0.16)]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-emerald-300">🎟️ 강습 신청</span>
                  <span className="text-[11px] font-black">
                    보유 <strong className="text-amber-300">{oceanPass} OP</strong> · <strong className="text-sky-300">{servicePass} SP</strong>
                  </span>
                </div>

                <div className="bg-gradient-to-br from-slate-800/90 to-slate-950 border border-slate-700/80 rounded-2xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3].map((slotIndex) => {
                      const isSpent = slotIndex <= spentOpSlots;
                      return (
                        <div
                          key={`op-${slotIndex}`}
                          ref={(el) => { passSlotRefs.current[slotIndex] = el; }}
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 ${
                            poppingSlot === slotIndex ? 'pass-pop-anim' : ''
                          } ${!isSpent ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-200' : 'bg-slate-950 text-slate-600 border-slate-800'}`}
                        >
                          {!isSpent ? 'OP' : '×'}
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
                        {num <= servicePass ? 'SP' : '×'}
                      </div>
                    ))}
                  </div>
                  <div className="text-center text-[10px] text-slate-400 font-bold">
                    오션 패스(OP) <strong className="text-amber-300">{oceanPass}</strong> · 서비스 패스(SP) <strong className="text-sky-300">{servicePass}</strong> · 🔥 {combo} 콤보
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
                          closed ? 'bg-slate-950/40 border-rose-500/25 text-slate-500 line-through' : active ? 'bg-slate-800 border-amber-300 text-white' : 'bg-slate-950/60 border-slate-800 text-slate-400'
                        }`}
                      >
                        <span>{slot.label}</span>
                        {active && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">선택됨</span>}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isGuest || (roleView === 'student' && isSelectedDatePast) || oceanPass < 1}
                  onClick={handleApplyLessonWithOp}
                  className={`w-full py-2.5 px-3 rounded-xl font-black text-xs transition ${
                    isGuest || (roleView === 'student' && isSelectedDatePast) || oceanPass < 1 ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                  }`}
                >
                  ✨ 강습 신청 (1 오션 패스 사용)
                </button>

                {renderLessonApplicationsCard()}

                <div className="bg-gradient-to-br from-slate-900 via-amber-950/35 to-slate-900 border border-amber-300/40 rounded-2xl p-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setOpenPassGuideBox((v) => !v)}
                    className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
                  >
                    <span>🌊 오션 패스(Ocean Pass) 제도 안내</span>
                    <span className="text-[10px] text-slate-400">{openPassGuideBox ? '접기 ▲' : '펼치기 ▼'}</span>
                  </button>
                  {openPassGuideBox && (
                    <div className="space-y-1.5 pt-0.5 text-[11px] text-slate-200 leading-relaxed">
                      <p>디오션51은 모든 강습을 프라이빗 교육으로 진행하고 있습니다.</p>
                      <p className="text-slate-300">
                        잦은 예약 변경으로 인한 일정 운영의 어려움을 개선하고, 모든 회원님께 공정한 강습 기회를 제공하기 위해 오션 패스 제도를 도입합니다.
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
                    <span>📌 오션 패스 &amp; SP 포인트 규칙</span>
                    <span className="text-[10px] text-slate-400">{openPassRulesBox ? '접기 ▲' : '펼치기 ▼'}</span>
                  </button>
                  {openPassRulesBox && (
                    <div className="space-y-1.5 pt-0.5">
                      <div>• 잔여 크레딧 : <strong className="text-amber-300">{oceanPass} OP</strong> <strong className="text-sky-300">{servicePass} SP</strong> ({isRegularMember ? '정회원' : '준회원'})</div>
                      <div>• 정회원(강습회원) : <strong className="text-emerald-300">정기 트레이닝 SP 차감 없이 무료 참여</strong></div>
                      <div>• 준회원(비강습회원) : <strong className="text-sky-300">4 SP 지급 · 정기 트레이닝 참여 시 1 SP 차감</strong></div>
                      <div>• SP 포인트 충전 : <strong className="text-sky-300">1 SP = 10,000원</strong> · 오션 패스 충전 : <strong className="text-amber-300">1 OP = 50,000원</strong></div>
                      <div>• 1일 전 취소 : <strong className="text-sky-300">1 SP 상실</strong>, 당일 취소 또는 노쇼(<strong className="text-sky-300">2 SP 상실</strong>)</div>
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-400/10 border border-amber-300/40 font-bold text-amber-100">
                        포인트 충전 계좌: 100-167-990275 케이뱅크 최창민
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
                          ⚡ SP 충전 (1SP=10,000원)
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
                          💳 OP 충전 (1OP=50,000원)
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
                    <span className="text-xs font-black text-sky-300">✨ 잔여 SP 연속 강습 특별 할인</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-300 text-slate-950 font-black">적용 {consecutiveDiscountPct}%</span>
                    <span className="text-[10px] text-sky-200">{openSpDiscountBox ? '▲' : '▼'}</span>
                  </button>
                  {openSpDiscountBox && (
                    <div className="space-y-1 pt-1">
                      <p className="text-xs font-extrabold text-white">소중한 약속이 새로운 성장의 혜택으로 이어집니다.</p>
                      <p className="text-[11px] font-bold text-sky-300 whitespace-pre-line">
                        {'남은 서비스 패스 1개당 5%, 최대 10%의 할인 혜택이\n다음 강습에 적용됩니다.'}
                      </p>
                      <p className="text-[10px] text-amber-200 font-semibold pt-0.5">
                        ※ 잔여 서비스 패스의 유효기간은 강습 종료일로부터 3개월입니다.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {renderConsultationsCard()}
            </>
          ) : tab === 'courses' ? (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 text-center space-y-1">
                <h2 className="text-sm font-black text-amber-300">📘 코스 등록 · 일정 둘러보기</h2>
                <p className="text-xs text-slate-200 font-bold">모든 과정은 1:1 프라이빗 진행됩니다.</p>
                <p className="text-[11px] text-amber-200/90 font-semibold">카카오채널 '디오션51' 또는 010-7128-8253</p>
              </div>

              {renderSharedCalendar('cal-course')}

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">🕒 {formatMonthDayWeekday(selectedDateKey)} 시간대 현황</span>
                  <span className="text-[10px] font-black text-amber-300">일정 둘러보기</span>
                </div>
                <div className="space-y-1.5">
                  {TIME_SLOTS.map((slot) => {
                    const closed = isFullClosed || closedSlotsForDay.includes(slot.id) || Boolean(tourDateMap[selectedDateKey]?.length);
                    return (
                      <div
                        key={slot.id}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          closed ? 'bg-rose-950/35 border-rose-500/35 text-slate-400' : 'bg-cyan-950/35 border-cyan-400/40 text-white'
                        }`}
                      >
                        <span className="font-bold">{slot.label}</span>
                        {closed ? (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-rose-500 text-white font-black">예약 마감</span>
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">강습 신청 가능</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-slate-800/90 text-center space-y-2">
                  <p className="text-xs font-black text-cyan-200">✨ 원하시는 시간에 강습 신청이 가능합니다! ✨</p>
                  <button
                    type="button"
                    onClick={(e) => openConsultForCourse(selectedCourseObj, e)}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    상담 연결
                  </button>
                </div>
              </div>

              <div className="bg-slate-900/95 border border-amber-300/50 rounded-2xl p-4 space-y-3">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-300 text-slate-950 text-center">
                  <span className="text-xs font-black tracking-wider">🤿 프리다이빙</span>
                </div>
                <div className="space-y-2.5">
                  {FREEDIVING_COURSES.map((fc) => renderCourseCardItem(fc, 'ring-amber-300'))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-sky-400/50 rounded-2xl p-4 space-y-3">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-sky-400 to-blue-400 text-slate-950 text-center">
                  <span className="text-xs font-black tracking-wider">⚓ 스쿠버다이빙</span>
                </div>
                <div className="space-y-2.5">
                  {SCUBA_COURSES.map((sc) => renderCourseCardItem(sc, 'ring-sky-300'))}
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-950/90 via-slate-900 to-cyan-950/80 border border-amber-300/45 rounded-2xl p-4 space-y-3">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-amber-300 via-sky-300 to-blue-400 text-slate-950 text-center">
                  <span className="text-xs font-black tracking-wider">✨🌊 블루 하이브리드 · ALL-ROUNDER 🌊✨</span>
                </div>
                <div className="space-y-2.5">
                  {HYBRID_COURSES.map((hy) => renderCourseCardItem(hy, 'ring-amber-300'))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-4 space-y-3 text-center">
                <div className="text-xs font-black text-amber-300">
                  💰 가격에 포함된 사항
                </div>
                <div className="space-y-0.5 text-[11px]">
                  <div className="font-black text-emerald-300">포함사항</div>
                  <div className="text-slate-200 leading-relaxed">
                    이론 강습, 라이선스 등록비, e-러닝(PADI 프리, 스쿠버과정), 장비렌탈
                  </div>
                </div>
                <div className="space-y-0.5 text-[11px]">
                  <div className="font-black text-amber-300">불포함사항</div>
                  <div className="text-slate-300 leading-relaxed">
                    다이빙 풀 입장료, 해양 실습 실비(스쿠버), 수원 성남 다이빙 풀 장비 렌탈
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black text-amber-300">📍 강습 가능 다이빙 풀</div>
                {VENUES.map((v) => (
                  <div key={v.id} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-left">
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
                  <input type="text" value={tourPeriod} onChange={(e) => setTourPeriod(e.target.value)} placeholder="2026.12.26 ~ 2026.12.28" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                  <input type="text" value={tourRecruitmentNotice} onChange={(e) => setTourRecruitmentNotice(e.target.value)} placeholder="모집 안내 (예: 최대 8인 모집 / 8인 모집 완료)" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-amber-200" />
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="space-y-1">
                      <label className="text-[10px] text-amber-200 font-bold block">예약금</label>
                      <input type="text" value={tourDepositLabel} onChange={(e) => setTourDepositLabel(e.target.value)} placeholder="100,000원" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-amber-300 font-bold" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-sky-200 font-bold block">총 참가 금액</label>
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
                  <textarea rows={2} value={tourDesc} onChange={(e) => setTourDesc(e.target.value)} placeholder="설명" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                  <button type="submit" className="w-full py-2 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">투어 게시 및 캘린더 연동</button>
                </form>
              )}

              {tours.map((tr) => {
                const isEditingThis = editingTourId === tr.id;
                const myTourBooking = bookings.find(
                  (b) => b.category === 'tour' && b.tourId === tr.id && b.status !== 'declined'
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
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-black text-white leading-snug text-left flex-1 min-w-0">
                        {tr.title}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-black shrink-0 ${
                            isTourFull
                              ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40'
                              : 'bg-amber-300 text-slate-950'
                          }`}
                        >
                          {isTourFull ? '🔥모집 완료' : '모집진행중'}
                        </span>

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

                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="rounded-xl bg-slate-950/90 border border-amber-300/45 px-2 py-1.5 flex flex-col items-center justify-center text-center leading-tight">
                        <div className="text-[10px] font-extrabold text-amber-200 leading-tight">예약금</div>
                        <div className="text-xs font-black text-amber-300 leading-tight mt-0.5">{tr.depositLabel || '100,000원'}</div>
                      </div>
                      <div className="rounded-xl bg-slate-950/90 border border-sky-400/50 px-2 py-1.5 flex flex-col items-center justify-center text-center leading-tight">
                        <div className="text-[10px] font-extrabold text-sky-200 leading-tight">총 참가 금액</div>
                        <div className="text-xs font-black text-sky-300 leading-tight mt-0.5">{tr.totalFeeLabel || '890,000원'}</div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed">{tr.description}</p>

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
                          placeholder="2026.12.26 ~ 2026.12.28"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={editTourRecruitmentNotice}
                          onChange={(e) => setEditTourRecruitmentNotice(e.target.value)}
                          placeholder="모집 안내 문구 (임의 입력)"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-200"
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
                            <label className="text-[10px] text-sky-200 font-bold block">총 참가 금액</label>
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
                        <textarea
                          rows={2}
                          value={editTourDesc}
                          onChange={(e) => setEditTourDesc(e.target.value)}
                          placeholder="투어 설명"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="submit"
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
                    <button type="button" onClick={() => setLogMode('freediving')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${logMode === 'freediving' ? 'bg-amber-300 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>프리</button>
                    <button type="button" onClick={() => setLogMode('scuba')} className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${logMode === 'scuba' ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>스쿠버</button>
                  </div>
                </div>

                {logMode === 'freediving' ? (
                  <>
                    <DiveStarChart stats={stats} pulseKey={starPulseKey} />
                    <div className="text-[11px] text-amber-200 font-bold">{lastGainBanner}</div>
                    <form onSubmit={handleUpdateStatFromLog} className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={targetStat}
                          onChange={(e) => {
                            setTargetStat(e.target.value);
                            setNewStatValue(String(stats[e.target.value] || 0));
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-amber-200 font-bold"
                        >
                          <option value="sta">STA (초)</option>
                          <option value="dyn">DYN (m)</option>
                          <option value="fim">FIM (m)</option>
                          <option value="cwt">CWT (m)</option>
                          <option value="rescue">레스큐수심 (m)</option>
                        </select>
                        <input type="number" min="1" value={newStatValue} onChange={(e) => setNewStatValue(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold" />
                      </div>
                      <input type="text" value={sessionNote} onChange={(e) => setSessionNote(e.target.value)} placeholder="세션 메모" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white" />
                      <button type="submit" className="w-full py-2 rounded-xl bg-amber-300 text-slate-950 font-black text-xs">기록 저장 및 반영</button>
                    </form>

                    <div className="space-y-1.5 pt-1">
                      {freedivingLogs.map((fd) => (
                        <div key={fd.id} className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] flex items-center justify-between">
                          <span className="font-bold text-white">{fd.record} · {fd.note}</span>
                          <span className="text-[10px] text-amber-300">{formatMonthDayWeekday(fd.date)}</span>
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
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${federation === fed ? 'bg-amber-300 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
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
                            className={`py-1.5 px-2 rounded-xl text-[11px] font-black border truncate ${selectedLevelIdx === idx ? 'bg-amber-300 text-slate-950 border-amber-200' : 'bg-slate-900 text-slate-300 border-slate-800'}`}
                          >
                            {lv.level}
                          </button>
                        ))}
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-0.5">
                        <div className="font-black text-white">{federation} · {activeLevelObj.level}</div>
                        <div className="text-slate-300">CWT: <strong className="text-amber-300">{activeLevelObj.cwtPass}</strong> · STA: <strong className="text-sky-300">{activeLevelObj.staLabel}</strong> · DYN: <strong className="text-amber-300">{activeLevelObj.dynLabel}</strong></div>
                      </div>
                    </div>

                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-2 mt-2">
                      <div className="text-xs font-black text-amber-300">⚔️ 달성 퀘스트</div>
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
                    <form onSubmit={handleAddScubaLog} className="bg-slate-950/85 border border-sky-500/35 rounded-2xl p-3 space-y-2">
                      <div className="text-xs font-black text-sky-300">📝 스쿠버 로그북 작성</div>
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
                      <button type="submit" className="w-full py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs transition">
                        로그북 저장
                      </button>
                    </form>

                    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setOpenScubaLogsBox((v) => !v)}
                        className="w-full flex items-center justify-between text-left text-xs font-black text-sky-200"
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
                                  <span className="text-[10px] text-sky-300 shrink-0">{formatMonthDayWeekday(sc.date)}</span>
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
                                className="px-2.5 py-1 rounded-lg bg-slate-800 disabled:opacity-40 text-[10px] font-black text-sky-300"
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
                                className="px-2.5 py-1 rounded-lg bg-slate-800 disabled:opacity-40 text-[10px] font-black text-sky-300"
                              >
                                다음 ›
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-950/80 border border-sky-500/35 rounded-2xl p-3 space-y-1.5 mt-2">
                      <div className="text-xs font-black text-sky-200">⚓ 스페셜티</div>
                      {specialties.map((sp) => (
                        <div key={sp.id} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-white truncate">{sp.koName}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              if (blockRestrictedGuestAction('스페셜티 변경', e)) return;
                              setSpecialties((prev) => prev.map((item) => (item.id === sp.id ? { ...item, cleared: !item.cleared } : item)));
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${sp.cleared ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-sky-200'}`}
                          >
                            {sp.cleared ? '✨ 완료' : '도전'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </main>

        <nav className="fixed bottom-0 w-full max-w-md bg-slate-950/95 border-t border-slate-800 grid grid-cols-5 py-2 px-1 z-20">
          {[
            { id: 'home', label: '홈', icon: '🏝️' },
            { id: 'courses', label: '코스등록', icon: '📘' },
            { id: 'pass', label: '캘린더', icon: '📆' },
            { id: 'tours', label: '투어', icon: '🚤' },
            { id: 'logbook', label: '로그북', icon: '📓' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${tab === item.id ? 'text-amber-300' : 'text-slate-500'}`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {modal && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-5 z-50">
            <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl bbyong-pop">
              {modal === 'loginRequired' ? (
                <div className="space-y-3 text-center">
                  <h3 className="text-sm font-black text-amber-300">🌊 안내</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    회원 가입 후 이용이 가능합니다.
                  </p>
                  <button
                    type="button"
                    onClick={async (e) => {
                      setModal(null);
                      await handleGoogleAuthClick(e);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition"
                  >
                    <span>G</span>
                    <span>Google로 로그인 &amp; 회원 가입</span>
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
                    닫기
                  </button>
                </div>
              ) : modal === 'spShortage' ? (
                <div className="space-y-3 text-center">
                  <h3 className="text-sm font-black text-sky-300">SP 포인트가 부족합니다</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    준회원 SP 포인트(기본 4 SP)를 모두 소진하셨습니다.
                    <br />
                    SP 포인트 충전(1 SP = 10,000원) 후 정기 트레이닝에 참여할 수 있습니다.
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
                    ⚡ SP 포인트 충전하기 (1 SP = 10,000원)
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
                      ? `SP 포인트 충전 (1 SP = ${SP_CHARGE_UNIT_PRICE.toLocaleString()}원)`
                      : '오션 패스 충전 (1 OP = 50,000원)'}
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
                      SP (10,000원)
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
                      OP (50,000원)
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200">충전 계좌: 100-167-990275 케이뱅크 최창민</p>
                  <div className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <span>충전 개수 ({chargeMode === 'sp' ? 'SP' : 'OP'})</span>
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
                  <h3 className="text-sm font-black text-amber-300">오션 패스가 부족합니다</h3>
                  <p className="text-xs text-slate-300">관리자 코인 지급 또는 충전 승인 후 이용해 주세요.</p>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-2 rounded-xl bg-slate-800 text-xs text-white font-bold">
                    닫기
                  </button>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-black text-white">
                    {modal === 'simple' ? '1일 전 취소(1 SP 또는 1 OP 차감)' : '당일 취소(2 SP 또는 1 OP 차감)'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {modal === 'simple'
                      ? '강습 신청 시 사용한 1 OP가 반환되며, 1일 전 취소로 1 SP가 차감됩니다. SP가 부족하면 부족분만큼 OP에서 차감됩니다.'
                      : '강습 신청 시 사용한 1 OP가 반환되며, 당일 취소로 2 SP가 차감됩니다. SP가 1개만 남은 경우 1 SP와 1 OP가 소비됩니다.'}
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