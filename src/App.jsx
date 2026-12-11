import React, { useState, useEffect, useRef } from 'react';

const TIME_SLOTS = [
  { id: 'slot-am', label: '10:00 ~ 13:00', consult: false },
  { id: 'slot-pm', label: '14:00 ~ 17:00', consult: false },
  { id: 'slot-eve', label: '17:00 ~ 20:00 시작 ~ 23:00', consult: true }
];

const VENUES = [
  {
    id: 'suwon',
    name: '수원 스포츠아일랜드',
    shortName: '스포츠아일랜드',
    info: '실내 다이빙풀 · 초중급 입문 및 기초 트레이닝 최적화'
  },
  {
    id: 'osan',
    name: '오산 테마잠수풀',
    shortName: '테마잠수풀',
    info: '수심 단계별 트레이닝 · 라인/버디 스킬 연습 특화'
  },
  {
    id: 'yongin',
    name: '용인 딥스테이션',
    shortName: '딥스테이션',
    info: '심도 훈련 및 수중 촬영/컨트롤 집중 코스'
  }
];

const FREEDIVING_COURSES = [
  {
    id: 'fd-trial',
    category: 'freediving',
    name: '체험 (원데이)',
    scheduleText: '1일 3시간 진행',
    base2Price: '120,000원',
    soloAddText: '1인 개인 등록 추가금 없음',
    badge: '원데이',
    featured: false,
    compact: true
  },
  {
    id: 'fd-lv1',
    category: 'freediving',
    name: '레벨1 (풀장2일)',
    scheduleText: '2일 6시간 진행',
    base2Price: '250,000원',
    soloAddText: '1인 개인 등록 추가금 없음',
    badge: '레벨1',
    featured: false,
    compact: true
  },
  {
    id: 'fd-lv2',
    category: 'freediving',
    name: '★ 레벨2 (레벨1+2 · 풀장3일)',
    scheduleText: '풀장 3일 진행',
    base2Price: '290,000원',
    soloAddText: '1인 개인 등록 +50,000원',
    badge: '주력 ★',
    featured: true,
    compact: false
  },
  {
    id: 'fd-lv123',
    category: 'freediving',
    name: '★ 레벨1+2+3 패키지 (풀장6일)',
    scheduleText: '풀장 6일 진행',
    base2Price: '590,000원',
    soloAddText: '1인 개인 등록 +70,000원',
    badge: '패키지 ★',
    featured: true,
    compact: false
  }
];

const SCUBA_COURSES = [
  {
    id: 'sc-trial',
    category: 'scuba',
    name: '스쿠버 체험',
    scheduleText: '2인 이상 등록시',
    base2Price: '70,000원',
    soloAddText: '1인 개인 등록 +30,000원',
    badge: '체험',
    featured: false
  },
  {
    id: 'sc-ow',
    category: 'scuba',
    name: '오픈 워터 다이버',
    scheduleText: '2인 이상 등록시',
    base2Price: '490,000원',
    soloAddText: '1인 개인 등록 +70,000원',
    badge: '입문',
    featured: false
  },
  {
    id: 'sc-oa',
    category: 'scuba',
    name: '★ 오픈+어드 패키지',
    scheduleText: '2인 이상 등록시',
    base2Price: '890,000원',
    soloAddText: '1인 개인 등록 +100,000원',
    badge: '패키지 ★',
    featured: true
  }
];

const HYBRID_COURSES = [
  {
    id: 'hy-fw',
    category: 'hybrid',
    name: '프리다이빙Lv1+2 + 오픈 워터(7일과정)',
    scheduleText: '2인 이상 등록시',
    base2Price: '750,000원',
    soloAddText: '1인 개인 등록 +100,000원',
    badge: '7일 올인원',
    featured: false
  },
  {
    id: 'hy-foad',
    category: 'hybrid',
    name: '★ 프리다이빙Lv1+2 + 오픈+어드밴스드 (9일 과정)',
    scheduleText: '2인 이상 등록시',
    base2Price: '1,150,000원',
    soloAddText: '1인 개인 등록 +150,000원',
    badge: '9일 마스터 ★',
    featured: true
  }
];

const FEDERATION_LEVELS = {
  PADI: [
    {
      level: 'Basic freediver',
      cwtPass: '별도 없음',
      staLabel: '1분 30초',
      staSec: 90,
      dynLabel: '25m',
      dynM: 25
    },
    {
      level: 'Freediver',
      cwtPass: '10m',
      staLabel: '1분 30초',
      staSec: 90,
      dynLabel: '25m',
      dynM: 25
    },
    {
      level: 'Advanced freediver',
      cwtPass: '20m',
      staLabel: '2분 30초',
      staSec: 150,
      dynLabel: '50m',
      dynM: 50
    },
    {
      level: 'Master freediver',
      cwtPass: '32m',
      staLabel: '3분 30초',
      staSec: 210,
      dynLabel: '70m',
      dynM: 70
    }
  ],
  AIDA: [
    {
      level: 'AIDA1',
      cwtPass: '해당 없음',
      staLabel: '기준 없음',
      staSec: 0,
      dynLabel: '기준 없음',
      dynM: 0
    },
    {
      level: 'AIDA2',
      cwtPass: '12m',
      staLabel: '2분',
      staSec: 120,
      dynLabel: '40m',
      dynM: 40
    },
    {
      level: 'AIDA3',
      cwtPass: '24m',
      staLabel: '2분 45초',
      staSec: 165,
      dynLabel: '55m',
      dynM: 55
    },
    {
      level: 'AIDA4',
      cwtPass: '32m',
      staLabel: '3분 30초',
      staSec: 210,
      dynLabel: '70m',
      dynM: 70
    }
  ]
};

const INITIAL_QUESTS = [
  { id: 'q-1', title: '숨 참기(STA) 2분 돌파', targetLabel: 'STA 120초+', statKey: 'sta', threshold: 120, done: false },
  { id: 'q-2', title: '다이나믹(DYN) 35m 도달', targetLabel: 'DYN 35m+', statKey: 'dyn', threshold: 35, done: false },
  { id: 'q-3', title: '프리 이머전(FIM) 18m 기록', targetLabel: 'FIM 18m+', statKey: 'fim', threshold: 18, done: false },
  { id: 'q-4', title: '콘스턴트 웨이트(CWT) 20m 클리어', targetLabel: 'CWT 20m+', statKey: 'cwt', threshold: 20, done: false },
  { id: 'q-5', title: '레스큐 수심 10m 완수', targetLabel: '레스큐 10m+', statKey: 'rescue', threshold: 10, done: false }
];

const INITIAL_SCUBA_LOGS = [
  { id: 'scl-1', date: '2026-12-01', site: '수원 스포츠아일랜드', depth: '12m', time: '40분', tank: '200→90bar', note: '중성부력 기본 연습' },
  { id: 'scl-2', date: '2026-12-03', site: '오산 테마잠수풀', depth: '18m', time: '45분', tank: '200→75bar', note: '트림 자세 교정' },
  { id: 'scl-3', date: '2026-12-05', site: '용인 딥스테이션', depth: '22m', time: '38분', tank: '200→70bar', note: '호흡 페이스 안정' },
  { id: 'scl-4', date: '2026-12-07', site: '수원 스포츠아일랜드', depth: '14m', time: '42분', tank: '200→85bar', note: '마스크 클리어 & 버디 체크' },
  { id: 'scl-5', date: '2026-12-09', site: '오산 테마잠수풀', depth: '20m', time: '44분', tank: '200→80bar', note: '호버링 3분 유지' },
  { id: 'scl-6', date: '2026-12-11', site: '용인 딥스테이션', depth: '25m', time: '36분', tank: '200→65bar', note: '심도 입수 완료' }
];

const INITIAL_SPECIALTIES = [
  { id: 'sp-1', koName: '엔리치드 에어 (나이트록스) 다이버', reason: '잠수시간 연장', cleared: false },
  { id: 'sp-2', koName: '딥 다이버', reason: '심해 수심 확장', cleared: false },
  { id: 'sp-3', koName: '픽 퍼포먼스 보얀시 (정밀 중성부력)', reason: '부력 정밀 제어', cleared: true },
  { id: 'sp-4', koName: '드라이슈트 다이버', reason: '저수온 보온', cleared: false },
  { id: 'sp-5', koName: '난파선 (렉) 다이버', reason: '침몰선 탐사', cleared: false },
  { id: 'sp-6', koName: '나이트 다이버', reason: '야간 수중 탐험', cleared: false },
  { id: 'sp-7', koName: '수중 항법 (언더워터 내비게이션)', reason: '방향 감각', cleared: false },
  { id: 'sp-8', koName: '드리프트 (조류) 다이버', reason: '조류 유영', cleared: false },
  { id: 'sp-9', koName: '보트 다이버', reason: '보트 승하선', cleared: false },
  { id: 'sp-10', koName: '수색과 인양 (서치 앤 리커버리)', reason: '분실물 탐색·인양', cleared: false },
  { id: 'sp-11', koName: '디지털 언더워터 포토그래퍼 (수중 사진)', reason: '수중 촬영', cleared: false },
  { id: 'sp-12', koName: '사이드마운트 다이버', reason: '장비 분산 세팅', cleared: false },
  { id: 'sp-13', koName: '다이버 프로펄션 비히클 (DPV / 수중 스쿠터)', reason: '기동성 향상', cleared: false },
  { id: 'sp-14', koName: '지연된 수면 마커 부이 (DSMB)', reason: '상승 부이 운용', cleared: false },
  { id: 'sp-15', koName: '풀 페이스 마스크 다이버', reason: '안면 보호·호흡', cleared: false },
  { id: 'sp-16', koName: '장비 스페셜리스트 (이큅먼트 스페셜리스트)', reason: '장비 관리·점검', cleared: false },
  { id: 'sp-17', koName: '아이스 다이버', reason: '결빙 수면 다이빙', cleared: false },
  { id: 'sp-18', koName: '동굴 (캐번) 다이버', reason: '수중 동굴 진입', cleared: false },
  { id: 'sp-19', koName: '고도 (알티튜드) 다이버', reason: '고지대 수면 감압', cleared: false },
  { id: 'sp-20', koName: '셀프 릴라이언트 다이버 (독립 다이버)', reason: '독립 다이빙 운용', cleared: false },
  { id: 'sp-21', koName: '어답티브 서포트 다이버', reason: '맞춤 다이빙 지원', cleared: false },
  { id: 'sp-22', koName: '언더워터 내추럴리스트 (수중 자연주의자)', reason: '수중 생태 이해', cleared: false },
  { id: 'sp-23', koName: '피쉬 아이덴티피케이션 (어류 식별)', reason: '어종 구분', cleared: false },
  { id: 'sp-24', koName: 'PADI AWARE 스페셜티', reason: '해양 보호 실천', cleared: false },
  { id: 'sp-25', koName: '산호초 보존 (코랄 리프 컨저베이션)', reason: '산호 서식지 보호', cleared: false },
  { id: 'sp-26', koName: '응급 산소 제공자 (이머전시 옥시전 프로바이더)', reason: '응급 산소 대응', cleared: false }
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

const DEC_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const LEADING_BLANKS = [null, null];

const formatDateKey = (day) => `2026-12-${String(day).padStart(2, '0')}`;

const getDecemberDatesInPeriod = (periodStr) => {
  if (!periodStr) return [];
  const matches = [...periodStr.matchAll(/2026[.-]12[.-](\d{1,2})/g)];
  if (matches.length === 0) return [];

  if (matches.length === 1) {
    const d = Number(matches[0][1]);
    return d >= 1 && d <= 31 ? [formatDateKey(d)] : [];
  }

  const startDay = Number(matches[0][1]);
  const endDay = Number(matches[1][1]);
  if (Number.isNaN(startDay) || Number.isNaN(endDay)) return [];

  const minD = Math.max(1, Math.min(startDay, endDay));
  const maxD = Math.min(31, Math.max(startDay, endDay));
  const keys = [];
  for (let d = minD; d <= maxD; d += 1) {
    keys.push(formatDateKey(d));
  }
  return keys;
};

const INITIAL_TOURS = [
  {
    id: 'tour-1',
    title: '발리 누사페니다 만타 & 드리프트 투어',
    period: '2026.12.26 ~ 2026.12.28',
    description: '만타레이 포인트와 크리스탈 베이 중심 3일 집중 펀다이빙 투어입니다.'
  },
  {
    id: 'tour-2',
    title: '연말 스페셜 펀다이빙 투어',
    period: '2026.12.29 ~ 2026.12.31',
    description: '시즌 마무리 투어로, 해당 기간에는 투어 일정이 캘린더에 함께 표시됩니다.'
  }
];

const INITIAL_BOOKINGS = [
  {
    id: 'bk-1',
    date: '2026-12-12',
    category: 'freediving',
    customTitle: '★ 레벨2 (레벨1+2 · 풀장3일) · 2인 290,000원',
    isSpecial: false,
    slotId: 'slot-am',
    venueId: 'suwon',
    peopleCount: 2,
    status: 'approved',
    consultRequired: false
  }
];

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
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle)
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const statPoints = axes.map((ax, idx) => getPoint(idx, (stats[ax.key] || 0) / ax.max));
  const statPolygon = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div
      key={pulseKey}
      className="bg-slate-950/85 border border-cyan-500/35 rounded-2xl p-3 flex flex-col items-center bbyong-pop"
    >
      <svg viewBox="0 0 230 216" className="w-full max-w-[240px] h-auto overflow-visible">
        {rings.map((ringRatio) => {
          const poly = axes
            .map((_, idx) => {
              const pt = getPoint(idx, ringRatio);
              return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={ringRatio}
              points={poly}
              fill="none"
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((ax, idx) => {
          const outer = getPoint(idx, 1);
          const labelPt = getPoint(idx, 1.24);
          const val = stats[ax.key] ?? 0;
          return (
            <g key={ax.key}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(148, 163, 184, 0.25)"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#E2E8F0"
                fontSize="9.5"
                fontWeight="800"
              >
                {ax.label}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 10.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#22D3EE"
                fontSize="8.5"
                fontWeight="700"
              >
                {val}
                {ax.unit}
              </text>
            </g>
          );
        })}

        <polygon
          points={statPolygon}
          fill="rgba(34, 211, 238, 0.28)"
          stroke="#22D3EE"
          strokeWidth="2"
        />

        {statPoints.map((pt, idx) => (
          <circle
            key={axes[idx].key}
            cx={pt.x}
            cy={pt.y}
            r="3.8"
            fill="#FBBF24"
            stroke="#0F172A"
            strokeWidth="1.2"
          />
        ))}
      </svg>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState('home');
  const [roleView, setRoleView] = useState('student');

  const [logMode, setLogMode] = useState('freediving');
  const [stats, setStats] = useState({
    sta: 105,
    dyn: 28,
    fim: 15,
    cwt: 16,
    rescue: 8
  });
  const [targetStat, setTargetStat] = useState('sta');
  const [newStatValue, setNewStatValue] = useState('125');
  const [sessionNote, setSessionNote] = useState('');
  const [lastGainBanner, setLastGainBanner] = useState('로그를 올려 내 기록을 갱신해 보세요.');
  const [starPulseKey, setStarPulseKey] = useState(0);
  const [bbyongId, setBbyongId] = useState(null);
  const [quests, setQuests] = useState(INITIAL_QUESTS);

  const [federation, setFederation] = useState('PADI');
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(1);

  const [scubaLogs, setScubaLogs] = useState(INITIAL_SCUBA_LOGS);
  const [scubaPage, setScubaPage] = useState(1);
  const [scDate, setScDate] = useState('2026-12-11');
  const [scSite, setScSite] = useState('수원 스포츠아일랜드');
  const [scDepth, setScDepth] = useState('18m');
  const [scTime, setScTime] = useState('40분');
  const [scTank, setScTank] = useState('200→75bar');
  const [scNote, setScNote] = useState('');

  const [specialties, setSpecialties] = useState(INITIAL_SPECIALTIES);

  const [selectedDay, setSelectedDay] = useState(12);
  const [alwaysCourse, setAlwaysCourse] = useState('freediving');
  const [selectedCourseValue, setSelectedCourseValue] = useState('fd-lv2');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-am');
  const [selectedVenueId, setSelectedVenueId] = useState('suwon');
  const [peopleCount, setPeopleCount] = useState(2);

  const [consultCourse, setConsultCourse] = useState(null);
  const [consultName, setConsultName] = useState('');
  const [consultPhone, setConsultPhone] = useState('');
  const [consultNote, setConsultNote] = useState('');
  const [consultSubmitted, setConsultSubmitted] = useState(false);

  const [closedFullDates, setClosedFullDates] = useState([]);
  const [closedSlotMap, setClosedSlotMap] = useState({});

  const [tours, setTours] = useState(INITIAL_TOURS);
  const [tourTitle, setTourTitle] = useState('');
  const [tourPeriod, setTourPeriod] = useState('2026.12.22 ~ 2026.12.24');
  const [tourDesc, setTourDesc] = useState('');

  const [bookings, setBookings] = useState(INITIAL_BOOKINGS);
  const [bookingFilter, setBookingFilter] = useState('all'); // 'all' | 'consult'
  const [openReplyBookingId, setOpenReplyBookingId] = useState(null);
  const [replyInputs, setReplyInputs] = useState({});

  const [regularPasses, setRegularPasses] = useState(3);
  const [bonusPasses, setBonusPasses] = useState(2);
  const [combo, setCombo] = useState(0);
  const [modal, setModal] = useState(null);
  const [targetBookingId, setTargetBookingId] = useState(null);
  const [pops, setPops] = useState([]);
  const [poppingSlot, setPoppingSlot] = useState(null);
  const [justApprovedId, setJustApprovedId] = useState(null);

  const passSlotRefs = useRef({});
  const selectedDateKey = formatDateKey(selectedDay);
  const isFullClosed = closedFullDates.includes(selectedDateKey);
  const closedSlotsForDay = closedSlotMap[selectedDateKey] || [];
  const isCurrentSlotClosed =
    isFullClosed || closedSlotsForDay.includes(selectedSlotId);

  const allCourseOptions = [...FREEDIVING_COURSES, ...SCUBA_COURSES, ...HYBRID_COURSES];
  const selectedCourseObj =
    allCourseOptions.find((c) => c.id === selectedCourseValue) || FREEDIVING_COURSES[2];

  const getCourseListByCategory = (cat) => {
    if (cat === 'scuba') return SCUBA_COURSES;
    if (cat === 'hybrid') return HYBRID_COURSES;
    return FREEDIVING_COURSES;
  };

  const tourDateMap = tours.reduce((acc, tr) => {
    const keys = getDecemberDatesInPeriod(tr.period);
    keys.forEach((k) => {
      if (!acc[k]) acc[k] = [];
      acc[k].push(tr);
    });
    return acc;
  }, {});

  const dayTours = tourDateMap[selectedDateKey] || [];

  const totalPasses = regularPasses + bonusPasses;
  const spentRegularCount = Math.max(0, 3 - regularPasses);

  useEffect(() => {
    if (pops.length === 0) return;
    const timer = setTimeout(() => {
      setPops((prev) => prev.slice(1));
    }, 900);
    return () => clearTimeout(timer);
  }, [pops]);

  useEffect(() => {
    if (isCurrentSlotClosed && !isFullClosed) {
      const openSlot = TIME_SLOTS.find((s) => !closedSlotsForDay.includes(s.id));
      if (openSlot) setSelectedSlotId(openSlot.id);
    }
  }, [selectedDateKey, isFullClosed, closedSlotsForDay, isCurrentSlotClosed]);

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
      setTimeout(() => {
        setBbyongId((prev) => (prev === id ? null : prev));
      }, 450);
    }
  };

  const getSlotObj = (slotId) =>
    TIME_SLOTS.find((s) => s.id === slotId) || TIME_SLOTS[0];

  const getVenueObj = (venueId) =>
    VENUES.find((v) => v.id === venueId) || VENUES[0];

  const syncQuestsWithStats = (nextStats) => {
    setQuests((prev) =>
      prev.map((q) => ({
        ...q,
        done: q.done || (nextStats[q.statKey] || 0) >= q.threshold
      }))
    );
  };

  const handleUpdateStatFromLog = (e) => {
    e.preventDefault();
    const numeric = Number(newStatValue);
    if (Number.isNaN(numeric) || numeric <= 0) return;

    const prevVal = stats[targetStat] || 0;
    const updatedVal = Math.max(prevVal, numeric);
    const diff = updatedVal - prevVal;
    const nextStats = { ...stats, [targetStat]: updatedVal };

    setStats(nextStats);
    syncQuestsWithStats(nextStats);
    setSessionNote('');
    setStarPulseKey((k) => k + 1);

    const labelMap = {
      sta: `STA ${updatedVal}초`,
      dyn: `DYN ${updatedVal}m`,
      fim: `FIM ${updatedVal}m`,
      cwt: `CWT ${updatedVal}m`,
      rescue: `레스큐수심 ${updatedVal}m`
    };

    setLastGainBanner(
      diff > 0
        ? `기록 반영됨! ${labelMap[targetStat]} (+${diff})`
        : `기록 저장됨! 현재 최고 기록 ${labelMap[targetStat]}`
    );
    popBbyong('quest', e, `stat-${targetStat}`);
  };

  const handleAddScubaLog = (e) => {
    e.preventDefault();
    const entry = {
      id: `scl-${Date.now()}`,
      date: scDate.trim() || '2026-12-11',
      site: scSite.trim() || '지정 풀장',
      depth: scDepth.trim() || '-',
      time: scTime.trim() || '-',
      tank: scTank.trim() || '-',
      note: scNote.trim() || '로그 기록 완료'
    };
    const nextList = [entry, ...scubaLogs];
    setScubaLogs(nextList);
    setScubaPage(1);
    setScNote('');
    popBbyong('specialty', e, entry.id);
  };

  const toggleQuestDone = (questId, e) => {
    popBbyong('quest', e, questId);
    setQuests((prev) =>
      prev.map((q) => (q.id === questId ? { ...q, done: !q.done } : q))
    );
  };

  const toggleSpecialty = (spId, e) => {
    popBbyong('specialty', e, spId);
    setSpecialties((prev) =>
      prev.map((sp) => (sp.id === spId ? { ...sp, cleared: !sp.cleared } : sp))
    );
  };

  const openConsultForCourse = (courseObj, e) => {
    popBbyong('request', e, `consult-${courseObj.id}`);
    setAlwaysCourse(courseObj.category || 'freediving');
    setSelectedCourseValue(courseObj.id);
    setConsultCourse(courseObj);
    setConsultSubmitted(false);
    setConsultNote(
      `${courseObj.name} (${courseObj.scheduleText} ${courseObj.base2Price} / ${courseObj.soloAddText}) 상담 문의합니다.`
    );
    setModal('consult');
  };

  const handleSubmitConsult = (e) => {
    e.preventDefault();
    if (!consultCourse) return;
    const newReq = {
      id: `bk-${Date.now()}`,
      date: selectedDateKey,
      category: consultCourse.category || 'freediving',
      customTitle: `[상담신청] ${consultCourse.name} (${consultCourse.base2Price})`,
      consultName: consultName.trim(),
      consultPhone: consultPhone.trim(),
      consultNote: consultNote.trim(),
      isSpecial: false,
      slotId: selectedSlotId,
      venueId: selectedVenueId,
      peopleCount,
      status: 'pending',
      consultRequired: true
    };
    setBookings((prev) => [newReq, ...prev]);
    setConsultSubmitted(true);
    popBbyong('request', e, 'consult-submit');
  };

  const toggleFullDateClosed = (dateKey, e) => {
    popBbyong('bbyong', e, `full-${dateKey}`);
    setClosedFullDates((prev) =>
      prev.includes(dateKey) ? prev.filter((d) => d !== dateKey) : [...prev, dateKey]
    );
  };

  const toggleSlotClosed = (dateKey, slotId, e) => {
    popBbyong('bbyong', e, `slot-${slotId}`);
    setClosedSlotMap((prev) => {
      const current = prev[dateKey] || [];
      const next = current.includes(slotId)
        ? current.filter((id) => id !== slotId)
        : [...current, slotId];
      return { ...prev, [dateKey]: next };
    });
  };

  const handleAddTour = (e) => {
    e.preventDefault();
    if (!tourTitle.trim() || !tourPeriod.trim()) return;
    const created = {
      id: `tour-${Date.now()}`,
      title: tourTitle.trim(),
      period: tourPeriod.trim(),
      description: tourDesc.trim() || '상세 일정은 신청 후 안내드립니다.'
    };
    setTours((prev) => [created, ...prev]);
    setTourTitle('');
    setTourDesc('');
    popBbyong('approve', e, created.id);
  };

  const handleRequestTour = (tourItem, e) => {
    const newReq = {
      id: `bk-${Date.now()}`,
      date: tourItem.period,
      category: 'tour',
      customTitle: tourItem.title,
      isSpecial: true,
      slotId: 'slot-am',
      venueId: selectedVenueId,
      peopleCount,
      status: 'pending',
      consultRequired: false
    };
    setBookings((prev) => [newReq, ...prev]);
    popBbyong('request', e, tourItem.id);
  };

  const handleRequestBooking = (e) => {
    if (isCurrentSlotClosed) return;
    const slotObj = getSlotObj(selectedSlotId);
    const newReq = {
      id: `bk-${Date.now()}`,
      date: selectedDateKey,
      category: alwaysCourse,
      customTitle: `${selectedCourseObj.name} (${selectedCourseObj.base2Price})`,
      isSpecial: false,
      slotId: selectedSlotId,
      venueId: selectedVenueId,
      peopleCount,
      status: 'pending',
      consultRequired: slotObj.consult
    };
    setBookings((prev) => [newReq, ...prev]);
    popBbyong('request', e, 'req-booking');
  };

  const handleSaveConsultReply = (bookingId, e) => {
    const draft = (replyInputs[bookingId] || '').trim();
    if (!draft) return;
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              adminReply: draft,
              repliedAt: '방금 전'
            }
          : b
      )
    );
    setOpenReplyBookingId(null);
    popBbyong('approve', e, `reply-save-${bookingId}`);
  };

  const handleDecision = (bookingId, decision, e) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: decision } : b))
    );
    if (decision === 'approved') {
      setJustApprovedId(bookingId);
      setTimeout(() => setJustApprovedId(null), 900);
      popBbyong('approve', e, bookingId);
    } else {
      popBbyong('bbyong', e, bookingId);
    }
  };

  const handleAttend = (bookingId, e) => {
    if (regularPasses < 1) {
      setModal('shortage');
      return;
    }
    const targetSlot = Math.min(3, spentRegularCount + 1);
    const targetEl = passSlotRefs.current[targetSlot];

    setRegularPasses(regularPasses - 1);
    setCombo(combo + 1);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'done' } : b))
    );

    setPoppingSlot(targetSlot);
    setTimeout(() => setPoppingSlot(null), 420);
    spawnPopAtElement('attend', targetEl, e?.clientX, e?.clientY);
  };

  const handleConfirmChange = (cost, e) => {
    if (totalPasses < cost) {
      setModal('shortage');
      return;
    }
    let nextBonus = bonusPasses;
    let nextRegular = regularPasses;

    if (nextBonus >= cost) {
      nextBonus -= cost;
    } else {
      const overflow = cost - nextBonus;
      nextBonus = 0;
      nextRegular = Math.max(0, nextRegular - overflow);
    }

    setBonusPasses(nextBonus);
    setRegularPasses(nextRegular);
    setCombo(0);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === targetBookingId
          ? { ...b, date: '2026-12-25', status: 'pending' }
          : b
      )
    );
    popBbyong('change', e, targetBookingId);
    setModal(null);
  };

  const handleReset = (e) => {
    popBbyong('bbyong', e, 'reset-btn');
    setRegularPasses(3);
    setBonusPasses(2);
    setCombo(0);
    setClosedFullDates([]);
    setClosedSlotMap({});
    setTours(INITIAL_TOURS);
    setBookings(INITIAL_BOOKINGS);
    setBookingFilter('all');
    setOpenReplyBookingId(null);
    setReplyInputs({});
    setSelectedDay(12);
    setAlwaysCourse('freediving');
    setSelectedCourseValue('fd-lv2');
    setSelectedSlotId('slot-am');
    setSelectedVenueId('suwon');
    setPeopleCount(2);
    setModal(null);
    setPops([]);
  };

  const renderStatusBadge = (status) => {
    if (status === 'pending') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          승인 대기
        </span>
      );
    }
    if (status === 'approved') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.5)]">
          ✨ 수락 완료
        </span>
      );
    }
    if (status === 'done') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
          출석 완료
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30">
        반려됨
      </span>
    );
  };

  const getBookingCardStyle = (bk) => {
    const isFreshApproved = justApprovedId === bk.id;
    if (bk.status === 'approved') {
      return `bg-gradient-to-br from-emerald-500/25 via-teal-900/40 to-cyan-950/55 border-emerald-400/70 shadow-[0_0_22px_rgba(16,185,129,0.22)] ${
        isFreshApproved ? 'approved-flash' : ''
      }`;
    }
    if (bk.status === 'done') {
      return 'bg-slate-900/45 border-slate-800/70 opacity-70';
    }
    if (bk.status === 'declined') {
      return 'bg-rose-950/25 border-rose-500/30 opacity-75';
    }
    return 'bg-slate-950/75 border-slate-800';
  };

  const levelList = FEDERATION_LEVELS[federation] || FEDERATION_LEVELS.PADI;
  const activeLevelObj = levelList[selectedLevelIdx] || levelList[0];
  const completedQuestCount = quests.filter((q) => q.done).length;
  const clearedSpecialtyCount = specialties.filter((s) => s.cleared).length;

  const pageSize = 5;
  const totalScubaPages = Math.max(1, Math.ceil(scubaLogs.length / pageSize));
  const safeScubaPage = Math.min(scubaPage, totalScubaPages);
  const pagedScubaLogs = scubaLogs.slice(
    (safeScubaPage - 1) * pageSize,
    safeScubaPage * pageSize
  );

  return (
    <div className="min-h-screen bg-[#071120] text-white flex justify-center font-sans relative overflow-hidden">
      <style>{`
        @keyframes popBurst {
          0% {
            opacity: 1;
            transform: translate(-50%, -50%) translate(0px, 0px) scale(0.35);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -50%) translate(var(--dx), var(--dy)) scale(var(--sc));
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%) translate(calc(var(--dx) * 1.25), calc(var(--dy) * 1.25 - 10px)) scale(0.5);
          }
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
        .pop-particle {
          position: fixed;
          pointer-events: none;
          z-index: 9999;
          animation: popBurst 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .pass-pop-anim {
          animation: passBouncePop 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .bbyong-pop {
          animation: bbyongBounce 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .approved-flash {
          animation: approvedFlash 0.65s ease-out;
        }
      `}</style>

      {pops.map((p) => (
        <span
          key={p.id}
          className="pop-particle text-lg select-none"
          style={{
            left: `${p.x}px`,
            top: `${p.y}px`,
            '--dx': `${p.dx}px`,
            '--dy': `${p.dy}px`,
            '--sc': p.scale
          }}
        >
          {p.emoji}
        </span>
      ))}

      <div className="w-full max-w-md min-h-screen bg-[#0B192C] flex flex-col relative shadow-2xl border-x border-slate-800">
        <header className="px-4 py-3 flex items-center justify-between border-b border-slate-800/80 bg-[#0B192C]/95 sticky top-0 z-20">
          <div>
            <h1 className="text-base font-black tracking-wider text-cyan-400">🌊 D-OCEAN 51</h1>
            <p className="text-[10px] text-slate-400">
              {roleView === 'student' ? '수강생 예약 화면' : '관리자 승인·마감·투어 화면'}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              setRoleView(roleView === 'student' ? 'admin' : 'student');
              popBbyong('bbyong', e, 'role-btn');
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
              bbyongId === 'role-btn' ? 'bbyong-pop' : ''
            } ${
              roleView === 'admin'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-800 text-cyan-300 border-slate-700'
            }`}
          >
            {roleView === 'student' ? '🛡️ 관리자 화면' : '🤿 수강생 화면'}
          </button>
        </header>

        <main className="flex-1 px-4 py-3 pb-20 space-y-3 overflow-y-auto">
          {tab === 'home' ? (
            <div className="space-y-3">
              <div className="bg-gradient-to-br from-cyan-950/90 via-slate-900 to-indigo-950/80 border border-cyan-400/35 rounded-2xl p-4 space-y-3 shadow-[0_0_24px_rgba(34,211,238,0.14)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-300/40 font-black">
                    1:1 프라이빗 강습 전문
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">D-OCEAN 51</span>
                </div>

                <div>
                  <h2 className="text-lg font-black text-white tracking-tight">
                    깊은 바다의 자유, 1:1로 온전히
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    모든 과정은 1:1 프라이빗 진행됩니다. 내 호흡과 페이스에 맞춰 프리다이빙, 스쿠버, 블루 하이브리드 코스를 등록해 보세요.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      setTab('courses');
                      popBbyong('bbyong', e, 'hero-courses');
                    }}
                    className={`py-2.5 px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition ${
                      bbyongId === 'hero-courses' ? 'bbyong-pop' : ''
                    }`}
                  >
                    📘 코스 등록 보기 →
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setTab('pass');
                      popBbyong('bbyong', e, 'hero-cal');
                    }}
                    className={`py-2.5 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-cyan-200 border border-cyan-500/35 font-extrabold text-xs transition ${
                      bbyongId === 'hero-cal' ? 'bbyong-pop' : ''
                    }`}
                  >
                    📆 캘린더 예약
                  </button>
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-cyan-300">🌊 핵심 교육 코스</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      setTab('courses');
                      popBbyong('bbyong', e, 'home-all-courses');
                    }}
                    className="text-[11px] font-bold text-amber-300 hover:text-amber-200"
                  >
                    전체보기 →
                  </button>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    setTab('courses');
                    popBbyong('bbyong', e, 'card-fd');
                  }}
                  className={`w-full p-3 rounded-xl bg-slate-950/75 hover:bg-slate-950 border border-cyan-500/30 text-left flex items-center justify-between gap-2 transition ${
                    bbyongId === 'card-fd' ? 'bbyong-pop' : ''
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-cyan-200">🤿 프리다이빙</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      2인 이상 등록시 290,000원~ · 1인 개인 등록 +50,000원~
                    </div>
                  </div>
                  <span className="text-xs font-black text-cyan-400">›</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    setTab('courses');
                    popBbyong('specialty', e, 'card-sc');
                  }}
                  className={`w-full p-3 rounded-xl bg-slate-950/75 hover:bg-slate-950 border border-sky-500/30 text-left flex items-center justify-between gap-2 transition ${
                    bbyongId === 'card-sc' ? 'bbyong-pop' : ''
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-sky-200">⚓ 스쿠버</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      2인 이상 등록시 490,000원~ · 1인 개인 등록 +70,000원~
                    </div>
                  </div>
                  <span className="text-xs font-black text-sky-400">›</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    setTab('courses');
                    popBbyong('quest', e, 'card-hy');
                  }}
                  className={`w-full p-3 rounded-xl bg-gradient-to-r from-indigo-950/80 via-slate-950 to-fuchsia-950/60 hover:brightness-110 border border-fuchsia-400/40 text-left flex items-center justify-between gap-2 transition ${
                    bbyongId === 'card-hy' ? 'bbyong-pop' : ''
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-white">✨ 블루 하이브리드</div>
                    <div className="text-[11px] text-slate-200 mt-0.5">
                      2인 이상 등록시 750,000원~ · 1인 개인 등록 +100,000원~
                    </div>
                  </div>
                  <span className="text-xs font-black text-fuchsia-300">›</span>
                </button>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-violet-300">🚤 펀다이빙 투어 하이라이트</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      setTab('tours');
                      popBbyong('bbyong', e, 'home-tours');
                    }}
                    className="text-[11px] font-bold text-violet-300 hover:text-violet-200"
                  >
                    투어 탭 →
                  </button>
                </div>

                {tours.slice(0, 2).map((tr) => (
                  <div
                    key={tr.id}
                    className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1"
                  >
                    <div className="text-xs font-black text-white">{tr.title}</div>
                    <div className="text-[11px] font-bold text-violet-300">{tr.period}</div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-900/95 border border-amber-400/35 rounded-2xl p-4 space-y-2 text-center">
                <div className="text-xs font-black text-amber-300">💬 1:1 맞춤 코스 상담</div>
                <p className="text-xs text-slate-200 font-bold">
                  모든 과정은 1:1 프라이빗 진행됩니다.
                </p>
                <p className="text-[11px] text-cyan-300 font-bold">
                  카카오채널 &apos;디오션51&apos; 또는 010-7128-8253
                </p>
                <button
                  type="button"
                  onClick={(e) => openConsultForCourse(FREEDIVING_COURSES[2], e)}
                  className={`w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition mt-1 ${
                    bbyongId === `consult-${FREEDIVING_COURSES[2].id}` ? 'bbyong-pop' : ''
                  }`}
                >
                  ✨ 바로 상담 연결하기
                </button>
              </div>
            </div>
          ) : tab === 'pass' ? (
            <>
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-xs font-black text-white">📆 2026년 12월</span>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span><i className="w-1.5 h-1.5 rounded-full bg-violet-400 inline-block mr-1" />투어</span>
                    <span><i className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block mr-1" />예약</span>
                    <span><i className="w-1.5 h-1.5 rounded-full bg-rose-400 inline-block mr-1" />마감</span>
                  </div>
                </div>

                <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-500">
                  {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {LEADING_BLANKS.map((_, idx) => (
                    <div key={`blank-${idx}`} className="h-8" />
                  ))}
                  {DEC_DAYS.map((day) => {
                    const dk = formatDateKey(day);
                    const fullClosed = closedFullDates.includes(dk);
                    const partialClosed = !fullClosed && (closedSlotMap[dk] || []).length > 0;
                    const hasBooking = bookings.some((b) => b.date === dk);
                    const hasTour = Boolean(tourDateMap[dk]?.length);
                    const isSelected = selectedDay === day;

                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={(e) => {
                          setSelectedDay(day);
                          popBbyong('bbyong', e, `day-${day}`);
                        }}
                        className={`h-8 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition ${
                          bbyongId === `day-${day}` ? 'bbyong-pop' : ''
                        } ${
                          isSelected
                            ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                            : fullClosed
                            ? 'bg-rose-950/55 text-rose-300 border border-rose-500/30'
                            : hasTour
                            ? 'bg-violet-950/50 text-violet-200 border border-violet-400/35'
                            : partialClosed
                            ? 'bg-amber-950/40 text-amber-200 border border-amber-500/25'
                            : 'bg-slate-800/45 hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        <span className="leading-none">{day}</span>
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {hasTour && (
                            <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-violet-950' : 'bg-violet-400'}`} />
                          )}
                          {fullClosed && (
                            <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-rose-950' : 'bg-rose-400'}`} />
                          )}
                          {partialClosed && (
                            <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-amber-950' : 'bg-amber-400'}`} />
                          )}
                          {hasBooking && (
                            <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-emerald-950' : 'bg-emerald-400'}`} />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {dayTours.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-slate-800">
                    {dayTours.map((tr) => (
                      <div
                        key={tr.id}
                        className="px-2.5 py-2 rounded-xl bg-violet-500/15 border border-violet-400/40 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-violet-200 truncate">
                            🚤 투어 연동: {tr.title}
                          </div>
                          <div className="text-[10px] text-violet-300/80">
                            {tr.period} · 강습 등록 시 일정 중복 주의
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            setTab('tours');
                            popBbyong('bbyong', e, `tour-link-${tr.id}`);
                          }}
                          className="px-2 py-1 rounded-lg bg-violet-400 text-slate-950 font-black text-[10px] shrink-0"
                        >
                          투어보기
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="grid grid-cols-3 gap-1.5">
                  {['freediving', 'scuba', 'hybrid'].map((cType) => (
                    <button
                      key={cType}
                      type="button"
                      onClick={(e) => {
                        setAlwaysCourse(cType);
                        const list = getCourseListByCategory(cType);
                        if (!list.some((item) => item.id === selectedCourseValue)) {
                          setSelectedCourseValue(list[0].id);
                        }
                        popBbyong('bbyong', e, `ctype-${cType}`);
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-extrabold border truncate transition ${
                        bbyongId === `ctype-${cType}` ? 'bbyong-pop' : ''
                      } ${
                        alwaysCourse === cType
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {CATEGORY_LABELS[cType]}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-300">
                      {alwaysCourse === 'scuba'
                        ? '⚓ 스쿠버 과정'
                        : alwaysCourse === 'hybrid'
                        ? '🌊 블루 하이브리드 과정'
                        : '🤿 프리다이빙 과정'}
                    </span>
                    <span className="font-black text-cyan-300">{selectedCourseObj.base2Price}</span>
                  </div>
                  <select
                    value={selectedCourseValue}
                    onChange={(e) => setSelectedCourseValue(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-cyan-200"
                  >
                    {getCourseListByCategory(alwaysCourse).map((fc) => (
                      <option key={fc.id} value={fc.id}>
                        {fc.name} · {fc.base2Price} ({fc.soloAddText})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">🕒 강습 시간 선택</span>
                    <div className="flex items-center gap-1.5">
                      {isFullClosed && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-extrabold">
                          전체 마감
                        </span>
                      )}
                      <span className="font-black text-cyan-400">{selectedDateKey}</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {TIME_SLOTS.map((slot) => {
                      const slotClosed = isFullClosed || closedSlotsForDay.includes(slot.id);
                      const active = selectedSlotId === slot.id && !slotClosed;
                      return (
                        <div key={slot.id} className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={slotClosed && roleView === 'student'}
                            onClick={(e) => {
                              if (!slotClosed) {
                                setSelectedSlotId(slot.id);
                                popBbyong('bbyong', e, `timeslot-${slot.id}`);
                              }
                            }}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition ${
                              bbyongId === `timeslot-${slot.id}` ? 'bbyong-pop' : ''
                            } ${
                              slotClosed
                                ? 'bg-slate-950/40 border-rose-500/25 text-slate-500 line-through'
                                : active
                                ? 'bg-slate-800 border-cyan-400 text-white'
                                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <span>{slot.label}</span>
                            {slotClosed ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-extrabold no-underline">
                                마감
                              </span>
                            ) : slot.consult ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-extrabold">
                                💬 상담 필수
                              </span>
                            ) : null}
                          </button>

                          {roleView === 'admin' && !isFullClosed && (
                            <button
                              type="button"
                              onClick={(e) => toggleSlotClosed(selectedDateKey, slot.id, e)}
                              className={`px-2.5 py-2 rounded-xl text-[10px] font-black border shrink-0 transition ${
                                closedSlotsForDay.includes(slot.id)
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              }`}
                            >
                              {closedSlotsForDay.includes(slot.id) ? '해제' : '부분마감'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-300">📍 강습 장소 선택</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VENUES.map((v) => {
                      const active = selectedVenueId === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={(e) => {
                            setSelectedVenueId(v.id);
                            popBbyong('bbyong', e, `venue-${v.id}`);
                          }}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border truncate transition ${
                            bbyongId === `venue-${v.id}` ? 'bbyong-pop' : ''
                          } ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                          }`}
                          title={v.name}
                        >
                          {v.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between bg-slate-950/75 border border-slate-800 rounded-xl px-3 py-2">
                  <span className="text-xs text-slate-300 font-bold">👥 인원 수</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        setPeopleCount((prev) => Math.max(1, prev - 1));
                        popBbyong('bbyong', e, 'ppl-minus');
                      }}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black"
                    >
                      -
                    </button>
                    <span className="text-xs font-black text-cyan-300 min-w-[34px] text-center">
                      {peopleCount}명
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        setPeopleCount((prev) => Math.min(6, prev + 1));
                        popBbyong('bbyong', e, 'ppl-plus');
                      }}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black"
                    >
                      +
                    </button>
                  </div>
                </div>

                {roleView === 'admin' && (
                  <button
                    type="button"
                    onClick={(e) => toggleFullDateClosed(selectedDateKey, e)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-black border transition flex items-center justify-between ${
                      isFullClosed
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30'
                    }`}
                  >
                    <span>
                      {isFullClosed
                        ? `🔓 ${selectedDateKey} 전체 마감 해제`
                        : `🚫 ${selectedDateKey} 전체 일정 마감`}
                    </span>
                    <span className="text-[10px] opacity-85">
                      {isFullClosed ? '전체마감됨' : '오픈중'}
                    </span>
                  </button>
                )}

                <div className="bg-gradient-to-br from-slate-800/90 to-slate-950 border border-cyan-500/30 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3].map((slotIndex) => {
                      const isSpent = slotIndex <= spentRegularCount;
                      const isPoppingNow = poppingSlot === slotIndex;
                      return (
                        <div
                          key={`reg-${slotIndex}`}
                          ref={(el) => { passSlotRefs.current[slotIndex] = el; }}
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 transition-all duration-300 ${
                            isPoppingNow ? 'pass-pop-anim' : ''
                          } ${
                            !isSpent
                              ? 'bg-gradient-to-b from-cyan-300 to-cyan-500 text-slate-950 border-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                              : 'bg-slate-950/80 text-emerald-400/75 border-slate-800 scale-90'
                          }`}
                        >
                          {!isSpent ? 'P' : '✓'}
                        </div>
                      );
                    })}

                    <div className="w-px h-6 bg-slate-700 mx-0.5" />

                    {[1, 2].map((num) => {
                      const active = num <= bonusPasses;
                      return (
                        <div
                          key={`bon-${num}`}
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 transition-all duration-300 ${
                            active
                              ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                              : 'bg-slate-950/80 text-slate-700 border-slate-800 scale-90'
                          }`}
                        >
                          {active ? '★' : '×'}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-center gap-3 text-[11px] font-bold text-slate-300">
                    <span>
                      정규(P) <strong className="text-cyan-400">{regularPasses}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      보너스(★) <strong className="text-amber-400">{bonusPasses}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300 font-extrabold">
                      🔥 {combo} 콤보
                    </span>
                  </div>
                </div>

                {roleView === 'student' && (
                  isCurrentSlotClosed ? (
                    <div className="w-full py-2.5 px-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 font-extrabold text-xs text-center">
                      🚫 선택한 일정은 마감되었습니다 (예약 불가)
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestBooking}
                      className={`w-full py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition truncate ${
                        bbyongId === 'req-booking' ? 'bbyong-pop' : ''
                      }`}
                    >
                      ✨ 예약 요청 ({selectedCourseObj.name} · {selectedCourseObj.base2Price} · {peopleCount}명)
                    </button>
                  )
                )}
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-200">
                    {roleView === 'admin' ? '🛡️ 승인 대기열' : '📋 예약 현황'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center bg-slate-950/90 p-0.5 rounded-lg border border-slate-700">
                      <button
                        type="button"
                        onClick={(e) => {
                          setBookingFilter('all');
                          popBbyong('bbyong', e, 'flt-all');
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black transition ${
                          bookingFilter === 'all'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        전체 ({bookings.length})
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          setBookingFilter('consult');
                          popBbyong('bbyong', e, 'flt-consult');
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black transition ${
                          bookingFilter === 'consult'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        상담 신청만 ({bookings.filter((b) => b.consultRequired || (b.customTitle || '').includes('[상담신청]')).length})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-[11px] text-slate-500 hover:text-slate-300"
                    >
                      초기화
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {bookings
                    .filter((b) => {
                      if (bookingFilter !== 'consult') return true;
                      return Boolean(
                        b.consultRequired ||
                          (b.customTitle && b.customTitle.includes('[상담신청]')) ||
                          b.consultNote
                      );
                    })
                    .map((bk) => {
                    const slotInfo = getSlotObj(bk.slotId);
                    const venueObj = getVenueObj(bk.venueId);
                    const displayTitle = bk.customTitle || CATEGORY_LABELS[bk.category];
                    return (
                      <div
                        key={bk.id}
                        className={`p-3 rounded-xl border space-y-2 transition-all duration-300 ${
                          bbyongId === bk.id ? 'bbyong-pop' : ''
                        } ${getBookingCardStyle(bk)}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                              <span>{displayTitle}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/30 text-cyan-200">
                                {venueObj.shortName} · {bk.peopleCount || 1}명
                              </span>
                              {bk.consultRequired && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                  상담
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-300/85 mt-0.5">
                              {bk.date} {bk.category !== 'tour' ? `· ${slotInfo.label}` : ''}
                            </div>
                            {(bk.consultName || bk.consultPhone || bk.consultNote) && (
                              <div className="mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-100 space-y-0.5">
                                {(bk.consultName || bk.consultPhone) && (
                                  <div className="font-bold text-amber-300">
                                    {bk.consultName || '문의자'} {bk.consultPhone ? `(${bk.consultPhone})` : ''}
                                  </div>
                                )}
                                {bk.consultNote && (
                                  <div className="text-slate-200 break-words">{bk.consultNote}</div>
                                )}
                                {bk.adminReply && (
                                  <div className="mt-1.5 pt-1.5 border-t border-amber-400/20 text-[11px] text-cyan-200">
                                    <span className="font-black text-cyan-300">↳ 상담 메모 답장</span>
                                    {bk.repliedAt ? <span className="text-[10px] text-slate-400 ml-1">({bk.repliedAt})</span> : null}
                                    <div className="text-white mt-0.5 break-words">{bk.adminReply}</div>
                                  </div>
                                )}
                                <div className="pt-1 flex items-center justify-end">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      const nextId = openReplyBookingId === bk.id ? null : bk.id;
                                      setOpenReplyBookingId(nextId);
                                      if (nextId && replyInputs[bk.id] === undefined && bk.adminReply) {
                                        setReplyInputs((prev) => ({ ...prev, [bk.id]: bk.adminReply }));
                                      }
                                      popBbyong('bbyong', e, `reply-toggle-${bk.id}`);
                                    }}
                                    className="px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-300/30 text-[10px] font-black transition"
                                  >
                                    {openReplyBookingId === bk.id ? '답장 닫기' : bk.adminReply ? '답장 수정' : '💬 메모 답장'}
                                  </button>
                                </div>
                                {openReplyBookingId === bk.id && (
                                  <div className="pt-1.5 space-y-1.5">
                                    <input
                                      type="text"
                                      value={replyInputs[bk.id] ?? ''}
                                      onChange={(e) =>
                                        setReplyInputs((prev) => ({ ...prev, [bk.id]: e.target.value }))
                                      }
                                      placeholder="상담 답변 메모 입력 (예: 오전 10시 가능, 카카오톡 안내드렸어요)"
                                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500"
                                    />
                                    <button
                                      type="button"
                                      onClick={(e) => handleSaveConsultReply(bk.id, e)}
                                      className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] transition"
                                    >
                                      답장 메모 저장
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          {renderStatusBadge(bk.status)}
                        </div>

                        {roleView === 'admin' && bk.status === 'pending' && (
                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={(e) => handleDecision(bk.id, 'approved', e)}
                              className="py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-black text-xs"
                            >
                              수락
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDecision(bk.id, 'declined', e)}
                              className="py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs"
                            >
                              반려
                            </button>
                          </div>
                        )}

                        {bk.status === 'approved' && (
                          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={(e) => handleAttend(bk.id, e)}
                              className="py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                            >
                              ✅ 출석(-1)
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                popBbyong('change', e, `chg-btn-${bk.id}`);
                                setTargetBookingId(bk.id);
                                setModal('simple');
                              }}
                              className="py-1.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 font-bold text-[11px]"
                            >
                              📅 변경(-1)
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                popBbyong('change', e, `same-btn-${bk.id}`);
                                setTargetBookingId(bk.id);
                                setModal('sameDay');
                              }}
                              className="py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]"
                            >
                              ⚡ 당일(-2)
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : tab === 'courses' ? (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-1.5 text-center">
                <h2 className="text-sm font-black text-cyan-400">📘 코스 등록 · 상담 연결</h2>
                <p className="text-xs text-slate-200 font-bold leading-relaxed">
                  모든 과정은 1:1 프라이빗 진행됩니다.
                </p>
                <p className="text-[11px] text-amber-300 font-bold leading-relaxed">
                  카카오채널 &apos;디오션51&apos; 또는 010-7128-8253
                </p>
              </div>

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-4 space-y-3">
                <div className="py-1.5 px-3 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-center">
                  <span className="text-xs font-black text-cyan-200 tracking-wide">
                    🤿 프리다이빙
                  </span>
                </div>

                <div className="space-y-2.5">
                  {FREEDIVING_COURSES.map((fc) =>
                    fc.compact ? (
                      <div
                        key={fc.id}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-200">{fc.name}</span>
                          <span className="text-[11px] text-cyan-300 font-extrabold ml-2">
                            {fc.base2Price}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1.5">
                            ({fc.soloAddText})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => openConsultForCourse(fc, e)}
                          className={`px-2.5 py-1 rounded-lg bg-amber-400/90 hover:bg-amber-300 text-slate-950 font-black text-[10px] shrink-0 transition ${
                            bbyongId === `consult-${fc.id}` ? 'bbyong-pop' : ''
                          }`}
                        >
                          상담 연결
                        </button>
                      </div>
                    ) : (
                      <div
                        key={fc.id}
                        className={`p-3.5 rounded-xl border space-y-2.5 ${
                          fc.featured
                            ? 'bg-amber-500/10 border-amber-400/35'
                            : 'bg-slate-950/75 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white">{fc.name}</div>
                            <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap">
                              <span>{fc.scheduleText}</span>
                              <span>·</span>
                              <span className="text-cyan-300 font-black">{fc.base2Price}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-200 font-bold">
                                {fc.soloAddText}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                              fc.featured
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {fc.badge}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => openConsultForCourse(fc, e)}
                          className={`w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] transition ${
                            bbyongId === `consult-${fc.id}` ? 'bbyong-pop' : ''
                          }`}
                        >
                          ✨ 과정 선택 상담 연결
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-sky-500/35 rounded-2xl p-4 space-y-3">
                <div className="py-1.5 px-3 rounded-xl bg-sky-500/20 border border-sky-400/50 text-center">
                  <span className="text-xs font-black text-sky-200 tracking-wide">
                    ⚓ 스쿠버
                  </span>
                </div>

                <div className="space-y-2.5">
                  {SCUBA_COURSES.map((sc) => (
                    <div
                      key={sc.id}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        sc.featured
                          ? 'bg-sky-500/10 border-sky-400/35'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white">{sc.name}</div>
                          <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-1.5 flex-wrap">
                            <span>{sc.scheduleText}</span>
                            <span className="text-sky-300 font-black">{sc.base2Price}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-200 font-bold">
                              {sc.soloAddText}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                            sc.featured
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {sc.badge}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => openConsultForCourse(sc, e)}
                        className={`w-full py-2 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-[11px] transition ${
                          bbyongId === `consult-${sc.id}` ? 'bbyong-pop' : ''
                        }`}
                      >
                        ⚓ 스쿠버 과정 선택 상담 연결
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-950/90 via-slate-900 to-cyan-950/80 border border-fuchsia-400/45 rounded-2xl p-4 space-y-3 shadow-[0_0_25px_rgba(129,140,248,0.2)]">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-indigo-500/30 via-fuchsia-500/25 to-cyan-500/30 border border-indigo-300/50 text-center shadow-inner">
                  <span className="text-xs font-black text-white tracking-wider">
                    ✨🌊 블루 하이브리드 · ALL-ROUNDER 🌊✨
                  </span>
                </div>

                <div className="space-y-2.5">
                  {HYBRID_COURSES.map((hy) => (
                    <div
                      key={hy.id}
                      className={`p-3.5 rounded-xl border space-y-2.5 transition ${
                        hy.featured
                          ? 'bg-gradient-to-br from-fuchsia-500/15 via-indigo-950/60 to-cyan-950/50 border-fuchsia-300/50 shadow-[0_0_16px_rgba(217,70,239,0.18)]'
                          : 'bg-slate-950/75 border-indigo-400/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white leading-snug">{hy.name}</div>
                          <div className="text-[11px] text-slate-200 mt-1 flex items-center gap-1.5 flex-wrap">
                            <span>{hy.scheduleText}</span>
                            <span className="text-cyan-300 font-black">{hy.base2Price}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/90 border border-indigo-400/30 text-amber-200 font-bold">
                              {hy.soloAddText}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-black shrink-0 ${
                            hy.featured
                              ? 'bg-gradient-to-r from-amber-300 to-fuchsia-300 text-slate-950'
                              : 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                          }`}
                        >
                          {hy.badge}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => openConsultForCourse(hy, e)}
                        className={`w-full py-2 px-3 rounded-lg bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-cyan-300 hover:brightness-110 text-slate-950 font-black text-[11px] transition shadow-md ${
                          bbyongId === `consult-${hy.id}` ? 'bbyong-pop' : ''
                        }`}
                      >
                        🌊 하이브리드 과정 선택 상담 연결
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black text-amber-300">📍 강습 가능 풀장</div>
                {VENUES.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                  >
                    <div className="text-xs font-extrabold text-white">{v.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{v.info}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'tours' ? (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5">
                <h2 className="text-sm font-black text-cyan-400">🚤 펀다이빙 투어 일정</h2>
                <p className="text-xs text-slate-400 mt-1">
                  등록된 투어 기간은 캘린더에도 자동으로 연동됩니다.
                </p>
              </div>

              {roleView === 'admin' && (
                <form
                  onSubmit={handleAddTour}
                  className="bg-slate-900/95 border border-amber-400/40 rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="text-xs font-black text-amber-300">➕ 새 투어 일정 등록 (관리자)</div>
                  <input
                    type="text"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    placeholder="투어 주제 (예: 발리 누사페니다 만타 투어)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={tourPeriod}
                    onChange={(e) => setTourPeriod(e.target.value)}
                    placeholder="투어 기간 (예: 2026.12.22 ~ 2026.12.24)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                  />
                  <textarea
                    rows={2}
                    value={tourDesc}
                    onChange={(e) => setTourDesc(e.target.value)}
                    placeholder="간단 설명 (포인트, 대상, 준비물 등)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition"
                  >
                    ✨ 투어 일정 추가 및 캘린더 연동
                  </button>
                </form>
              )}

              <div className="space-y-2.5">
                {tours.map((tr) => (
                  <div
                    key={tr.id}
                    className={`bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2 ${
                      bbyongId === tr.id ? 'bbyong-pop' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-white">{tr.title}</div>
                        <div className="text-[11px] font-bold text-violet-300 mt-0.5">
                          🗓️ {tr.period}
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-200 font-bold shrink-0">
                        캘린더 연동됨
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{tr.description}</p>
                    {roleView === 'student' && (
                      <button
                        type="button"
                        onClick={(e) => handleRequestTour(tr, e)}
                        className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition"
                      >
                        ✨ 투어 참여 요청 ({peopleCount}명)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-cyan-400">📓 다이빙 로그북</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/35 font-black">
                    ✨ 이펙트 모드 ON
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      setLogMode('freediving');
                      popBbyong('quest', e, 'mode-fd');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
                      bbyongId === 'mode-fd' ? 'bbyong-pop' : ''
                    } ${
                      logMode === 'freediving'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🤿 프리다이빙
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setLogMode('scuba');
                      popBbyong('specialty', e, 'mode-sc');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
                      bbyongId === 'mode-sc' ? 'bbyong-pop' : ''
                    } ${
                      logMode === 'scuba'
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ⚓ 스쿠버
                  </button>
                </div>
              </div>

              {logMode === 'freediving' ? (
                <>
                  <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-cyan-300">⭐ 다이브 스타</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          STA · DYN · FIM · CWT · 레스큐수심
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 font-extrabold">
                        LV.{Math.floor(stats.sta / 30 + stats.dyn / 10 + stats.cwt / 8)}
                      </span>
                    </div>

                    <DiveStarChart stats={stats} pulseKey={starPulseKey} />

                    <div
                      className={`px-2.5 py-2 rounded-xl bg-amber-400/10 border border-amber-300/30 text-[11px] font-bold text-amber-200 ${
                        bbyongId ? 'bbyong-pop' : ''
                      }`}
                    >
                      {lastGainBanner}
                    </div>

                    <form onSubmit={handleUpdateStatFromLog} className="space-y-2 pt-0.5">
                      <div className="text-[11px] font-black text-white">⬆️ 로그 올리고 기록 갱신</div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={targetStat}
                          onChange={(e) => {
                            const key = e.target.value;
                            setTargetStat(key);
                            setNewStatValue(String(stats[key] || 0));
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-cyan-200"
                        >
                          <option value="sta">STA (초)</option>
                          <option value="dyn">DYN (m)</option>
                          <option value="fim">FIM (m)</option>
                          <option value="cwt">CWT (m)</option>
                          <option value="rescue">레스큐수심 (m)</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          value={newStatValue}
                          onChange={(e) => setNewStatValue(e.target.value)}
                          placeholder="새 기록 입력"
                          className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={sessionNote}
                        onChange={(e) => setSessionNote(e.target.value)}
                        placeholder="세션 한줄 메모 (예: 이퀄라이징 성공, 호흡 안정)"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition"
                      >
                        ✨ 로그 저장 및 다이브 스타 반영
                      </button>
                    </form>
                  </div>

                  <div className="bg-gradient-to-br from-indigo-950/85 via-slate-900 to-cyan-950/75 border border-indigo-400/40 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-indigo-200">
                        🏅 레벨 및 합격 기준
                      </span>
                      <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-xl border border-slate-700">
                        {['PADI', 'AIDA'].map((fed) => (
                          <button
                            key={fed}
                            type="button"
                            onClick={(e) => {
                              setFederation(fed);
                              setSelectedLevelIdx(0);
                              popBbyong('quest', e, `fed-${fed}`);
                            }}
                            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black transition ${
                              federation === fed
                                ? 'bg-amber-400 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {fed}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {levelList.map((lvItem, idx) => (
                        <button
                          key={lvItem.level}
                          type="button"
                          onClick={(e) => {
                            setSelectedLevelIdx(idx);
                            popBbyong('quest', e, `lv-${federation}-${idx}`);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-black border truncate transition ${
                            selectedLevelIdx === idx
                              ? 'bg-indigo-400 text-slate-950 border-indigo-200 bbyong-pop'
                              : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {lvItem.level}
                        </button>
                      ))}
                    </div>

                    <div
                      key={`${federation}-${selectedLevelIdx}`}
                      className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1 bbyong-pop"
                    >
                      <div className="text-xs font-black text-white">
                        ✨ {federation} · {activeLevelObj.level}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        • CWT 합격 수심: <strong className="text-cyan-300">{activeLevelObj.cwtPass}</strong>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        • STA 기준: <strong className="text-amber-300">{activeLevelObj.staLabel}</strong> (현재 {stats.sta}초)
                      </div>
                      <div className="text-[11px] text-slate-300">
                        • DYN 기준: <strong className="text-cyan-300">{activeLevelObj.dynLabel}</strong> (현재 {stats.dyn}m)
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-amber-300">⚔️ 달성 퀘스트</span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {completedQuestCount} / {quests.length} 완료
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {quests.map((q) => {
                        const isDone = q.done || (stats[q.statKey] || 0) >= q.threshold;
                        const isBbyongNow = bbyongId === q.id;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={(e) => toggleQuestDone(q.id, e)}
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                              isBbyongNow ? 'bbyong-pop' : ''
                            } ${
                              isDone
                                ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                                : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold truncate">{q.title}</div>
                              <div className="text-[10px] text-cyan-300 font-bold mt-0.5">
                                목표: {q.targetLabel}
                              </div>
                            </div>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-black shrink-0 ${
                                isDone
                                  ? 'bg-emerald-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {isDone ? '✨ 달성' : '도전중'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <form
                    onSubmit={handleAddScubaLog}
                    className="bg-slate-900/95 border border-sky-500/35 rounded-2xl p-3.5 space-y-2"
                  >
                    <div className="text-xs font-black text-sky-300">📝 스쿠버 일반 로그 작성</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={scDate}
                        onChange={(e) => setScDate(e.target.value)}
                        placeholder="날짜 (2026-12-11)"
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scSite}
                        onChange={(e) => setScSite(e.target.value)}
                        placeholder="다이빙 사이트 / 풀장"
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={scDepth}
                        onChange={(e) => setScDepth(e.target.value)}
                        placeholder="수심 (18m)"
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scTime}
                        onChange={(e) => setScTime(e.target.value)}
                        placeholder="시간 (40분)"
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scTank}
                        onChange={(e) => setScTank(e.target.value)}
                        placeholder="기압 (200→75bar)"
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={scNote}
                      onChange={(e) => setScNote(e.target.value)}
                      placeholder="다이빙 메모"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs transition"
                    >
                      ✨ 로그북 저장
                    </button>
                  </form>

                  <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">
                        📖 로그 목록 ({scubaLogs.length}장)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeScubaPage <= 1}
                          onClick={(e) => {
                            setScubaPage((p) => Math.max(1, p - 1));
                            popBbyong('bbyong', e, 'sc-prev');
                          }}
                          className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
                        >
                          ‹ 이전
                        </button>
                        <span className="text-[10px] font-bold text-slate-300">
                          {safeScubaPage} / {totalScubaPages}
                        </span>
                        <button
                          type="button"
                          disabled={safeScubaPage >= totalScubaPages}
                          onClick={(e) => {
                            setScubaPage((p) => Math.min(totalScubaPages, p + 1));
                            popBbyong('bbyong', e, 'sc-next');
                          }}
                          className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
                        >
                          다음 ›
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {pagedScubaLogs.map((item) => (
                        <div
                          key={item.id}
                          className={`px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-0.5 ${
                            bbyongId === item.id ? 'bbyong-pop border-sky-400/70' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-extrabold text-white">{item.site}</span>
                            <span className="text-[10px] text-cyan-300 font-bold">{item.date}</span>
                          </div>
                          <div className="text-[10px] text-amber-200 font-bold">
                            {item.depth} · {item.time} · {item.tank}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">{item.note}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900/95 border border-sky-500/35 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-sky-200">
                        ⚓ 스페셜티 과정 (26종)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black">
                        {clearedSpecialtyCount} / {specialties.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {specialties.map((sp) => (
                        <div
                          key={sp.id}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                            bbyongId === sp.id ? 'bbyong-pop' : ''
                          } ${
                            sp.cleared
                              ? 'bg-sky-500/20 border-sky-400/60'
                              : 'bg-slate-950/75 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-white">{sp.koName}</span>
                            <span className="text-[11px] font-bold text-cyan-300">{sp.reason}</span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => toggleSpecialty(sp.id, e)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 transition ${
                              sp.cleared
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-slate-800 text-sky-200 border border-sky-500/35 hover:bg-sky-500/20'
                            }`}
                          >
                            {sp.cleared ? '✨ 완료' : '도전'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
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
              onClick={(e) => {
                setTab(item.id);
                popBbyong('bbyong', e, `nav-${item.id}`);
              }}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-bold transition ${
                bbyongId === `nav-${item.id}` ? 'bbyong-pop' : ''
              } ${
                tab === item.id ? 'text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {modal && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-5 z-50">
            <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl">
              {modal === 'consult' && consultCourse ? (
                consultSubmitted ? (
                  <div className="space-y-3 text-center py-1">
                    <div className="text-2xl">💬</div>
                    <h3 className="text-sm font-black text-emerald-300">상담 요청이 접수되었습니다!</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      모든 과정은 1:1 프라이빗 진행됩니다. 카카오채널 &apos;디오션51&apos; 또는 010-7128-8253
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        setModal(null);
                        setTab('pass');
                        popBbyong('bbyong', e, 'modal-to-pass');
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
                    >
                      예약 현황 확인하기 →
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitConsult} className="space-y-2.5">
                    <div>
                      <h3 className="text-sm font-black text-amber-300">💬 과정 선택 상담 연결</h3>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        <strong className="text-white">{consultCourse.name}</strong> · {consultCourse.scheduleText} {consultCourse.base2Price}
                      </p>
                      <p className="text-[10px] text-cyan-300 mt-0.5">{consultCourse.soloAddText}</p>
                      <p className="text-[10px] text-amber-200/90 mt-1">
                        모든 과정은 1:1 프라이빗 진행됩니다. 카카오채널 &apos;디오션51&apos; 또는 010-7128-8253
                      </p>
                    </div>

                    <input
                      type="text"
                      required
                      value={consultName}
                      onChange={(e) => setConsultName(e.target.value)}
                      placeholder="이름 (예: 홍길동)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                    />
                    <input
                      type="tel"
                      required
                      value={consultPhone}
                      onChange={(e) => setConsultPhone(e.target.value)}
                      placeholder="연락처 (예: 010-1234-5678)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                    />
                    <textarea
                      rows={2}
                      value={consultNote}
                      onChange={(e) => setConsultNote(e.target.value)}
                      placeholder="상담 요청 내용"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                    />

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition"
                    >
                      ✨ 상담 접수하기
                    </button>
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      className="w-full py-1 text-xs text-slate-400"
                    >
                      닫기
                    </button>
                  </form>
                )
              ) : modal === 'shortage' ? (
                <>
                  <h3 className="text-sm font-black text-amber-400">정규 교육 패스가 부족합니다</h3>
                  <p className="text-xs text-slate-300">추가 패스(50,000원/개) 구매 후 진행해 주세요.</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      setRegularPasses(regularPasses + 1);
                      setModal(null);
                      popBbyong('buy', e, 'buy-pass');
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    💳 추가 패스 1개 구매 (+1)
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
                    닫기
                  </button>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-black text-white">
                    {modal === 'simple' ? '일정을 변경하시겠어요?' : '⚠️ 당일 변경 안내'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {modal === 'simple' ? '보너스 패스(★) 1개가 차감됩니다.' : '강습 직전 변경으로 2패스가 차감됩니다.'}
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
                    >
                      유지하기
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleConfirmChange(modal === 'simple' ? 1 : 2, e)}
                      className="w-full py-2 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs border border-slate-700"
                    >
                      차감하고 변경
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
