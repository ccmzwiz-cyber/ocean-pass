import React, { useState, useEffect, useRef } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';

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

const OCEAN51_SERVICES = [
  {
    id: 'private',
    title: '프라이빗 교육',
    subtitle: '나에게 맞춘 1:1 전문 교육',
    icon: '🤿',
    targetTab: 'courses',
    externalUrl: null
  },
  {
    id: 'training',
    title: '정기 트레이닝',
    subtitle: '멈추지 않는 다이버의 성장',
    icon: '🌊',
    targetTab: 'pass',
    externalUrl: null
  },
  {
    id: 'tour',
    title: '국내외 다이빙 투어',
    subtitle: '새로운 바다, 새로운 모험',
    icon: '🚤',
    targetTab: 'tours',
    externalUrl: null
  },
  {
    id: 'community',
    title: '다이빙 커뮤니티',
    subtitle: '함께 성장하는 디오셔너 · 네이버 카페',
    icon: '✨',
    targetTab: null,
    externalUrl: CAFE_COMMUNITY_URL
  }
];

const TIME_SLOTS = [
  { id: 'slot-1', partLabel: '1부', label: '1부 · 10:00 ~ 13:00', consult: false },
  { id: 'slot-2', partLabel: '2부', label: '2부 · 14:00 ~ 17:00', consult: false },
  { id: 'slot-3', partLabel: '3부', label: '3부: 저녁 시간대(상담필수)', consult: true }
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
  {
    id: 'fd-trial',
    category: 'freediving',
    name: '체험',
    scheduleText: '3시간 체험',
    base2Price: '70,000원',
    soloAddText: '3시간 체험 · 1인 개인 등록 +30,000원',
    badge: '체험',
    featured: false
  },
  {
    id: 'fd-lv1',
    category: 'freediving',
    name: 'Level 1',
    scheduleText: '',
    base2Price: '120,000원',
    soloAddText: '1인 개인 등록 +30,000원',
    badge: 'Level 1',
    featured: false
  },
  {
    id: 'fd-lv2-pool2',
    category: 'freediving',
    name: 'Level 2',
    scheduleText: '2회 풀장 강습',
    base2Price: '250,000원',
    soloAddText: '2회 풀장 강습 · 1인 개인 등록 추가금 없음',
    badge: 'Level 2',
    featured: false
  },
  {
    id: 'fd-lv12',
    category: 'freediving',
    name: '★ Level 1+2',
    scheduleText: '3회 풀장 강습',
    base2Price: '290,000원',
    soloAddText: '3회 풀장 강습 · 1인 개인 등록 +50,000원',
    badge: '강조 ★',
    featured: true
  },
  {
    id: 'fd-lv123',
    category: 'freediving',
    name: '★ Level 1+2+3 패키지',
    scheduleText: '6회 풀장 강습',
    base2Price: '590,000원',
    soloAddText: '6회 풀장 강습 · 1인 개인 등록 +70,000원',
    badge: '강조 ★',
    featured: true
  }
];

const SCUBA_COURSES = [
  {
    id: 'sc-trial',
    category: 'scuba',
    name: '스쿠버 체험',
    scheduleText: '3시간 진행',
    base2Price: '70,000원',
    soloAddText: '3시간 진행 · 1인 개인 등록 +30,000원',
    badge: '체험',
    featured: false
  },
  {
    id: 'sc-ow',
    category: 'scuba',
    name: '오픈 워터 다이버',
    scheduleText: '3일 과정',
    base2Price: '490,000원',
    soloAddText: '3일 과정 · 1인 개인 등록 +70,000원',
    badge: '입문',
    featured: false
  },
  {
    id: 'sc-aow',
    category: 'scuba',
    name: '어드밴스드 오픈 워터',
    scheduleText: '2일 과정',
    base2Price: '400,000원',
    soloAddText: '2일 과정 · 1인 개인 등록 +100,000원',
    badge: '어드밴스드',
    featured: false
  },
  {
    id: 'sc-oa',
    category: 'scuba',
    name: '★ 오픈+어드 패키지',
    scheduleText: '5일 과정',
    base2Price: '890,000원',
    soloAddText: '5일 과정 · 1인 개인 등록 +100,000원',
    badge: '강조 ★',
    featured: true
  }
];

const HYBRID_COURSES = [
  {
    id: 'hy-fw',
    category: 'hybrid',
    name: '프리다이빙 Lv 1+2 + 오픈 워터',
    scheduleText: '',
    base2Price: '750,000원',
    soloAddText: '1인 개인 등록 +100,000원',
    badge: '올인원',
    featured: false
  },
  {
    id: 'hy-foad',
    category: 'hybrid',
    name: '★ 프리다이빙 Lv 1+2 & 오픈 + 어드',
    scheduleText: '',
    base2Price: '1,150,000원',
    soloAddText: '1인 개인 등록 +150,000원',
    badge: '마스터 ★',
    featured: true
  }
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

const TOUR_STATUS_LABELS = {
  published: '게시',
  hold: '보류',
  cancelled: '취소',
  past: '지난 일정'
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

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const CYCLE_YEARS = [2025, 2026, 2027];
const TODAY_YEAR = 2026;
const TODAY_MONTH = 12;
const TODAY_DAY = 13;
const TODAY_DATE_KEY = '2026-12-13';

const pad2 = (n) => String(n).padStart(2, '0');
const buildDateKey = (year, month, day) => `${year}-${pad2(month)}-${pad2(day)}`;

const isPastDateKey = (dateStr) => {
  const m = String(dateStr || '').match(/^(\d{4})[.-](\d{1,2})[.-](\d{1,2})$/);
  if (!m) return false;
  const norm = `${m[1]}-${pad2(Number(m[2]))}-${pad2(Number(m[3]))}`;
  return norm < TODAY_DATE_KEY;
};

const formatMonthDayWeekday = (dateStr) => {
  if (!dateStr) return '';
  const match = String(dateStr).match(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/);
  if (!match) return String(dateStr);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (Number.isNaN(dt.getTime())) return `${month}월 ${day}일`;
  return `${month}월 ${day}일(${WEEKDAY_NAMES[dt.getDay()]})`;
};

const toTwelveHourKorean = (rawTime) => {
  if (!rawTime) return '';
  const str = String(rawTime).trim();
  const startPart = str.split('~')[0].trim();
  const match = startPart.match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return str;
  const hour24 = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  if (Number.isNaN(hour24) || hour24 < 0 || hour24 > 23) return str;
  const period = hour24 < 12 ? '오전' : '오후';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return minute > 0 ? `${period} ${hour12}시 ${minute}분` : `${period} ${hour12}시`;
};

const formatTrainingDateTime12h = (dateStr, timeLabel) => {
  const match = String(dateStr || '').match(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/);
  const monthDay = match ? `${Number(match[2])}월 ${Number(match[3])}일` : '';
  const twelveTime = toTwelveHourKorean(timeLabel);
  return [monthDay, twelveTime].filter(Boolean).join(' ');
};

const formatPeriodWithoutYear = (periodStr) => {
  if (!periodStr) return '';
  const allDates = [...String(periodStr).matchAll(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/g)];
  if (allDates.length === 0) return String(periodStr);
  if (allDates.length === 1) {
    return formatMonthDayWeekday(`${allDates[0][1]}-${allDates[0][2]}-${allDates[0][3]}`);
  }
  const first = allDates[0];
  const last = allDates[allDates.length - 1];
  const a = formatMonthDayWeekday(`${first[1]}-${first[2]}-${first[3]}`);
  const b = formatMonthDayWeekday(`${last[1]}-${last[2]}-${last[3]}`);
  return `${a} ~ ${b}`;
};

const getDecemberDatesInPeriod = (periodStr) => {
  if (!periodStr) return [];
  const matches = [...periodStr.matchAll(/(\d{4})[.-]12[.-](\d{1,2})/g)];
  if (matches.length === 0) return [];

  if (matches.length === 1) {
    const yr = Number(matches[0][1]);
    const d = Number(matches[0][2]);
    return d >= 1 && d <= 31 ? [buildDateKey(yr, 12, d)] : [];
  }

  const yr = Number(matches[0][1]);
  const startDay = Number(matches[0][2]);
  const endDay = Number(matches[1][2]);
  if (Number.isNaN(startDay) || Number.isNaN(endDay)) return [];

  const minD = Math.max(1, Math.min(startDay, endDay));
  const maxD = Math.min(31, Math.max(startDay, endDay));
  const keys = [];
  for (let d = minD; d <= maxD; d += 1) {
    keys.push(buildDateKey(yr, 12, d));
  }
  return keys;
};

const INITIAL_TOURS = [
  {
    id: 'tour-1',
    title: '발리 누사페니다 만타 & 드리프트 투어',
    period: '2026.12.26 ~ 2026.12.28',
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
    description: '시즌 마무리 투어로, 해당 기간에는 투어 일정이 캘린더에 함께 표시됩니다.',
    status: 'published',
    unlimited: true,
    capacity: null,
    enrolled: 0
  },
  {
    id: 'tour-past',
    title: '12월 초 시즌 오프닝 펀다이빙',
    period: '2026.12.05 ~ 2026.12.06',
    description: '완료된 지난 투어 기록입니다.',
    status: 'past',
    unlimited: false,
    capacity: 6,
    enrolled: 4
  }
];

const INITIAL_TRAININGS = [
  {
    id: 'tr-1',
    date: '2026-12-13',
    timeLabel: '07:00',
    venueId: 'suwon',
    title: '정기 트레이닝 (스테틱 & 다이나믹)',
    unlimited: false,
    capacity: 8,
    enrolled: 3,
    participants: ['김민지', '이서준', '박도윤'],
    isOpen: true
  },
  {
    id: 'tr-2',
    date: '2026-12-13',
    timeLabel: '20:00',
    venueId: 'osan',
    title: '정기 트레이닝 (심도·버디 스킬)',
    unlimited: true,
    capacity: null,
    enrolled: 2,
    participants: ['최하늘', '정유진'],
    isOpen: true
  }
];

const INITIAL_BOOKINGS = [
  {
    id: 'bk-1',
    date: '2026-12-12',
    applicantName: '김다이버',
    category: 'freediving',
    customTitle: '[강습 신청] 1부 · 10:00 ~ 13:00 · 1 OP 사용',
    isSpecial: false,
    slotId: 'slot-1',
    venueId: 'suwon',
    peopleCount: 1,
    opSpent: 1,
    status: 'approved',
    consultRequired: false
  }
];

const INITIAL_CONSULTATIONS = [
  {
    id: 'cns-init-1',
    date: '2026-12-12',
    category: 'course',
    courseName: '★ Level 1+2 · 290,000원',
    analogText: '성명:\n연락처:\n등록 상담 코스: ★ Level 1+2 (290,000원)',
    isGuest: false,
    status: 'pending',
    adminReply: ''
  }
];

const INITIAL_CHARGE_REQUESTS = [];

const INITIAL_MEMBERS = [
  {
    id: 'member-demo-1',
    name: '신규 가입 회원(예시)',
    email: 'diver01@example.com',
    provider: 'google',
    oceanPass: 0,
    servicePass: 0,
    grantedCourses: [],
    joinedAt: '2026-12-12'
  }
];

const INITIAL_CREDIT_HISTORY = [
  {
    id: 'ch-init-1',
    label: '잔여 크레딧 시작 (0 OP + 0 SP)',
    detail: '회원 가입 확인 후 코스에 맞는 코인을 관리자가 지급합니다.',
    time: '초기 설정'
  }
];

const INITIAL_POST_LESSON_REMINDER = {
  active: false,
  cycleCount: 0,
  elapsedDays: 1,
  lastUpdatedAt: ''
};

function readStorageJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장소 예외 무시
  }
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
  const [memberType, setMemberType] = useState('member');
  const [guestNotice, setGuestNotice] = useState('');

  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [isLoggedInSession, setIsLoggedInSession] = useState(false);

  const [nickname, setNickname] = useState(() =>
    readStorageJson(STORAGE_KEYS.nickname, '')
  );
  const [nicknameInput, setNicknameInput] = useState(() =>
    readStorageJson(STORAGE_KEYS.nickname, '')
  );
  const [isSignupNicknamePrompt, setIsSignupNicknamePrompt] = useState(false);

  const [members, setMembers] = useState(() =>
    readStorageJson(STORAGE_KEYS.members, INITIAL_MEMBERS)
  );
  const [selectedMemberId, setSelectedMemberId] = useState(() => {
    const list = readStorageJson(STORAGE_KEYS.members, INITIAL_MEMBERS);
    return list[0]?.id || 'member-demo-1';
  });
  const [selectedPresetId, setSelectedPresetId] = useState(COURSE_COIN_PRESETS[2].id);
  const [grantOpInput, setGrantOpInput] = useState(String(COURSE_COIN_PRESETS[2].op));
  const [grantSpInput, setGrantSpInput] = useState(String(COURSE_COIN_PRESETS[2].sp));
  const [deductOpInput, setDeductOpInput] = useState('1');
  const [deductSpInput, setDeductSpInput] = useState('0');

  const [chargeRequests, setChargeRequests] = useState(() =>
    readStorageJson(STORAGE_KEYS.chargeRequests, INITIAL_CHARGE_REQUESTS)
  );
  const [requestChargeCount, setRequestChargeCount] = useState('1');

  const [postLessonReminder, setPostLessonReminder] = useState(() =>
    readStorageJson(STORAGE_KEYS.postLessonReminder, INITIAL_POST_LESSON_REMINDER)
  );

  const [logMode, setLogMode] = useState('freediving');
  const [stats, setStats] = useState(() =>
    readStorageJson(STORAGE_KEYS.stats, {
      sta: 105,
      dyn: 28,
      fim: 15,
      cwt: 16,
      rescue: 8
    })
  );
  const [targetStat, setTargetStat] = useState('sta');
  const [newStatValue, setNewStatValue] = useState('125');
  const [sessionNote, setSessionNote] = useState('');
  const [lastGainBanner, setLastGainBanner] = useState('로그를 올려 내 기록을 갱신해 보세요.');
  const [starPulseKey, setStarPulseKey] = useState(0);
  const [bbyongId, setBbyongId] = useState(null);
  const [quests, setQuests] = useState(() =>
    readStorageJson(STORAGE_KEYS.quests, INITIAL_QUESTS)
  );

  const [federation, setFederation] = useState('PADI');
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(1);

  const [freedivingLogs, setFreedivingLogs] = useState(() =>
    readStorageJson(STORAGE_KEYS.freedivingLogs, INITIAL_FREEDIVING_LOGS)
  );
  const [openFreedivingLogsBox, setOpenFreedivingLogsBox] = useState(false);

  const [scubaLogs, setScubaLogs] = useState(() =>
    readStorageJson(STORAGE_KEYS.scubaLogs, INITIAL_SCUBA_LOGS)
  );
  const [scubaPage, setScubaPage] = useState(1);
  const [openScubaLogsBox, setOpenScubaLogsBox] = useState(false);
  const [scDate, setScDate] = useState('2026-12-11');
  const [scSite, setScSite] = useState('수원 스포츠아일랜드');
  const [scDepth, setScDepth] = useState('18m');
  const [scTime, setScTime] = useState('40분');
  const [scTank, setScTank] = useState('200→75bar');
  const [scNote, setScNote] = useState('');

  const [specialties, setSpecialties] = useState(() =>
    readStorageJson(STORAGE_KEYS.specialties, INITIAL_SPECIALTIES)
  );

  const [selectedYear, setSelectedYear] = useState(TODAY_YEAR);
  const [selectedMonth, setSelectedMonth] = useState(TODAY_MONTH);
  const [selectedDay, setSelectedDay] = useState(TODAY_DAY);
  const [selectedCourseId, setSelectedCourseId] = useState('fd-lv12');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-1');
  const [selectedVenueId, setSelectedVenueId] = useState('suwon');

  const [oceanPass, setOceanPass] = useState(() => {
    const v = readStorageJson(STORAGE_KEYS.oceanPass, 0);
    return typeof v === 'number' && !Number.isNaN(v) ? Math.max(0, v) : 0;
  });
  const [servicePass, setServicePass] = useState(() => {
    const v = readStorageJson(STORAGE_KEYS.servicePass, 0);
    return typeof v === 'number' && !Number.isNaN(v) ? Math.max(0, v) : 0;
  });
  const [creditHistory, setCreditHistory] = useState(() =>
    readStorageJson(STORAGE_KEYS.creditHistory, INITIAL_CREDIT_HISTORY)
  );

  const [trainings, setTrainings] = useState(() =>
    readStorageJson(STORAGE_KEYS.trainings, INITIAL_TRAININGS)
  );
  const [openTrainingsBox, setOpenTrainingsBox] = useState(false);
  const [openPassLessonTab, setOpenPassLessonTab] = useState(true);
  const [openPassGuideBox, setOpenPassGuideBox] = useState(false);
  const [openSpDiscountBox, setOpenSpDiscountBox] = useState(false);
  const [openPassRulesBox, setOpenPassRulesBox] = useState(false);
  const [openArchivedAdminEventsBox, setOpenArchivedAdminEventsBox] = useState(false);

  const [trainingPage, setTrainingPage] = useState(1);
  const [joinedTrainingIds, setJoinedTrainingIds] = useState([]);
  const [trTitle, setTrTitle] = useState('정기 트레이닝 세션');
  const [trTimeLabel, setTrTimeLabel] = useState('오후 8시');
  const [trVenueId, setTrVenueId] = useState('suwon');
  const [trUnlimited, setTrUnlimited] = useState(false);
  const [trCapacity, setTrCapacity] = useState(8);

  const [openChargeRequestsBox, setOpenChargeRequestsBox] = useState(false);
  const [openCreditHistoryBox, setOpenCreditHistoryBox] = useState(false);
  const [openConsultationsBox, setOpenConsultationsBox] = useState(false);

  const [consultCourse, setConsultCourse] = useState(null);
  const [analogConsultText, setAnalogConsultText] = useState('');
  const [consultSubmitted, setConsultSubmitted] = useState(false);
  const [consultations, setConsultations] = useState(() =>
    readStorageJson(STORAGE_KEYS.consultations, INITIAL_CONSULTATIONS)
  );
  const [openAllAdminInquiriesBox, setOpenAllAdminInquiriesBox] = useState(true);
  const [adminInquiryPage, setAdminInquiryPage] = useState(1);
  const [manualInquiryToggleMap, setManualInquiryToggleMap] = useState({});
  const [openConsultReplyId, setOpenConsultReplyId] = useState(null);
  const [consultReplyInputs, setConsultReplyInputs] = useState({});

  const [closedFullDates, setClosedFullDates] = useState(() =>
    readStorageJson(STORAGE_KEYS.closedFullDates, [])
  );
  const [closedSlotMap, setClosedSlotMap] = useState(() =>
    readStorageJson(STORAGE_KEYS.closedSlotMap, {})
  );

  const [tours, setTours] = useState(() =>
    readStorageJson(STORAGE_KEYS.tours, INITIAL_TOURS)
  );
  const [tourFilter, setTourFilter] = useState('all');
  const [tourTitle, setTourTitle] = useState('');
  const [tourPeriod, setTourPeriod] = useState('2026.12.22 ~ 2026.12.24');
  const [tourDesc, setTourDesc] = useState('');
  const [tourUnlimited, setTourUnlimited] = useState(false);
  const [tourCapacity, setTourCapacity] = useState(8);
  const [tourInitialEnrolled, setTourInitialEnrolled] = useState(0);

  const [activeTourRequest, setActiveTourRequest] = useState(null);
  const [tourReqIsWaitlist, setTourReqIsWaitlist] = useState(false);
  const [tourReqPeopleCount, setTourReqPeopleCount] = useState(1);
  const [tourReqName, setTourReqName] = useState('');
  const [tourReqPhone, setTourReqPhone] = useState('');
  const [tourReqInquiry, setTourReqInquiry] = useState('');

  const [bookings, setBookings] = useState(() =>
    readStorageJson(STORAGE_KEYS.bookings, INITIAL_BOOKINGS)
  );

  const [combo, setCombo] = useState(0);
  const [modal, setModal] = useState(null);
  const [targetBookingId, setTargetBookingId] = useState(null);
  const [pops, setPops] = useState([]);
  const [poppingSlot, setPoppingSlot] = useState(null);
  const [justApprovedId, setJustApprovedId] = useState(null);

  const passSlotRefs = useRef({});
  const isGuest = memberType === 'guest' && roleView === 'student';

  const normalizedAllowedAdmins = ADMIN_GOOGLE_EMAILS.map((e) =>
    e.trim().toLowerCase()
  );
  const currentUserEmail = (authUser?.email || '').trim().toLowerCase();
  const isDesignatedAdminAccount = Boolean(
    currentUserEmail && normalizedAllowedAdmins.includes(currentUserEmail)
  );

  const handleRoleSwitchClick = (e) => {
    popBbyong('bbyong', e, 'role-btn');

    if (roleView === 'admin') {
      setRoleView('student');
      setOpenPassLessonTab(true);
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
    setOpenPassLessonTab(false);
  };

  useEffect(() => {
    if (roleView === 'admin' && !isDesignatedAdminAccount) {
      setRoleView('student');
    }
  }, [roleView, isDesignatedAdminAccount]);

  const hasCompletedLesson = bookings.some(
    (b) => b.status === 'done' && b.category !== 'training' && b.category !== 'tour'
  );
  const isOpExhaustedAndLessonEnded =
    !isGuest && hasCompletedLesson && oceanPass === 0;

  const activateFreshPostLessonCycle = () => {
    setPostLessonReminder((prev) => ({
      active: true,
      cycleCount: (prev.cycleCount || 0) + 1,
      elapsedDays: 0,
      lastUpdatedAt: new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit'
      })
    }));
  };

  useEffect(() => {
    if (oceanPass > 0) {
      setPostLessonReminder((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [oceanPass]);

  const applyAuthenticatedMember = (user) => {
    if (!user?.id) return;
    const googleDefaultName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      '다이버';
    const userEmailLower = (user.email || '').trim().toLowerCase();

    let isFirstSignup = false;
    setMembers((prev) => {
      const idx = prev.findIndex(
        (m) =>
          m.id === user.id ||
          (userEmailLower && (m.email || '').trim().toLowerCase() === userEmailLower)
      );
      if (idx >= 0) {
        const target = prev[idx];
        setSelectedMemberId(target.id);
        setOceanPass(target.oceanPass ?? 0);
        setServicePass(target.servicePass ?? 0);
        if (target.nickname) {
          setNickname(target.nickname);
          setNicknameInput(target.nickname);
        }
        return prev;
      }

      isFirstSignup = true;
      const created = {
        id: user.id,
        name: googleDefaultName,
        nickname: '',
        email: user.email || '',
        provider: 'google',
        oceanPass: 0,
        servicePass: 0,
        grantedCourses: [],
        joinedAt: TODAY_DATE_KEY
      };
      setSelectedMemberId(created.id);
      setOceanPass(0);
      setServicePass(0);
      return [created, ...prev];
    });

    setIsLoggedInSession(true);
    setMemberType('member');

    const storedNick = readStorageJson(STORAGE_KEYS.nickname, '');
    if (isFirstSignup || !storedNick) {
      setNicknameInput(storedNick || '');
      setIsSignupNicknamePrompt(true);
      setModal('nickname');
    } else {
      setNickname(storedNick);
      setNicknameInput(storedNick);
    }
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
      if (user) {
        applyAuthenticatedMember(user);
      }
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (user) {
        applyAuthenticatedMember(user);
      } else {
        setIsLoggedInSession(false);
      }
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const handleGoogleAuthClick = async (e) => {
    popBbyong('bbyong', e, 'google-auth-btn');

    if (!isSupabaseConfigured || !supabase) {
      setGuestNotice(
        'Supabase 환경 변수(VITE_SUPABASE_URL, 키)가 설정되지 않아 Google 로그인을 시작할 수 없습니다.'
      );
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) {
      setGuestNotice(`Google 로그인 오류: ${error.message}`);
    }
  };

  const handleLogoutClick = async (e) => {
    popBbyong('bbyong', e, 'logout-btn');
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setAuthUser(null);
    setIsLoggedInSession(false);
    setRoleView('student');
    setMemberType('guest');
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
        m.id === selectedMemberId ||
        (currentUserEmail && (m.email || '').trim().toLowerCase() === currentUserEmail)
          ? { ...m, nickname: cleaned, name: cleaned }
          : m
      )
    );
    setModal(null);
    setIsSignupNicknamePrompt(false);
    popBbyong('approve', e, 'save-nickname-btn');
  };

  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.nickname, nickname);
  }, [nickname]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.members, members);
  }, [members]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.chargeRequests, chargeRequests);
  }, [chargeRequests]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.postLessonReminder, postLessonReminder);
  }, [postLessonReminder]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.bookings, bookings);
  }, [bookings]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.consultations, consultations);
  }, [consultations]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.oceanPass, oceanPass);
  }, [oceanPass]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.servicePass, servicePass);
  }, [servicePass]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.creditHistory, creditHistory);
  }, [creditHistory]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.trainings, trainings);
  }, [trainings]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.tours, tours);
  }, [tours]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.closedFullDates, closedFullDates);
  }, [closedFullDates]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.closedSlotMap, closedSlotMap);
  }, [closedSlotMap]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.stats, stats);
  }, [stats]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.quests, quests);
  }, [quests]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.freedivingLogs, freedivingLogs);
  }, [freedivingLogs]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.scubaLogs, scubaLogs);
  }, [scubaLogs]);
  useEffect(() => {
    writeStorageJson(STORAGE_KEYS.specialties, specialties);
  }, [specialties]);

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

  const getActiveRequesterMember = () => {
    if (authUser) {
      const matched = members.find(
        (m) =>
          m.id === authUser.id ||
          (currentUserEmail && (m.email || '').trim().toLowerCase() === currentUserEmail)
      );
      if (matched) return matched;
      return {
        id: authUser.id,
        name:
          nickname ||
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          authUser.email?.split('@')[0] ||
          'Google 회원',
        email: authUser.email || ''
      };
    }
    return members.find((m) => m.id === selectedMemberId) || members[0];
  };

  const currentParticipantName =
    nickname ||
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split('@')[0] ||
    '회원';

  const openChargeRequestModal = (e) => {
    if (blockRestrictedGuestAction('오션 패스 충전 요청', e)) return;
    setRequestChargeCount('1');
    setModal('chargeRequest');
    popBbyong('request', e, 'open-charge-modal-btn');
  };

  const handleSubmitChargeRequest = (e) => {
    e.preventDefault();
    const qty = Math.max(1, Number(requestChargeCount) || 1);
    const requester = getActiveRequesterMember();
    const newReq = {
      id: `cr-${Date.now()}`,
      memberId: requester?.id || 'member-demo-1',
      memberName: nickname || requester?.name || '회원',
      memberEmail: requester?.email || '',
      count: qty,
      amount: qty * 50000,
      status: 'pending',
      createdAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    };
    setChargeRequests((prev) => [newReq, ...prev]);
    setModal(null);
    setGuestNotice(
      `오션 패스 충전 계좌: 100-167-990275 케이뱅크 최창민 (${qty} OP · ${(qty * 50000).toLocaleString()}원)`
    );
    popBbyong('request', e, 'submit-charge-req-btn');
  };

  const handleDecideChargeRequest = (reqId, decision, e) => {
    const targetReq = chargeRequests.find((r) => r.id === reqId);
    if (!targetReq) return;
    const reqEmailLower = (targetReq.memberEmail || '').trim().toLowerCase();

    setChargeRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: decision } : r))
    );

    if (decision === 'approved') {
      const addQty = Math.max(1, Number(targetReq.count) || 1);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === targetReq.memberId ||
          (reqEmailLower && (m.email || '').trim().toLowerCase() === reqEmailLower)
            ? { ...m, oceanPass: (m.oceanPass || 0) + addQty }
            : m
        )
      );

      const isCurrentMember =
        !authUser ||
        authUser.id === targetReq.memberId ||
        (reqEmailLower && currentUserEmail === reqEmailLower) ||
        selectedMemberId === targetReq.memberId;

      if (isCurrentMember) {
        setOceanPass((prevOp) => prevOp + addQty);
      }

      appendCreditLog(
        `오션 패스 충전 수락 (+${addQty} OP · ${(addQty * 50000).toLocaleString()}원)`,
        `${targetReq.memberName} 충전 요청 승인 완료`
      );
      popBbyong('buy', e, `charge-approve-${reqId}`);
    } else {
      popBbyong('bbyong', e, `charge-decline-${reqId}`);
    }
  };

  const handleGrantCourseCoins = (e) => {
    const addOp = Math.max(0, Number(grantOpInput) || 0);
    const addSp = Math.max(0, Number(grantSpInput) || 0);
    if (addOp === 0 && addSp === 0) return;

    const preset =
      COURSE_COIN_PRESETS.find((p) => p.id === selectedPresetId) || COURSE_COIN_PRESETS[0];

    const targetMember =
      members.find((m) => m.id === selectedMemberId) || members[0];

    if (targetMember) {
      const updatedOp = (targetMember.oceanPass || 0) + addOp;
      const updatedSp = (targetMember.servicePass || 0) + addSp;
      const targetEmailLower = (targetMember.email || '').trim().toLowerCase();

      setMembers((prev) =>
        prev.map((m) =>
          m.id === targetMember.id
            ? {
                ...m,
                oceanPass: updatedOp,
                servicePass: updatedSp,
                grantedCourses: [...(m.grantedCourses || []), `${preset.label} (+${addOp}OP/+${addSp}SP)`]
              }
            : m
        )
      );

      if (
        !authUser ||
        authUser.id === targetMember.id ||
        (targetEmailLower && currentUserEmail === targetEmailLower)
      ) {
        setOceanPass(updatedOp);
        setServicePass(updatedSp);
      }

      appendCreditLog(
        `코스 코인 지급 (${targetMember.nickname || targetMember.name}) · +${addOp} OP / +${addSp} SP`,
        `${preset.label} 확인 지급 → 회원 잔여 ${updatedOp} OP / ${updatedSp} SP`
      );
    }

    popBbyong('approve', e, 'grant-course-coins-btn');
  };

  const handleDeductMemberCoins = (e) => {
    const subOp = Math.max(0, Number(deductOpInput) || 0);
    const subSp = Math.max(0, Number(deductSpInput) || 0);
    if (subOp === 0 && subSp === 0) return;

    const targetMember =
      members.find((m) => m.id === selectedMemberId) || members[0];

    if (targetMember) {
      const updatedOp = Math.max(0, (targetMember.oceanPass || 0) - subOp);
      const updatedSp = Math.max(0, (targetMember.servicePass || 0) - subSp);
      const targetEmailLower = (targetMember.email || '').trim().toLowerCase();

      setMembers((prev) =>
        prev.map((m) =>
          m.id === targetMember.id
            ? {
                ...m,
                oceanPass: updatedOp,
                servicePass: updatedSp
              }
            : m
        )
      );

      if (
        !authUser ||
        authUser.id === targetMember.id ||
        (targetEmailLower && currentUserEmail === targetEmailLower)
      ) {
        setOceanPass(updatedOp);
        setServicePass(updatedSp);
      }

      appendCreditLog(
        `관리자 패스 차감 (${targetMember.nickname || targetMember.name}) · -${subOp} OP / -${subSp} SP`,
        `차감 후 회원 잔여 ${updatedOp} OP / ${updatedSp} SP`
      );

      if (updatedOp === 0 && bookings.some((b) => b.status === 'done' && b.category !== 'training')) {
        activateFreshPostLessonCycle();
      }
    }

    popBbyong('change', e, 'deduct-member-coins-btn');
  };

  const clampDayToMonth = (yr, mo, day) => {
    const maxD = new Date(yr, mo, 0).getDate();
    return Math.min(day, maxD);
  };

  const cycleCalendarYear = (direction, e) => {
    const idx = CYCLE_YEARS.indexOf(selectedYear);
    const baseIdx = idx >= 0 ? idx : 1;
    const nextYr = CYCLE_YEARS[(baseIdx + direction + CYCLE_YEARS.length) % CYCLE_YEARS.length];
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
  const firstWeekdayIndex = new Date(selectedYear, selectedMonth - 1, 1).getDay();
  const leadingBlanks = Array.from({ length: firstWeekdayIndex }, () => null);

  const selectedDateKey = buildDateKey(selectedYear, selectedMonth, selectedDay);
  const isSelectedDatePast = isPastDateKey(selectedDateKey);
  const isFullClosed = closedFullDates.includes(selectedDateKey);
  const closedSlotsForDay = closedSlotMap[selectedDateKey] || [];

  const allCourses = [...FREEDIVING_COURSES, ...SCUBA_COURSES, ...HYBRID_COURSES];
  const selectedCourseObj =
    allCourses.find((c) => c.id === selectedCourseId) || FREEDIVING_COURSES[3];

  const activeToursForCal = tours.filter((t) => t.status !== 'cancelled');
  const tourDateMap = activeToursForCal.reduce((acc, tr) => {
    const keys = getDecemberDatesInPeriod(tr.period);
    keys.forEach((k) => {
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

  const lessonBookings = bookings.filter(
    (b) =>
      b.category !== 'training' &&
      b.category !== 'tour' &&
      b.status !== 'done' &&
      b.status !== 'declined'
  );

  const specialParticipations = bookings.filter(
    (b) =>
      (b.category === 'training' || b.category === 'tour') &&
      b.status !== 'done' &&
      b.status !== 'declined'
  );

  const activeBookings = bookings.filter(
    (b) => b.status !== 'done' && b.status !== 'declined'
  );

  const approvedBookingDateMap = lessonBookings
    .filter((b) => b.status === 'approved')
    .reduce((acc, b) => {
      if (!acc[b.date]) acc[b.date] = [];
      acc[b.date].push(b);
      return acc;
    }, {});

  const dayTours = tourDateMap[selectedDateKey] || [];
  const dayTrainings = trainingDateMap[selectedDateKey] || [];
  const dayApprovedBookings = approvedBookingDateMap[selectedDateKey] || [];

  const isSlotBlockedBySchedule = (dateKey, _slotId) => {
    return Boolean(tourDateMap[dateKey]?.length);
  };

  const isCurrentSlotClosed =
    isFullClosed ||
    closedSlotsForDay.includes(selectedSlotId) ||
    isSlotBlockedBySchedule(selectedDateKey, selectedSlotId);

  const spentOpSlots = Math.max(0, Math.min(3, 3 - oceanPass));
  const consecutiveDiscountPct = Math.min(10, servicePass * 5);

  useEffect(() => {
    if (pops.length === 0) return;
    const timer = setTimeout(() => {
      setPops((prev) => prev.slice(1));
    }, 900);
    return () => clearTimeout(timer);
  }, [pops]);

  useEffect(() => {
    if (!guestNotice) return;
    const t = setTimeout(() => setGuestNotice(''), 3200);
    return () => clearTimeout(t);
  }, [guestNotice]);

  useEffect(() => {
    if (isCurrentSlotClosed && !isFullClosed) {
      const openSlot = TIME_SLOTS.find(
        (s) =>
          !closedSlotsForDay.includes(s.id) &&
          !isSlotBlockedBySchedule(selectedDateKey, s.id)
      );
      if (openSlot) setSelectedSlotId(openSlot.id);
    }
  }, [selectedDateKey, isFullClosed, closedSlotsForDay, isCurrentSlotClosed]);

  const blockRestrictedGuestAction = (featureName, e) => {
    if (!isGuest) return false;
    setGuestNotice(`게스트는 ${featureName} 이용이 불가합니다. 회원으로 전환해 주세요.`);
    popBbyong('bbyong', e, 'guest-lock');
    return true;
  };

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
    if (blockRestrictedGuestAction('로그북 기록 변경', e)) return;
    const numeric = Number(newStatValue);
    if (Number.isNaN(numeric) || numeric <= 0) return;

    const prevVal = stats[targetStat] || 0;
    const updatedVal = Math.max(prevVal, numeric);
    const diff = updatedVal - prevVal;
    const nextStats = { ...stats, [targetStat]: updatedVal };

    setStats(nextStats);
    syncQuestsWithStats(nextStats);

    const labelMap = {
      sta: `STA ${updatedVal}초`,
      dyn: `DYN ${updatedVal}m`,
      fim: `FIM ${updatedVal}m`,
      cwt: `CWT ${updatedVal}m`,
      rescue: `레스큐수심 ${updatedVal}m`
    };

    const newLogEntry = {
      id: `fdl-${Date.now()}`,
      date: buildDateKey(TODAY_YEAR, TODAY_MONTH, selectedDay),
      site: getVenueObj(selectedVenueId).shortName,
      record: labelMap[targetStat],
      note: sessionNote.trim() || `${labelMap[targetStat]} 기록 갱신`
    };
    setFreedivingLogs((prev) => [newLogEntry, ...prev]);

    setSessionNote('');
    setStarPulseKey((k) => k + 1);

    setLastGainBanner(
      diff > 0
        ? `기록 반영됨! ${labelMap[targetStat]} (+${diff})`
        : `기록 저장됨! 현재 최고 기록 ${labelMap[targetStat]}`
    );
    popBbyong('quest', e, `stat-${targetStat}`);
  };

  const handleAddScubaLog = (e) => {
    e.preventDefault();
    if (blockRestrictedGuestAction('스쿠버 로그 작성', e)) return;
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
    if (blockRestrictedGuestAction('퀘스트 달성 체크', e)) return;
    popBbyong('quest', e, questId);
    setQuests((prev) =>
      prev.map((q) => (q.id === questId ? { ...q, done: !q.done } : q))
    );
  };

  const toggleSpecialty = (spId, e) => {
    if (blockRestrictedGuestAction('스페셜티 달성 변경', e)) return;
    popBbyong('specialty', e, spId);
    setSpecialties((prev) =>
      prev.map((sp) => (sp.id === spId ? { ...sp, cleared: !sp.cleared } : sp))
    );
  };

  const openConsultForCourse = (courseObj, e) => {
    const targetCourse = courseObj || selectedCourseObj;
    popBbyong('request', e, `consult-${targetCourse.id}`);
    setSelectedCourseId(targetCourse.id);
    setConsultCourse(targetCourse);
    setConsultSubmitted(false);
    setAnalogConsultText(
      `성명:\n연락처:\n등록 상담 코스: ${targetCourse.name} (${targetCourse.base2Price})`
    );
    setModal('consult');
  };

  const handleSubmitConsult = (e) => {
    e.preventDefault();
    if (!consultCourse || !analogConsultText.trim()) return;
    const newConsult = {
      id: `cns-${Date.now()}`,
      date: selectedDateKey,
      category: 'course',
      courseName: `${consultCourse.name} · ${consultCourse.base2Price}`,
      analogText: analogConsultText.trim(),
      isGuest,
      userEmail: authUser?.email || null,
      status: 'pending',
      adminReply: ''
    };
    setConsultations((prev) => [newConsult, ...prev]);
    setAdminInquiryPage(1);
    setConsultSubmitted(true);
    popBbyong('request', e, 'consult-submit');
  };

  const isInquiryExpanded = (cns) => {
    if (Object.prototype.hasOwnProperty.call(manualInquiryToggleMap, cns.id)) {
      return Boolean(manualInquiryToggleMap[cns.id]);
    }
    return !Boolean(cns.adminReply && cns.adminReply.trim());
  };

  const toggleInquiryCardOpen = (cns) => {
    const currentlyOpen = isInquiryExpanded(cns);
    setManualInquiryToggleMap((prev) => ({
      ...prev,
      [cns.id]: !currentlyOpen
    }));
  };

  const handleSaveConsultReply = (consultId, e) => {
    const draft = (consultReplyInputs[consultId] || '').trim();
    if (!draft) return;
    setConsultations((prev) =>
      prev.map((c) => (c.id === consultId ? { ...c, adminReply: draft } : c))
    );
    setManualInquiryToggleMap((prev) => ({
      ...prev,
      [consultId]: false
    }));
    setOpenConsultReplyId(null);
    popBbyong('approve', e, `cns-reply-${consultId}`);
  };

  const handleDeleteConsultation = (consultId, e) => {
    popBbyong('change', e, `cns-del-${consultId}`);
    if (openConsultReplyId === consultId) {
      setOpenConsultReplyId(null);
    }
    setConsultations((prev) => prev.filter((c) => c.id !== consultId));
  };

  const handleApplyLessonWithOp = (e) => {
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

    const nextOp = oceanPass - 1;
    const slotObj = getSlotObj(selectedSlotId);
    const targetSlot = Math.min(3, Math.max(1, 3 - nextOp));
    const targetEl = passSlotRefs.current[targetSlot];

    setOceanPass(nextOp);
    setMembers((prev) =>
      prev.map((m) =>
        m.id === selectedMemberId ||
        (currentUserEmail && (m.email || '').trim().toLowerCase() === currentUserEmail)
          ? { ...m, oceanPass: nextOp }
          : m
      )
    );
    setBookings((prev) => [
      {
        id: `bk-${Date.now()}`,
        date: selectedDateKey,
        applicantName: currentParticipantName,
        category: 'freediving',
        customTitle: `[강습 신청] ${slotObj.label} · 1 OP 사용`,
        isSpecial: false,
        slotId: selectedSlotId,
        venueId: selectedVenueId,
        peopleCount: 1,
        opSpent: 1,
        status: 'pending',
        consultRequired: slotObj.consult
      },
      ...prev
    ]);
    appendCreditLog(
      `강습 신청 제출 (-1 OP · 관리자 승인 대기)`,
      `${formatMonthDayWeekday(selectedDateKey)} · ${slotObj.label} → 잔여 ${nextOp} OP / ${servicePass} SP`
    );
    setGuestNotice('강습 신청이 완료되었습니다. 관리자 승인 후 확정됩니다.');

    setPoppingSlot(targetSlot);
    setTimeout(() => setPoppingSlot(null), 420);
    spawnPopAtElement('request', targetEl, e?.clientX, e?.clientY);
  };

  const handleCancelPendingLesson = (bookingId, e) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target || target.status !== 'pending') return;

    const refundOp = target.opSpent || 0;
    if (refundOp > 0) {
      const nextOp = oceanPass + refundOp;
      setOceanPass(nextOp);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === selectedMemberId ||
          (currentUserEmail && (m.email || '').trim().toLowerCase() === currentUserEmail)
            ? { ...m, oceanPass: nextOp }
            : m
        )
      );
      appendCreditLog(
        `승인 대기 강습 취소 (+${refundOp} OP 반환)`,
        `${formatMonthDayWeekday(target.date)} 신청 취소 · 패널티 없음`
      );
    }

    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    popBbyong('change', e, `cancel-pending-${bookingId}`);
  };

  const handleRemoveArchivedBooking = (bookingId, e) => {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    popBbyong('change', e, `rm-arch-${bookingId}`);
  };

  const handleCancelOrChangeWithRule = (modeType, e) => {
    if (blockRestrictedGuestAction('강습 변경/취소', e)) return;
    const isSameDay = modeType === 'sameDay';
    const requiredSp = isSameDay ? 2 : 1;

    let nextSp = servicePass;
    let nextOp = oceanPass;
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

    setServicePass(nextSp);
    setOceanPass(nextOp);
    setMembers((prev) =>
      prev.map((m) =>
        m.id === selectedMemberId ||
        (currentUserEmail && (m.email || '').trim().toLowerCase() === currentUserEmail)
          ? { ...m, oceanPass: nextOp, servicePass: nextSp }
          : m
      )
    );
    setCombo(0);

    if (targetBookingId) {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === targetBookingId
            ? isSameDay
              ? { ...b, status: 'declined' }
              : { ...b, date: '2026-12-25', status: 'pending' }
            : b
        )
      );
    }

    const reasonLabel = isSameDay ? '당일 취소(2 SP 또는 1 OP 차감)' : '일정 변경(1 SP 또는 1 OP 차감)';
    const deductText = [
      usedSp > 0 ? `${usedSp} SP 상실` : '',
      usedOp > 0 ? `SP 소진으로 ${usedOp} OP 차감` : ''
    ]
      .filter(Boolean)
      .join(', ');

    appendCreditLog(
      `${reasonLabel} · ${deductText}`,
      `잔여 크레딧: ${nextOp} OP / ${nextSp} SP`
    );

    if (nextOp === 0 && bookings.some((b) => b.status === 'done' && b.category !== 'training')) {
      activateFreshPostLessonCycle();
    }

    popBbyong('change', e, targetBookingId || 'rule-cancel');
    setModal(null);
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

  const handleCreateTraining = (e) => {
    e.preventDefault();
    const numericCap = Math.max(1, Number(trCapacity) || 1);
    const created = {
      id: `tr-${Date.now()}`,
      date: selectedDateKey,
      timeLabel: trTimeLabel.trim() || '오후 8시',
      venueId: trVenueId,
      title: trTitle.trim() || '정기 트레이닝 세션',
      unlimited: trUnlimited,
      capacity: trUnlimited ? null : numericCap,
      enrolled: 0,
      participants: [],
      isOpen: true
    };
    setTrainings((prev) => [created, ...prev]);
    setTrainingPage(1);
    setOpenTrainingsBox(true);
    popBbyong('approve', e, created.id);
  };

  const toggleTrainingOpen = (id, e) => {
    popBbyong('bbyong', e, `tr-open-${id}`);
    setTrainings((prev) =>
      prev.map((tr) => (tr.id === id ? { ...tr, isOpen: !tr.isOpen } : tr))
    );
  };

  const handleDeleteTraining = (trItem, e) => {
    popBbyong('change', e, `tr-del-${trItem.id}`);
    setTrainings((prev) => prev.filter((tr) => tr.id !== trItem.id));
    setJoinedTrainingIds((prev) => prev.filter((id) => id !== trItem.id));
    setBookings((prev) =>
      prev.filter(
        (b) =>
          !(
            b.category === 'training' &&
            (b.trainingId === trItem.id ||
              (b.date === trItem.date && (b.customTitle || '').includes(trItem.title)))
          )
      )
    );
  };

  const handleJoinTraining = (trItem, e) => {
    if (blockRestrictedGuestAction('정기 트레이닝 참여', e)) return;
    if (roleView === 'student' && isPastDateKey(trItem.date)) {
      setGuestNotice('지난 일정에는 수강생 예약이 불가합니다.');
      return;
    }
    if (!trItem.isOpen) return;
    if (joinedTrainingIds.includes(trItem.id)) return;
    if (!trItem.unlimited && trItem.enrolled >= trItem.capacity) return;

    setJoinedTrainingIds((prev) => [...prev, trItem.id]);
    setTrainings((prev) =>
      prev.map((tr) =>
        tr.id === trItem.id
          ? {
              ...tr,
              enrolled: tr.enrolled + 1,
              participants: [...(tr.participants || []), currentParticipantName]
            }
          : tr
      )
    );
    setBookings((prev) => [
      {
        id: `bk-tr-${trItem.id}-${Date.now()}`,
        trainingId: trItem.id,
        date: trItem.date,
        applicantName: currentParticipantName,
        category: 'training',
        customTitle: `${trItem.title} · ${formatTrainingDateTime12h(trItem.date, trItem.timeLabel)}`,
        isSpecial: true,
        slotId: 'slot-1',
        venueId: trItem.venueId,
        peopleCount: 1,
        opSpent: 0,
        status: 'approved',
        consultRequired: false
      },
      ...prev
    ]);
    popBbyong('attend', e, trItem.id);
  };

  const handleCancelTrainingJoin = (trItem, e) => {
    const matchedBooking = bookings.find(
      (b) =>
        b.category === 'training' &&
        (b.trainingId === trItem.id ||
          (b.date === trItem.date && (b.customTitle || '').includes(trItem.title)))
    );

    if (!joinedTrainingIds.includes(trItem.id) && !matchedBooking) return;

    setJoinedTrainingIds((prev) => prev.filter((id) => id !== trItem.id));
    setTrainings((prev) =>
      prev.map((tr) => {
        if (tr.id !== trItem.id) return tr;
        const nextList = [...(tr.participants || [])];
        const idx = nextList.lastIndexOf(currentParticipantName);
        if (idx >= 0) nextList.splice(idx, 1);
        return {
          ...tr,
          enrolled: Math.max(0, tr.enrolled - 1),
          participants: nextList
        };
      })
    );
    setBookings((prev) =>
      prev.filter(
        (b) =>
          !(
            b.category === 'training' &&
            (b.trainingId === trItem.id ||
              (b.date === trItem.date && (b.customTitle || '').includes(trItem.title)))
          )
      )
    );
    popBbyong('change', e, `tr-cancel-${trItem.id}`);
  };

  const handleCancelSpecialItem = (item, e) => {
    if (item.category === 'training') {
      const targetTr = trainings.find(
        (tr) =>
          tr.id === item.trainingId ||
          (tr.date === item.date && (item.customTitle || '').includes(tr.title))
      );
      if (targetTr) {
        handleCancelTrainingJoin(targetTr, e);
        return;
      }
    }
    setBookings((prev) => prev.filter((b) => b.id !== item.id));
    popBbyong('change', e, `cancel-sp-${item.id}`);
  };

  const handleAddTour = (e) => {
    e.preventDefault();
    if (!tourTitle.trim() || !tourPeriod.trim()) return;
    const numericCap = Math.max(1, Number(tourCapacity) || 1);
    const numericEnrolled = Math.max(0, Number(tourInitialEnrolled) || 0);
    const created = {
      id: `tour-${Date.now()}`,
      title: tourTitle.trim(),
      period: tourPeriod.trim(),
      description: tourDesc.trim() || '상세 일정은 신청 후 안내드립니다.',
      status: 'published',
      unlimited: tourUnlimited,
      capacity: tourUnlimited ? null : numericCap,
      enrolled: numericEnrolled
    };
    setTours((prev) => [created, ...prev]);
    setTourTitle('');
    setTourDesc('');
    setTourInitialEnrolled(0);
    popBbyong('approve', e, created.id);
  };

  const handleTourStatusChange = (tourId, nextStatus, e) => {
    popBbyong('bbyong', e, `tour-st-${tourId}-${nextStatus}`);
    setTours((prev) =>
      prev.map((tr) => (tr.id === tourId ? { ...tr, status: nextStatus } : tr))
    );
  };

  const toggleTourUnlimited = (tourId, e) => {
    popBbyong('bbyong', e, `tour-unlim-${tourId}`);
    setTours((prev) =>
      prev.map((tr) => {
        if (tr.id !== tourId) return tr;
        const nextUnlimited = !tr.unlimited;
        return {
          ...tr,
          unlimited: nextUnlimited,
          capacity: nextUnlimited ? null : Math.max(tr.capacity || 8, tr.enrolled || 1, 1)
        };
      })
    );
  };

  const setTourEnrolledManual = (tourId, nextValRaw) => {
    const nextEnrolled = Math.max(0, Number(nextValRaw) || 0);
    setTours((prev) =>
      prev.map((tr) => (tr.id === tourId ? { ...tr, enrolled: nextEnrolled } : tr))
    );
  };

  const stepTourEnrolledManual = (tourId, delta, e) => {
    popBbyong('bbyong', e, `tour-enr-step-${tourId}-${delta}`);
    setTours((prev) =>
      prev.map((tr) =>
        tr.id === tourId ? { ...tr, enrolled: Math.max(0, (tr.enrolled || 0) + delta) } : tr
      )
    );
  };

  const updateTourCapacity = (tourId, nextCapRaw) => {
    const nextCap = Math.max(1, Number(nextCapRaw) || 1);
    setTours((prev) =>
      prev.map((tr) => (tr.id === tourId ? { ...tr, unlimited: false, capacity: nextCap } : tr))
    );
  };

  const handleDeleteTour = (tourId, e) => {
    const targetTour = tours.find((tr) => tr.id === tourId);
    popBbyong('change', e, `tour-del-${tourId}`);
    setTours((prev) => prev.filter((tr) => tr.id !== tourId));
    if (targetTour) {
      setBookings((prev) =>
        prev.filter(
          (b) =>
            !(
              b.category === 'tour' &&
              (b.customTitle === targetTour.title || b.date === targetTour.period)
            )
        )
      );
    }
  };

  const isTourQuotaFull = (tourItem) => {
    if (!tourItem || tourItem.unlimited) return false;
    const cap = Number(tourItem.capacity);
    if (!Number.isFinite(cap) || cap <= 0) return false;
    const enrolled = Math.max(0, Number(tourItem.enrolled) || 0);
    return enrolled >= cap;
  };

  const openTourRequestModal = (tourItem, e, forceWaitlist = false) => {
    if (blockRestrictedGuestAction('투어 참여 신청', e)) return;
    const endMatch = [...String(tourItem.period || '').matchAll(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/g)];
    const lastDate = endMatch.length > 0 ? endMatch[endMatch.length - 1] : null;
    if (
      roleView === 'student' &&
      lastDate &&
      isPastDateKey(buildDateKey(Number(lastDate[1]), Number(lastDate[2]), Number(lastDate[3])))
    ) {
      setGuestNotice('지난 일정에는 수강생 예약이 불가합니다.');
      return;
    }
    if (tourItem.status !== 'published') return;
    const fullNow = isTourQuotaFull(tourItem);
    const isWaitlistMode = forceWaitlist || fullNow;

    popBbyong('request', e, `open-tour-req-${tourItem.id}`);
    setActiveTourRequest(tourItem);
    setTourReqIsWaitlist(isWaitlistMode);
    setTourReqPeopleCount(1);
    setTourReqName(nickname || (authUser ? currentParticipantName : ''));
    setTourReqPhone('');
    setTourReqInquiry('');
    setModal('tourRequest');
  };

  const handleSubmitTourRequest = (e) => {
    e.preventDefault();
    if (!activeTourRequest) return;

    const reqCount = Math.max(1, Number(tourReqPeopleCount) || 1);
    const cap = Number(activeTourRequest.capacity);
    const enrolled = Math.max(0, Number(activeTourRequest.enrolled) || 0);
    const exceedsCap =
      !activeTourRequest.unlimited &&
      Number.isFinite(cap) &&
      cap > 0 &&
      enrolled + reqCount > cap;
    const isWaitlistSubmission = tourReqIsWaitlist || exceedsCap;

    const applicant = tourReqName.trim() || currentParticipantName;
    const phoneText = tourReqPhone.trim() || '-';
    const inquiryText =
      tourReqInquiry.trim() || (isWaitlistSubmission ? '투어 대기 요청' : '투어 참여 요청');

    const newBooking = {
      id: `bk-${Date.now()}`,
      tourId: activeTourRequest.id,
      date: activeTourRequest.period,
      applicantName: applicant,
      category: 'tour',
      customTitle: isWaitlistSubmission
        ? `[대기] ${activeTourRequest.title}`
        : activeTourRequest.title,
      isWaitlist: isWaitlistSubmission,
      isSpecial: true,
      slotId: 'slot-1',
      venueId: selectedVenueId,
      peopleCount: reqCount,
      opSpent: 0,
      status: 'pending',
      consultRequired: false
    };

    const linkedConsult = {
      id: `cns-${Date.now()}`,
      date: TODAY_DATE_KEY,
      category: 'tour',
      courseName: `[투어${isWaitlistSubmission ? ' 대기' : ''}] ${activeTourRequest.title} (${reqCount}명)`,
      analogText: `성명: ${applicant}\n연락처: ${phoneText}\n투어: ${activeTourRequest.title} (${reqCount}명)${isWaitlistSubmission ? ' · 대기 요청' : ''}\n문의사항: ${inquiryText}`,
      isGuest,
      userEmail: authUser?.email || null,
      status: 'pending',
      adminReply: ''
    };

    setBookings((prev) => [newBooking, ...prev]);
    setConsultations((prev) => [linkedConsult, ...prev]);
    setAdminInquiryPage(1);

    setModal(null);
    setActiveTourRequest(null);
    setTourReqIsWaitlist(false);
    setGuestNotice(
      isWaitlistSubmission
        ? '정원 초과로 투어 대기 요청 및 상담 신청이 접수되었습니다.'
        : '투어 참여 요청 및 상담 신청이 접수되었습니다.'
    );
    popBbyong('request', e, 'submit-tour-req-btn');
  };

  const handleDecision = (bookingId, decision, e) => {
    const targetBooking = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: decision } : b))
    );
    if (decision === 'approved') {
      setJustApprovedId(bookingId);
      setTimeout(() => setJustApprovedId(null), 900);
      popBbyong('approve', e, bookingId);
    } else {
      if (targetBooking && targetBooking.status === 'pending' && (targetBooking.opSpent || 0) > 0) {
        const refundOp = targetBooking.opSpent;
        setOceanPass((prevOp) => prevOp + refundOp);
        setMembers((prev) =>
          prev.map((m) =>
            m.id === selectedMemberId ? { ...m, oceanPass: (m.oceanPass || 0) + refundOp } : m
          )
        );
        appendCreditLog(
          `강습 신청 반려 환불 (+${refundOp} OP)`,
          `${formatMonthDayWeekday(targetBooking.date)} 강습 반려로 ${refundOp} OP 복구`
        );
      }
      popBbyong('bbyong', e, bookingId);
    }
  };

  const handleAttend = (bookingId, e) => {
    if (blockRestrictedGuestAction('출석 처리', e)) return;
    setCombo((c) => c + 1);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'done' } : b))
    );
    appendCreditLog(
      '강습 출석 완료',
      `잔여 크레딧: ${oceanPass} OP / ${servicePass} SP`
    );
    if (oceanPass === 0) {
      activateFreshPostLessonCycle();
    }
    popBbyong('attend', e, bookingId);
  };

  const renderStatusBadge = (status, isTrainingPassFree = false, isWaitlist = false) => {
    if (status === 'pending') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
          {isWaitlist ? '⏳ 대기 요청' : '승인 대기'}
        </span>
      );
    }
    if (status === 'approved') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.5)] shrink-0">
          {isTrainingPassFree ? '✨ 참여 확정' : '✨ 수락 완료'}
        </span>
      );
    }
    if (status === 'done') {
      return (
        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
          출석 완료
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
        반려됨
      </span>
    );
  };

  const renderTourStatusBadge = (st) => {
    if (st === 'published') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 font-black">
          게시
        </span>
      );
    }
    if (st === 'hold') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-black">
          보류
        </span>
      );
    }
    if (st === 'cancelled') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black">
          취소
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700/70 text-slate-300 border border-slate-600 font-black">
        지난 일정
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

  const renderCourseCardItem = (course, accentRing = 'ring-cyan-300') => {
    const isPicked = selectedCourseId === course.id;
    return (
      <div
        key={course.id}
        onClick={() => setSelectedCourseId(course.id)}
        className={`px-4 py-3.5 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer transition ${
          course.featured
            ? 'bg-slate-950/90 border-cyan-300/60'
            : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
        } ${isPicked ? `ring-1 ${accentRing}` : ''}`}
      >
        <div className="text-xs font-black text-white leading-snug text-left">
          {course.name}
        </div>
        <div className="text-right shrink-0 space-y-0.5">
          <div className="text-sm font-black text-cyan-300 leading-tight">
            {course.base2Price}
          </div>
          <div className="text-[10px] text-slate-400 leading-tight">
            {course.soloAddText}
          </div>
        </div>
      </div>
    );
  };

  const renderLessonApplicationsCard = () => (
    <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-slate-200">
          {roleView === 'admin' ? '🛡️ 강습 신청 현황 (관리자 승인)' : '📋 강습 신청 현황'}
        </span>
      </div>

      <div className="space-y-2">
        {lessonBookings.length === 0 ? (
          <div className="text-[11px] text-slate-400 px-2.5 py-2 rounded-xl bg-slate-900/70 border border-slate-800/80">
            진행 중인 강습 신청이 없습니다.
          </div>
        ) : (
          lessonBookings.map((bk) => {
            const venueObj = getVenueObj(bk.venueId);
            const displayTitle = bk.customTitle || CATEGORY_LABELS[bk.category];

            return (
              <div
                key={bk.id}
                className={`p-2.5 rounded-xl border space-y-1.5 transition-all duration-300 ${
                  bbyongId === bk.id ? 'bbyong-pop' : ''
                } ${getBookingCardStyle(bk)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                      <span>{displayTitle}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/30 text-cyan-200">
                        {bk.applicantName || '회원'} · {venueObj.shortName} · {bk.peopleCount || 1}명
                      </span>
                    </div>
                  </div>
                  {renderStatusBadge(bk.status, false, Boolean(bk.isWaitlist))}
                </div>

                {bk.status === 'pending' && !isGuest && roleView === 'student' && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => handleCancelPendingLesson(bk.id, e)}
                      className="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black text-[11px] transition"
                    >
                      신청 취소
                    </button>
                  </div>
                )}

                {roleView === 'admin' && bk.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => handleDecision(bk.id, 'approved', e)}
                      className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                    >
                      수락
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDecision(bk.id, 'declined', e)}
                      className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]"
                    >
                      반려
                    </button>
                  </div>
                )}

                {bk.status === 'approved' && !isGuest && (
                  <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => handleAttend(bk.id, e)}
                      className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[10px]"
                    >
                      ✅ 출석
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        popBbyong('change', e, `chg-btn-${bk.id}`);
                        setTargetBookingId(bk.id);
                        setModal('simple');
                      }}
                      className="py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 font-bold text-[10px] truncate"
                    >
                      📅 일정 변경(1 SP 또는 1 OP 차감)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        popBbyong('change', e, `same-btn-${bk.id}`);
                        setTargetBookingId(bk.id);
                        setModal('sameDay');
                      }}
                      className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[10px] truncate"
                    >
                      ⚡ 당일 취소(2 SP 또는 1 OP 차감)
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderSpecialParticipationCard = () => {
    if (specialParticipations.length === 0) return null;
    return (
      <div className="bg-slate-950/85 border border-cyan-500/30 rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-cyan-200">
            🌊 정기 트레이닝 & 투어 참여 현황
          </span>
          <span className="text-[10px] text-slate-400 font-bold">
            {specialParticipations.length}건
          </span>
        </div>

        <div className="space-y-1.5">
          {specialParticipations.map((spItem) => {
            const isTrainingItem = spItem.category === 'training';
            const dateText = isTrainingItem
              ? formatMonthDayWeekday(spItem.date)
              : formatPeriodWithoutYear(spItem.date);
            return (
              <div
                key={spItem.id}
                className="px-2.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    {spItem.customTitle || CATEGORY_LABELS[spItem.category]}
                  </div>
                  <div className="text-[10px] text-cyan-300 font-bold">
                    {dateText} · {getVenueObj(spItem.venueId).shortName}
                    {spItem.peopleCount ? ` · ${spItem.peopleCount}명` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {renderStatusBadge(spItem.status, isTrainingItem, Boolean(spItem.isWaitlist))}
                  {!isGuest && roleView === 'student' && isTrainingItem && (
                    <button
                      type="button"
                      onClick={(e) => handleCancelSpecialItem(spItem, e)}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 text-[10px] font-black transition"
                    >
                      취소
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const trainingPageSize = 3;
  const totalTrainingPages = Math.max(1, Math.ceil(trainings.length / trainingPageSize));
  const safeTrainingPage = Math.min(trainingPage, totalTrainingPages);
  const pagedTrainings = trainings.slice(
    (safeTrainingPage - 1) * trainingPageSize,
    safeTrainingPage * trainingPageSize
  );

  const renderRegularTrainingsCard = () => (
    <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpenTrainingsBox((v) => !v)}
          className="flex-1 flex items-center justify-between text-left text-xs font-black text-cyan-300"
        >
          <span>🌊 정기 트레이닝 일정 ({trainings.length}건)</span>
          <span className="text-[10px] text-slate-400">
            {openTrainingsBox ? '접기 ▲' : '펼치기 ▼'}
          </span>
        </button>

        {openTrainingsBox && totalTrainingPages > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={safeTrainingPage <= 1}
              onClick={() => setTrainingPage((p) => Math.max(1, p - 1))}
              className="px-1.5 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
            >
              ‹
            </button>
            <span className="text-[10px] font-bold text-slate-300">
              {safeTrainingPage}/{totalTrainingPages}
            </span>
            <button
              type="button"
              disabled={safeTrainingPage >= totalTrainingPages}
              onClick={() => setTrainingPage((p) => Math.min(totalTrainingPages, p + 1))}
              className="px-1.5 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
            >
              ›
            </button>
          </div>
        )}
      </div>

      {openTrainingsBox && (
        <div className="space-y-2 pt-0.5">
          {roleView === 'admin' && (
            <form
              onSubmit={handleCreateTraining}
              className="p-2.5 rounded-xl bg-slate-950/85 border border-amber-400/35 space-y-1.5"
            >
              <div className="text-[10px] font-black text-amber-300">
                ➕ 정기 트레이닝 등록 ({formatMonthDayWeekday(selectedDateKey)})
              </div>
              <input
                type="text"
                value={trTitle}
                onChange={(e) => setTrTitle(e.target.value)}
                placeholder="트레이닝명"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={trTimeLabel}
                  onChange={(e) => setTrTimeLabel(e.target.value)}
                  placeholder="시간 (예: 오후 8시)"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-200"
                />
                <select
                  value={trVenueId}
                  onChange={(e) => setTrVenueId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-200"
                >
                  {VENUES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1 text-[10px] font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trUnlimited}
                    onChange={(e) => setTrUnlimited(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  무제한
                </label>
                {!trUnlimited && (
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400 font-bold">정원</span>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={trCapacity}
                      onChange={(e) => setTrCapacity(e.target.value)}
                      className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-black text-cyan-300 text-center"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  className="py-1 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] transition"
                >
                  등록
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1.5">
            {pagedTrainings.map((tr) => {
              const isPastTr = isPastDateKey(tr.date);
              const isFull = !tr.unlimited && tr.enrolled >= tr.capacity;
              const isJoined =
                joinedTrainingIds.includes(tr.id) ||
                bookings.some(
                  (b) =>
                    b.category === 'training' &&
                    b.status !== 'done' &&
                    b.status !== 'declined' &&
                    (b.trainingId === tr.id ||
                      (b.date === tr.date && (b.customTitle || '').includes(tr.title)))
                );
              const dateTime12h = formatTrainingDateTime12h(tr.date, tr.timeLabel);
              const capacityText = tr.unlimited
                ? `인원 무제한(${tr.enrolled}명)`
                : `정원 ${tr.enrolled}/${tr.capacity}명`;

              return (
                <div
                  key={tr.id}
                  className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 text-left space-y-0.5">
                    <div className="text-[11px] font-extrabold text-white truncate">
                      {dateTime12h} · {tr.title} · {capacityText}
                    </div>
                    <div className="text-[10px] text-cyan-300 font-bold truncate">
                      {getVenueObj(tr.venueId).shortName}
                    </div>
                  </div>

                  {roleView === 'admin' ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => toggleTrainingOpen(tr.id, e)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black border ${
                          tr.isOpen
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {tr.isOpen ? '오픈중' : '마감됨'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteTraining(tr, e)}
                        className="px-2 py-1 rounded-lg text-[10px] font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 transition"
                      >
                        취소
                      </button>
                    </div>
                  ) : isJoined ? (
                    <button
                      type="button"
                      onClick={(e) => handleCancelTrainingJoin(tr, e)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 shrink-0 transition"
                    >
                      참여 취소
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isGuest || isPastTr || !tr.isOpen || isFull}
                      onClick={(e) => handleJoinTraining(tr, e)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 transition ${
                        isGuest || isPastTr || !tr.isOpen || isFull
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      }`}
                    >
                      {isGuest
                        ? '불가'
                        : isPastTr
                        ? '지난일정'
                        : !tr.isOpen
                        ? '마감'
                        : isFull
                        ? '정원초과'
                        : '참여하기'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {roleView === 'student' && (
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[10px] text-rose-300 font-bold space-y-0.5">
              <div>참고: 정기트레이닝 세션에는 강습 신청 불가합니다.</div>
              <div>인원이 없으면 전 날 낮 12에 마감됩니다.</div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderSharedCalendar = (calendarKeyPrefix = 'cal') => (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => cycleCalendarYear(-1, e)}
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-cyan-300"
          >
            ←
          </button>
          <span className="text-xs font-black text-white">
            📆 {selectedYear}년
          </span>
          <button
            type="button"
            onClick={(e) => cycleCalendarYear(1, e)}
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-cyan-300"
          >
            →
          </button>

          <button
            type="button"
            onClick={(e) => cycleCalendarMonth(-1, e)}
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-cyan-300 ml-1"
          >
            ‹
          </button>
          <span className="text-xs font-black text-cyan-200">
            {selectedMonth}월
          </span>
          <button
            type="button"
            onClick={(e) => cycleCalendarMonth(1, e)}
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-cyan-300"
          >
            ›
          </button>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-400 flex-wrap justify-end">
          <span><i className="w-1.5 h-1.5 rounded-full bg-violet-400 inline-block mr-1" />오늘</span>
          <span><i className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block mr-1" />트레이닝</span>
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
        {leadingBlanks.map((_, idx) => (
          <div key={`blank-${idx}`} className="h-8" />
        ))}
        {calDays.map((day) => {
          const dk = buildDateKey(selectedYear, selectedMonth, day);
          const isTodayCell = dk === TODAY_DATE_KEY;
          const isPastCell = isPastDateKey(dk);
          const fullClosed = closedFullDates.includes(dk);
          const partialClosed = !fullClosed && (closedSlotMap[dk] || []).length > 0;
          const hasApprovedBooking = Boolean(approvedBookingDateMap[dk]?.length);
          const hasAnyBooking = activeBookings.some((b) => b.date === dk);
          const hasTrainingDay = Boolean(trainingDateMap[dk]?.length);
          const hasTourDay = Boolean(tourDateMap[dk]?.length);
          const isSelected = selectedDay === day;

          return (
            <button
              key={day}
              type="button"
              onClick={(e) => {
                setSelectedDay(day);
                popBbyong('bbyong', e, `${calendarKeyPrefix}-day-${selectedYear}-${selectedMonth}-${day}`);
              }}
              className={`h-8 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition ${
                bbyongId === `${calendarKeyPrefix}-day-${selectedYear}-${selectedMonth}-${day}`
                  ? 'bbyong-pop'
                  : ''
              } ${
                isSelected
                  ? 'bg-cyan-400 text-slate-950 font-black shadow-sm'
                  : isTodayCell
                  ? 'bg-violet-500/30 text-violet-100 border-2 border-violet-300/80 font-black'
                  : fullClosed
                  ? 'bg-rose-950/55 text-rose-300 border border-rose-500/30'
                  : hasTrainingDay
                  ? 'bg-cyan-950/60 text-cyan-200 border border-cyan-400/45'
                  : hasTourDay
                  ? 'bg-indigo-950/55 text-indigo-200 border border-indigo-400/35'
                  : hasApprovedBooking
                  ? 'bg-emerald-950/50 text-emerald-200 border border-emerald-400/35'
                  : partialClosed
                  ? 'bg-amber-950/40 text-amber-200 border border-amber-500/25'
                  : isPastCell
                  ? 'bg-slate-900/60 text-slate-500 border border-slate-800/70'
                  : 'bg-slate-800/45 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <span className="leading-none">{day}</span>
              <div className="flex items-center gap-0.5 mt-0.5">
                {isTodayCell && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-slate-950' : 'bg-violet-300'}`} />
                )}
                {hasTrainingDay && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-slate-950' : 'bg-cyan-400'}`} />
                )}
                {hasTourDay && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-indigo-950' : 'bg-indigo-300'}`} />
                )}
                {(hasApprovedBooking || hasAnyBooking) && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-emerald-950' : 'bg-emerald-400'}`} />
                )}
                {(fullClosed || partialClosed) && (
                  <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-rose-950' : 'bg-rose-400'}`} />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5 pt-1.5 border-t border-slate-800">
        <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-200 truncate">
            {formatMonthDayWeekday(selectedDateKey)}
            {selectedDateKey === TODAY_DATE_KEY ? ' · 오늘(당일)' : isSelectedDatePast ? ' · 지난 일정' : ''}
          </span>
          <span
            className={`text-[10px] font-black shrink-0 ${
              isFullClosed || closedSlotsForDay.length > 0
                ? 'text-rose-300'
                : roleView === 'student' && isSelectedDatePast
                ? 'text-slate-400'
                : 'text-emerald-300'
            }`}
          >
            {isFullClosed
              ? '하루 전체 마감'
              : closedSlotsForDay.length > 0
              ? `마감 ${closedSlotsForDay.length}부`
              : roleView === 'student' && isSelectedDatePast
              ? '예약불가(지난일정)'
              : '예약 가능'}
          </span>
        </div>

        {dayTours.map((tr) => (
          <div
            key={tr.id}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 flex items-center justify-between gap-2"
          >
            <div className="text-[11px] font-bold text-indigo-200 truncate">
              🚤 투어: {tr.title} ({formatPeriodWithoutYear(tr.period)})
            </div>
            <span className="text-[10px] text-rose-300 font-black shrink-0">예약불가</span>
          </div>
        ))}
        {dayTrainings.map((t) => (
          <div
            key={t.id}
            className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-between gap-2"
          >
            <div className="text-[11px] font-bold text-cyan-200 truncate">
              🌊 정기 트레이닝 · {t.title} ({formatTrainingDateTime12h(t.date, t.timeLabel)})
            </div>
            <span className="text-[10px] text-cyan-300 font-black shrink-0">트레이닝</span>
          </div>
        ))}
        {dayApprovedBookings.map((b) => (
          <div
            key={b.id}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-2"
          >
            <div className="text-[11px] font-bold text-emerald-200 truncate">
              ✅ 예약 완료: {b.customTitle || CATEGORY_LABELS[b.category]}
            </div>
            <span className="text-[10px] text-emerald-300 font-black shrink-0">연동됨</span>
          </div>
        ))}
      </div>
    </div>
  );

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

  const inquiryPageSize = 4;
  const totalInquiryPages = Math.max(1, Math.ceil(consultations.length / inquiryPageSize));
  const safeInquiryPage = Math.min(adminInquiryPage, totalInquiryPages);
  const pagedConsultations = consultations.slice(
    (safeInquiryPage - 1) * inquiryPageSize,
    safeInquiryPage * inquiryPageSize
  );

  const filteredTours = tours.filter((tr) => {
    if (roleView === 'student' && (tr.status === 'cancelled' || tr.status === 'hold')) {
      return false;
    }
    return tourFilter === 'all' ? true : tr.status === tourFilter;
  });

  const isArchivedOrPastBooking = (b) =>
    b.status === 'done' || b.status === 'declined' || isPastDateKey(b.date);

  const currentLessonApplicantsList = bookings.filter(
    (b) => b.category !== 'training' && !isArchivedOrPastBooking(b)
  );

  const archivedBookingsList = bookings.filter((b) => isArchivedOrPastBooking(b));
  const pastTrainingsList = trainings.filter(
    (tr) => !tr.isOpen || isPastDateKey(tr.date)
  );
  const activeTrainingsForAdmin = trainings.filter(
    (tr) => tr.isOpen && !isPastDateKey(tr.date)
  );
  const totalArchivedAdminCount = archivedBookingsList.length + pastTrainingsList.length;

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
            <h1 className="text-base font-black tracking-wider text-cyan-400">🌊 THE OCEAN 51</h1>
            <p className="text-[10px] text-slate-400">
              {roleView === 'admin'
                ? '관리자 승인·마감·트레이닝·투어 관리'
                : isGuest
                ? '게스트 모드 · 코스 등록 가능'
                : isLoggedInSession
                ? `${nickname ? `${nickname} · ` : ''}${authUser?.email || '회원'}`
                : '디오션51'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRoleSwitchClick}
            className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
              bbyongId === 'role-btn' ? 'bbyong-pop' : ''
            } ${
              roleView === 'admin'
                ? 'bg-amber-300 text-slate-950 border-amber-200'
                : 'bg-slate-800 text-cyan-300 border-slate-700'
            }`}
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
              {isOpExhaustedAndLessonEnded && (
                <button
                  type="button"
                  onClick={(e) => {
                    popBbyong('quest', e, 'reminder-box');
                    setModal('reminder');
                  }}
                  className={`w-full text-center bg-gradient-to-br from-amber-400/20 via-cyan-950/90 to-indigo-950/90 border border-amber-300/75 rounded-2xl p-4 space-y-1.5 shadow-[0_0_24px_rgba(251,191,36,0.2)] transition hover:border-amber-200 ${
                    bbyongId === 'reminder-box' ? 'bbyong-pop' : ''
                  }`}
                >
                  <div className="text-base">🫧🌊✨</div>
                  <div className="text-sm font-black text-white">
                    아직 만나지 못한 깊이가 있습니다.
                  </div>
                  <div className="text-xs font-extrabold text-amber-200">
                    💙 마지막 기록 갱신으로부터 {postLessonReminder.elapsedDays}일
                  </div>
                  <div className="text-xs font-bold text-cyan-200 pt-0.5">
                    당신의 성장 이야기는 아직 끝나지 않았습니다. 🤿✨
                  </div>
                </button>
              )}

              {!isLoggedInSession ? (
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 space-y-2">
                  {authLoading ? (
                    <div className="text-[11px] text-slate-400 text-center py-1">
                      인증 상태 확인 중...
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGoogleAuthClick}
                      className={`w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition ${
                        bbyongId === 'google-auth-btn' ? 'bbyong-pop' : ''
                      }`}
                    >
                      <span>G</span>
                      <span>Google로 로그인 & 회원 가입</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      setMemberType('guest');
                      setRoleView('student');
                      popBbyong('bbyong', e, 'login-guest');
                    }}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-black transition ${
                      memberType === 'guest'
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'bg-slate-950/70 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    👀 게스트 (코스등록 가능)
                  </button>
                </div>
              ) : (
                <div className="bg-slate-900/95 border border-emerald-500/35 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-emerald-300 truncate">
                      ✨ {nickname ? `${nickname}님` : '회원'} 로그인됨 · {oceanPass} OP / {servicePass} SP
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">
                      {authUser?.email || 'Google 계정'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={openNicknameModal}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/30 text-cyan-200 border border-cyan-400/40 text-[10px] font-black transition"
                    >
                      닉네임 변경
                    </button>
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 border border-slate-700 text-[10px] font-black transition"
                    >
                      로그아웃
                    </button>
                  </div>
                </div>
              )}

              {roleView === 'student' && isLoggedInSession && activeBookings.length > 0 && (
                <div className="bg-slate-900/95 border border-cyan-400/40 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-cyan-300">
                      📆 내 예약 일정 ({activeBookings.length}건)
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('pass')}
                      className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200"
                    >
                      캘린더 →
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {activeBookings.map((sb) => (
                      <div
                        key={sb.id}
                        className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {sb.customTitle || CATEGORY_LABELS[sb.category]}
                          </div>
                          <div className="text-[10px] text-cyan-200 font-bold">
                            {sb.category === 'tour'
                              ? formatPeriodWithoutYear(sb.date)
                              : formatMonthDayWeekday(sb.date)}{' '}
                            · {getVenueObj(sb.venueId).shortName}
                          </div>
                        </div>
                        {renderStatusBadge(sb.status, sb.category === 'training' || Boolean(sb.isSpecial), Boolean(sb.isWaitlist))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {roleView === 'admin' && (
                <>
                  <div className="bg-slate-900/95 border border-amber-400/45 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-amber-300">
                        🛡️ 강습 신청자 & 정기 트레이닝 참여자 현황
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-extrabold text-cyan-200">
                        강습 신청자 ({currentLessonApplicantsList.length}건)
                      </div>
                      {currentLessonApplicantsList.length === 0 ? (
                        <div className="text-[11px] text-slate-400 px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          진행 중인 강습 신청이 없습니다.
                        </div>
                      ) : (
                        currentLessonApplicantsList.map((item) => (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-black text-white">
                                  {item.applicantName || '회원'}
                                </span>
                                <span className="text-cyan-300 font-bold ml-1.5">
                                  {item.customTitle || CATEGORY_LABELS[item.category]}
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  {item.category === 'tour'
                                    ? formatPeriodWithoutYear(item.date)
                                    : formatMonthDayWeekday(item.date)}{' '}
                                  · {getVenueObj(item.venueId).shortName} · {item.peopleCount || 1}명
                                </div>
                              </div>
                              {renderStatusBadge(item.status, false, Boolean(item.isWaitlist))}
                            </div>
                            {item.status === 'pending' && (
                              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => handleDecision(item.id, 'approved', e)}
                                  className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                                >
                                  수락
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDecision(item.id, 'declined', e)}
                                  className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]"
                                >
                                  반려
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-slate-800">
                      <div className="text-[11px] font-extrabold text-cyan-200">
                        정기 트레이닝 참여 명단
                      </div>
                      {activeTrainingsForAdmin.length === 0 ? (
                        <div className="text-[11px] text-slate-400 px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800">
                          진행·예정된 정기 트레이닝이 없습니다.
                        </div>
                      ) : (
                        activeTrainingsForAdmin.map((tr) => (
                          <div
                            key={tr.id}
                            className="px-2.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-white truncate">{tr.title}</span>
                              <span className="text-[10px] font-bold text-cyan-300 shrink-0">
                                {formatTrainingDateTime12h(tr.date, tr.timeLabel)}
                              </span>
                            </div>
                            <div className="text-[10px] text-amber-200 font-bold">
                              참여자 ({tr.enrolled}명):{' '}
                              {tr.participants && tr.participants.length > 0
                                ? tr.participants.join(', ')
                                : '아직 참여자 없음'}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-800 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setOpenArchivedAdminEventsBox((v) => !v)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-slate-800 text-left text-[11px] font-extrabold text-slate-300 transition"
                      >
                        <span>🗂️ 지난·취소 일정 관리 ({totalArchivedAdminCount}건)</span>
                        <span className="text-[10px] text-slate-400">
                          {openArchivedAdminEventsBox ? '접기 ▲' : '펼치기 ▼'}
                        </span>
                      </button>

                      {openArchivedAdminEventsBox && (
                        <div className="space-y-1.5 pt-0.5">
                          {totalArchivedAdminCount === 0 ? (
                            <div className="text-[10px] text-slate-400 px-2.5 py-1.5 rounded-xl bg-slate-950/60 border border-slate-800/80">
                              지난 일정이나 취소된 일정이 없습니다.
                            </div>
                          ) : (
                            <>
                              {archivedBookingsList.map((ab) => (
                                <div
                                  key={ab.id}
                                  className="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 flex items-center justify-between gap-2 text-[10px]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-200 truncate">
                                      {ab.applicantName || '회원'} · {ab.customTitle || CATEGORY_LABELS[ab.category]}
                                    </div>
                                    <div className="text-slate-400">
                                      {formatMonthDayWeekday(ab.date)} · {getVenueObj(ab.venueId).shortName} ·{' '}
                                      {ab.status === 'declined'
                                        ? '취소/반려'
                                        : ab.status === 'done'
                                        ? '출석완료'
                                        : '지난일정'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => handleRemoveArchivedBooking(ab.id, e)}
                                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black shrink-0"
                                  >
                                    삭제
                                  </button>
                                </div>
                              ))}

                              {pastTrainingsList.map((pt) => (
                                <div
                                  key={pt.id}
                                  className="px-2.5 py-2 rounded-xl bg-slate-950/85 border border-slate-800 flex items-center justify-between gap-2 text-[10px]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-200 truncate">
                                      [트레이닝] {pt.title}
                                    </div>
                                    <div className="text-slate-400">
                                      {formatTrainingDateTime12h(pt.date, pt.timeLabel)} ·{' '}
                                      {!pt.isOpen ? '마감/취소' : '지난일정'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteTraining(pt, e)}
                                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black shrink-0"
                                  >
                                    삭제
                                  </button>
                                </div>
                              ))}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-900/95 border border-cyan-400/40 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenAllAdminInquiriesBox((v) => !v)}
                        className="flex-1 flex items-center justify-between text-left text-xs font-black text-cyan-300"
                      >
                        <span>💬 전체 문의 내역 ({consultations.length}건)</span>
                        <span className="text-[10px] text-slate-400">
                          {openAllAdminInquiriesBox ? '접기 ▲' : '펼치기 ▼'}
                        </span>
                      </button>

                      {openAllAdminInquiriesBox && totalInquiryPages > 1 && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={safeInquiryPage <= 1}
                            onClick={() => setAdminInquiryPage((p) => Math.max(1, p - 1))}
                            className="px-1.5 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
                          >
                            ‹ 이전
                          </button>
                          <span className="text-[10px] font-bold text-slate-300">
                            {safeInquiryPage}/{totalInquiryPages}
                          </span>
                          <button
                            type="button"
                            disabled={safeInquiryPage >= totalInquiryPages}
                            onClick={() => setAdminInquiryPage((p) => Math.min(totalInquiryPages, p + 1))}
                            className="px-1.5 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
                          >
                            다음 ›
                          </button>
                        </div>
                      )}
                    </div>

                    {openAllAdminInquiriesBox && (
                      <div className="space-y-1.5 pt-0.5">
                        {pagedConsultations.length === 0 ? (
                          <div className="text-[11px] text-slate-400 px-2.5 py-2 rounded-xl bg-slate-950/70 border border-slate-800">
                            접수된 문의가 없습니다.
                          </div>
                        ) : (
                          pagedConsultations.map((cns) => {
                            const hasReply = Boolean(cns.adminReply && cns.adminReply.trim());
                            const isCardOpen = isInquiryExpanded(cns);
                            return (
                              <div
                                key={cns.id}
                                className="p-2.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1.5 text-[11px]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-white truncate">
                                      {cns.category === 'tour' ? '🚤 ' : ''}
                                      {cns.courseName}
                                    </span>
                                    <span
                                      className={`text-[9px] px-1.5 py-0.5 rounded font-black ${
                                        hasReply
                                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                          : 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                                      }`}
                                    >
                                      {hasReply ? '답장완료' : '미답변'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-[10px] text-slate-400">
                                      {formatMonthDayWeekday(cns.date)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleInquiryCardOpen(cns)}
                                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-cyan-200"
                                    >
                                      {isCardOpen ? '접기 ▲' : '펼치기 ▼'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => handleDeleteConsultation(cns.id, e)}
                                      className="px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-[10px] font-black text-rose-200 border border-rose-500/40"
                                    >
                                      삭제
                                    </button>
                                  </div>
                                </div>

                                {isCardOpen && (
                                  <div className="space-y-1.5 pt-0.5">
                                    <pre className="whitespace-pre-wrap font-sans text-slate-200 bg-slate-900/90 p-2 rounded-lg border border-slate-800/80 text-[11px]">
                                      {cns.analogText}
                                    </pre>

                                    {hasReply && (
                                      <div className="px-2.5 py-1.5 rounded-lg bg-emerald-950/35 border border-emerald-400/30 text-[10px] text-cyan-200 font-bold">
                                        ↳ 답변: {cns.adminReply}
                                      </div>
                                    )}

                                    <div className="pt-0.5 flex justify-end">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenConsultReplyId((prev) => (prev === cns.id ? null : cns.id));
                                          setConsultReplyInputs((prev) => ({
                                            ...prev,
                                            [cns.id]: prev[cns.id] ?? cns.adminReply ?? ''
                                          }));
                                        }}
                                        className="px-2 py-0.5 rounded bg-amber-300/20 text-amber-200 border border-amber-300/35 text-[10px] font-black"
                                      >
                                        답장 메모
                                      </button>
                                    </div>

                                    {openConsultReplyId === cns.id && (
                                      <div className="pt-1 space-y-1">
                                        <input
                                          type="text"
                                          value={consultReplyInputs[cns.id] ?? ''}
                                          onChange={(e) =>
                                            setConsultReplyInputs((prev) => ({ ...prev, [cns.id]: e.target.value }))
                                          }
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
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="bg-gradient-to-br from-cyan-950/90 via-slate-900 to-indigo-950/80 border border-cyan-400/35 rounded-2xl p-4 space-y-3 shadow-[0_0_24px_rgba(34,211,238,0.14)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-300/40 font-black tracking-wider">
                    THE OCEAN 51
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">수원 기반 다이빙 교육센터</span>
                </div>

                <div>
                  <h2 className="text-xl font-black text-white tracking-tight leading-snug">
                    성장의 속도를 바꿔드립니다.
                  </h2>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    디오션51은 수원을 기반으로 프리다이빙과 스쿠버다이빙 전문 교육, 정기 트레이닝, 국내외 다이빙 투어를 운영하는 다이빙 교육센터입니다.
                  </p>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    체계적인 1:1 프라이빗 교육과 무제한 무료 정기 트레이닝을 통해 다이버의 지속적인 성장을 함께합니다.
                  </p>
                  <p className="text-xs text-cyan-200 font-semibold mt-2.5 leading-relaxed">
                    처음 물에 들어가는 순간부터 새로운 바다를 탐험하는 순간까지.
                    <br />
                    더 안전하게, 더 깊이, 더 즐겁게.
                  </p>
                  <p className="text-xs text-amber-300 font-black mt-2">
                    바다와 가장 오래 함께하는 방법, 디오션51.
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

              <div className="grid grid-cols-2 gap-2.5">
                {OCEAN51_SERVICES.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={(e) => {
                      if (svc.externalUrl) {
                        window.open(svc.externalUrl, '_blank', 'noopener,noreferrer');
                        popBbyong('bbyong', e, `svc-${svc.id}`);
                        return;
                      }
                      if (svc.targetTab === 'training' || svc.targetTab === 'tours') {
                        if (
                          blockRestrictedGuestAction(
                            svc.targetTab === 'tours' ? '투어' : '정기 트레이닝',
                            e
                          )
                        ) {
                          return;
                        }
                      }
                      setTab(svc.targetTab);
                      popBbyong('bbyong', e, `svc-${svc.id}`);
                    }}
                    className={`p-3.5 rounded-2xl bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-cyan-400/50 text-left flex flex-col justify-between gap-2 transition ${
                      bbyongId === `svc-${svc.id}` ? 'bbyong-pop' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl leading-none" aria-hidden="true">
                        {svc.icon}
                      </span>
                      {svc.externalUrl && (
                        <span className="text-[10px] font-black text-cyan-300">카페 ↗</span>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-black text-white">{svc.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {svc.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : tab === 'pass' ? (
            <>
              {renderSharedCalendar('cal-main')}

              {renderRegularTrainingsCard()}

              <div className="bg-slate-900/95 border-2 border-emerald-400/65 rounded-2xl p-3.5 space-y-3 shadow-[0_0_24px_rgba(52,211,153,0.16)]">
                <button
                  type="button"
                  onClick={() => setOpenPassLessonTab((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-sm font-black text-emerald-300">
                    🎟️ 강습 신청
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-cyan-300 font-black">
                      보유 {oceanPass} OP · {servicePass} SP
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {openPassLessonTab ? '접기 ▲' : '펼치기 ▼'}
                    </span>
                  </div>
                </button>

                {openPassLessonTab && (
                  <div className="space-y-3 pt-0.5">
                    {renderLessonApplicationsCard()}

                    {renderSpecialParticipationCard()}

                    <div className="bg-gradient-to-br from-slate-800/90 to-slate-950 border border-cyan-500/30 rounded-2xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-center gap-2">
                        {[1, 2, 3].map((slotIndex) => {
                          const isSpent = slotIndex <= spentOpSlots;
                          const isPoppingNow = poppingSlot === slotIndex;
                          return (
                            <div
                              key={`op-slot-${slotIndex}`}
                              ref={(el) => { passSlotRefs.current[slotIndex] = el; }}
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 transition-all duration-300 ${
                                isPoppingNow ? 'pass-pop-anim' : ''
                              } ${
                                !isSpent
                                  ? 'bg-gradient-to-b from-cyan-300 to-cyan-500 text-slate-950 border-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                                  : 'bg-slate-950/80 text-slate-600 border-slate-800 scale-90'
                              }`}
                            >
                              {!isSpent ? 'P' : '×'}
                            </div>
                          );
                        })}

                        <div className="w-px h-6 bg-slate-700 mx-0.5" />

                        {[1, 2].map((num) => {
                          const active = num <= servicePass;
                          return (
                            <div
                              key={`sp-slot-${num}`}
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 transition-all duration-300 ${
                                active
                                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                                  : 'bg-slate-950/80 text-slate-700 border-slate-800 scale-90'
                              }`}
                            >
                              {active ? 'SP' : '×'}
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-center text-[10px] text-slate-400 font-bold">
                        오션 패스(P) <strong className="text-cyan-300">{oceanPass}</strong> · 서비스 패스(SP) <strong className="text-amber-300">{servicePass}</strong> · 🔥 {combo} 콤보
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-300">🕒 부별 시간대 선택</span>
                        <span className="font-black text-cyan-300">{formatMonthDayWeekday(selectedDateKey)}</span>
                      </div>
                      <div className="space-y-1">
                        {TIME_SLOTS.map((slot) => {
                          const closed =
                            isFullClosed ||
                            closedSlotsForDay.includes(slot.id) ||
                            (roleView === 'student' && isSelectedDatePast);
                          const active = selectedSlotId === slot.id && !closed;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              disabled={closed}
                              onClick={() => setSelectedSlotId(slot.id)}
                              className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition ${
                                closed
                                  ? 'bg-slate-950/40 border-rose-500/25 text-slate-500 line-through'
                                  : active
                                  ? 'bg-slate-800 border-cyan-400 text-white'
                                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                              }`}
                            >
                              <span>{slot.label}</span>
                              {closed ? (
                                <span className="text-[10px] text-rose-300 font-black no-underline">
                                  {roleView === 'student' && isSelectedDatePast ? '지난일정' : '마감'}
                                </span>
                              ) : active ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black">
                                  선택됨
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={
                        isGuest ||
                        (roleView === 'student' && isSelectedDatePast) ||
                        oceanPass < 1 ||
                        isFullClosed ||
                        closedSlotsForDay.includes(selectedSlotId)
                      }
                      onClick={handleApplyLessonWithOp}
                      className={`w-full py-2.5 px-3 rounded-xl font-black text-xs transition ${
                        isGuest ||
                        (roleView === 'student' && isSelectedDatePast) ||
                        oceanPass < 1 ||
                        isFullClosed ||
                        closedSlotsForDay.includes(selectedSlotId)
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      }`}
                    >
                      {roleView === 'student' && isSelectedDatePast
                        ? '지난 일정 예약 불가'
                        : '✨ 강습 신청 (1 오션 패스 사용)'}
                    </button>

                    <div className="bg-gradient-to-br from-slate-900 via-cyan-950/55 to-slate-900 border border-cyan-400/40 rounded-2xl p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setOpenPassGuideBox((v) => !v)}
                        className="w-full flex items-center justify-between text-left text-xs font-black text-cyan-300"
                      >
                        <span>🌊 오션 패스(Ocean Pass) 제도 안내</span>
                        <span className="text-[10px] text-slate-400">
                          {openPassGuideBox ? '접기 ▲' : '펼치기 ▼'}
                        </span>
                      </button>
                      {openPassGuideBox && (
                        <div className="space-y-1.5 pt-0.5">
                          <p className="text-[11px] text-slate-200 leading-relaxed">
                            디오션51은 모든 강습을 프라이빗 교육으로 진행하고 있습니다.
                          </p>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            잦은 예약 변경으로 인한 일정 운영의 어려움을 개선하고, 모든 회원님께 공정한 강습 기회를 제공하기 위해 오션 패스 제도를 도입합니다.
                          </p>
                          <p className="text-[11px] text-cyan-200 font-semibold leading-relaxed">
                            서로의 소중한 시간을 존중하고 보다 체계적인 교육 환경을 만들어 가기 위한 변화이니, 너른 이해와 협조 부탁드립니다. 😊
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2 text-[11px] text-slate-300">
                      <button
                        type="button"
                        onClick={() => setOpenPassRulesBox((v) => !v)}
                        className="w-full flex items-center justify-between text-left font-black text-cyan-300"
                      >
                        <span>📌 오션 패스 사용 규칙 & 충전</span>
                        <span className="text-[10px] text-slate-400">
                          {openPassRulesBox ? '접기 ▲' : '펼치기 ▼'}
                        </span>
                      </button>
                      {openPassRulesBox && (
                        <div className="space-y-1.5 pt-0.5">
                          <div>• 잔여 크레딧 : <strong className="text-white">{oceanPass} OP {servicePass} SP</strong></div>
                          <div>• 강습 예약 : <strong className="text-cyan-300">1 OP 사용</strong></div>
                          <div>• 강습 취소 : <strong className="text-amber-300">1 SP 상실</strong>, 당일 취소 또는 노쇼(<strong className="text-rose-300">2 SP 상실</strong>)</div>
                          <div>• 서비스 패스 모두 상실 시 <strong className="text-cyan-300">오션 패스 1씩 차감</strong>(변경, 취소 동일)</div>
                          <div>• 크레딧 충전 : <strong className="text-cyan-300">오션 패스 충전(1 OP = 50,000)</strong></div>

                          <div className="mt-2 p-2.5 rounded-xl bg-amber-400/10 border border-amber-300/40 text-[11px] font-bold text-amber-100 leading-relaxed">
                            오션 패스 충전 계좌: 100-167-990275 케이뱅크 최창민
                          </div>

                          <button
                            type="button"
                            onClick={openChargeRequestModal}
                            className="mt-2 w-full py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                          >
                            💳 오션 패스 충전(1 OP = 50,000)
                          </button>
                        </div>
                      )}
                    </div>

                    {chargeRequests.length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            roleView === 'student'
                              ? setOpenChargeRequestsBox((v) => !v)
                              : undefined
                          }
                          className="w-full flex items-center justify-between text-left text-[11px] font-black text-amber-300"
                        >
                          <span>📩 오션 패스 충전 요청 내역 ({chargeRequests.length}건)</span>
                          {roleView === 'student' && (
                            <span className="text-[10px] text-slate-400">
                              {openChargeRequestsBox ? '접기 ▲' : '펼치기 ▼'}
                            </span>
                          )}
                        </button>
                        {(roleView === 'admin' || openChargeRequestsBox) && (
                          <div className="space-y-1 pt-1">
                            {chargeRequests.map((cr) => (
                              <div
                                key={cr.id}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800/80 flex items-center justify-between gap-2 text-[10px]"
                              >
                                <span className="font-bold text-slate-200">
                                  +{cr.count} OP ({cr.amount.toLocaleString()}원) · {cr.createdAt}
                                </span>
                                {renderStatusBadge(cr.status)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          roleView === 'student'
                            ? setOpenCreditHistoryBox((v) => !v)
                            : undefined
                        }
                        className="w-full flex items-center justify-between text-left text-[11px] font-black text-cyan-300"
                      >
                        <span>🧾 패스 이용 내역 ({creditHistory.length}건)</span>
                        {roleView === 'student' && (
                          <span className="text-[10px] text-slate-400">
                            {openCreditHistoryBox ? '접기 ▲' : '펼치기 ▼'}
                          </span>
                        )}
                      </button>
                      {(roleView === 'admin' || openCreditHistoryBox) && (
                        <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
                          {creditHistory.map((item) => (
                            <div
                              key={item.id}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800/80 text-[10px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-extrabold text-white">{item.label}</span>
                                <span className="text-slate-400 shrink-0">{item.time}</span>
                              </div>
                              <div className="text-cyan-200/90 mt-0.5">{item.detail}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/15 to-cyan-500/20 border-2 border-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.22)] space-y-1.5 text-[11px] text-center">
                      <button
                        type="button"
                        onClick={() => setOpenSpDiscountBox((v) => !v)}
                        className="w-full flex items-center justify-center gap-2"
                      >
                        <span className="text-xs font-black text-amber-300">
                          ✨ 잔여 SP 연속 강습 특별 할인
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">
                          적용 {consecutiveDiscountPct}%
                        </span>
                        <span className="text-[10px] text-amber-200">
                          {openSpDiscountBox ? '▲' : '▼'}
                        </span>
                      </button>
                      {openSpDiscountBox && (
                        <div className="space-y-1 pt-1">
                          <p className="text-xs font-extrabold text-white leading-snug">
                            소중한 약속이 새로운 성장의 혜택으로 이어집니다.
                          </p>
                          <p className="text-[11px] font-bold text-amber-300 leading-relaxed whitespace-pre-line">
                            {'남은 서비스 패스 1개당 5%, 최대 10%의 할인 혜택이\n다음 강습에 적용됩니다.'}
                          </p>
                          <p className="text-[10px] text-cyan-200 font-semibold pt-0.5">
                            ※ 잔여 서비스 패스의 유효기간은 강습 종료일로부터 3개월입니다.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {roleView === 'admin' && chargeRequests.length > 0 && (
                <div className="bg-slate-900/95 border border-cyan-400/45 rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-cyan-300">
                      💳 오션 패스 충전 요청 ({chargeRequests.filter((r) => r.status === 'pending').length}건 대기)
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {chargeRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-2 rounded-xl bg-slate-950/85 border border-slate-800 space-y-1 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-extrabold text-white">{req.memberName}</span>
                            <span className="text-cyan-300 font-black ml-1.5">
                              +{req.count} OP ({req.amount.toLocaleString()}원)
                            </span>
                          </div>
                          {renderStatusBadge(req.status)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {req.memberEmail || '회원 계정'} · 요청 {req.createdAt}
                        </div>
                        {req.status === 'pending' && (
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={(e) => handleDecideChargeRequest(req.id, 'approved', e)}
                              className="py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                            >
                              충전 수락 (+{req.count} OP)
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDecideChargeRequest(req.id, 'declined', e)}
                              className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]"
                            >
                              반려
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {roleView === 'admin' && (
                <div className="bg-slate-900/95 border border-amber-400/45 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300">
                      🪙 가입 회원 확인 · 코스별 지급 / 패스 차감
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-300">1. 대상 회원 선택</div>
                    <select
                      value={selectedMemberId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedMemberId(nextId);
                        const found = members.find((m) => m.id === nextId);
                        if (found) {
                          setOceanPass(found.oceanPass ?? 0);
                          setServicePass(found.servicePass ?? 0);
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nickname || m.name} {m.email ? `(${m.email})` : ''} · {m.oceanPass || 0} OP / {m.servicePass || 0} SP
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-300">2. 코스 선택 (지급 기준 자동 입력)</div>
                    <select
                      value={selectedPresetId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelectedPresetId(pid);
                        const pr = COURSE_COIN_PRESETS.find((x) => x.id === pid);
                        if (pr) {
                          setGrantOpInput(String(pr.op));
                          setGrantSpInput(String(pr.sp));
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-cyan-200"
                    >
                      {COURSE_COIN_PRESETS.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.label} (기본 {pr.op} OP · {pr.sp} SP)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-cyan-300">지급 OP</span>
                      <input
                        type="number"
                        min="0"
                        value={grantOpInput}
                        onChange={(e) => setGrantOpInput(e.target.value)}
                        className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-black text-white text-center"
                      />
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-300">지급 SP</span>
                      <input
                        type="number"
                        min="0"
                        value={grantSpInput}
                        onChange={(e) => setGrantSpInput(e.target.value)}
                        className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-black text-white text-center"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGrantCourseCoins}
                    className="w-full py-2 px-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    🪙 선택한 회원에게 코인 지급
                  </button>

                  <div className="pt-1.5 border-t border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold text-rose-300">3. 특정 회원 패스 차감</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-950 border border-rose-500/25 rounded-xl px-2.5 py-1 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-rose-200">차감 OP</span>
                        <input
                          type="number"
                          min="0"
                          value={deductOpInput}
                          onChange={(e) => setDeductOpInput(e.target.value)}
                          className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-black text-white text-center"
                        />
                      </div>
                      <div className="bg-slate-950 border border-rose-500/25 rounded-xl px-2.5 py-1 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-rose-200">차감 SP</span>
                        <input
                          type="number"
                          min="0"
                          value={deductSpInput}
                          onChange={(e) => setDeductSpInput(e.target.value)}
                          className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-black text-white text-center"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleDeductMemberCoins}
                      className="w-full py-1.5 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-black text-xs transition"
                    >
                      ✂️ 선택한 회원 패스 차감
                    </button>
                  </div>
                </div>
              )}

              {roleView === 'admin' && (
                <div className="bg-slate-900/95 border border-amber-400/35 rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300">
                      🛡️ 일정 오픈/마감 관리 ({formatMonthDayWeekday(selectedDateKey)})
                    </span>
                    <button
                      type="button"
                      onClick={(e) => toggleFullDateClosed(selectedDateKey, e)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                        isFullClosed
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      {isFullClosed ? '전체 마감 해제' : '하루 전체 마감'}
                    </button>
                  </div>

                  <div className="space-y-1">
                    {TIME_SLOTS.map((slot) => {
                      const partialClosed = closedSlotsForDay.includes(slot.id);
                      return (
                        <div
                          key={slot.id}
                          className="px-2.5 py-1 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-[11px]"
                        >
                          <span className="text-slate-200 font-bold">{slot.label}</span>
                          <button
                            type="button"
                            disabled={isFullClosed}
                            onClick={(e) => toggleSlotClosed(selectedDateKey, slot.id, e)}
                            className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                              isFullClosed
                                ? 'bg-slate-800 text-slate-500 border-slate-700'
                                : partialClosed
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {isFullClosed ? '전체마감중' : partialClosed ? '마감 해제' : '마감 체크'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-slate-900/95 border border-amber-400/35 rounded-2xl p-3 space-y-1.5">
                <button
                  type="button"
                  onClick={() =>
                    roleView === 'student'
                      ? setOpenConsultationsBox((v) => !v)
                      : undefined
                  }
                  className="w-full flex items-center justify-between text-left text-xs font-black text-amber-300"
                >
                  <span>💬 상담 신청 내역 ({consultations.length}건)</span>
                  {roleView === 'student' && (
                    <span className="text-[10px] text-slate-400">
                      {openConsultationsBox ? '접기 ▲' : '펼치기 ▼'}
                    </span>
                  )}
                </button>
                {(roleView === 'admin' || openConsultationsBox) && (
                  <div className="space-y-1.5 pt-1">
                    {consultations.map((cns) => (
                      <div
                        key={cns.id}
                        className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-white">
                            {cns.category === 'tour' ? '🚤 ' : ''}
                            {cns.courseName}
                          </span>
                          <span className="text-[10px] text-slate-400">{formatMonthDayWeekday(cns.date)}</span>
                        </div>
                        <pre className="whitespace-pre-wrap font-sans text-slate-200 bg-slate-900/90 p-2 rounded-lg border border-slate-800/80 text-[11px]">
                          {cns.analogText}
                        </pre>
                        {cns.adminReply && (
                          <div className="text-[10px] text-cyan-300 font-bold pt-0.5">
                            ↳ 답변: {cns.adminReply}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : tab === 'courses' ? (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-1 text-center">
                <h2 className="text-sm font-black text-cyan-300">📘 코스 등록 · 일정 둘러보기</h2>
                <p className="text-xs text-slate-200 font-bold">
                  모든 과정은 1:1 프라이빗 진행됩니다.
                </p>
                <p className="text-[11px] text-cyan-200/90 font-semibold">
                  카카오채널 '디오션51' 또는 010-7128-8253
                </p>
              </div>

              {renderSharedCalendar('cal-course')}

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">
                    🕒 {formatMonthDayWeekday(selectedDateKey)} 시간대 현황
                  </span>
                  <span className="text-[10px] font-black text-cyan-300">
                    일정 둘러보기
                  </span>
                </div>

                <div className="space-y-1.5">
                  {TIME_SLOTS.map((slot) => {
                    const closed =
                      isFullClosed ||
                      closedSlotsForDay.includes(slot.id) ||
                      isSlotBlockedBySchedule(selectedDateKey, slot.id);
                    return (
                      <div
                        key={slot.id}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          closed
                            ? 'bg-rose-950/35 border-rose-500/35 text-slate-400'
                            : 'bg-cyan-950/35 border-cyan-400/40 text-white'
                        }`}
                      >
                        <span className="font-bold">{slot.label}</span>
                        {closed ? (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-rose-500 text-white font-black tracking-wide">
                            예약 마감
                          </span>
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black tracking-wide shadow-[0_0_10px_rgba(34,211,238,0.35)]">
                            강습 신청 가능
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-800/90 text-center space-y-2">
                  <p className="text-xs font-black text-cyan-200 tracking-tight">
                    ✨ 원하시는 시간에 강습 신청이 가능합니다! ✨
                  </p>
                  <button
                    type="button"
                    onClick={(e) => openConsultForCourse(selectedCourseObj, e)}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition shadow-[0_0_14px_rgba(252,211,77,0.25)]"
                  >
                    상담 연결
                  </button>
                </div>
              </div>

              <div className="bg-slate-900/95 border border-cyan-400/50 rounded-2xl p-4 space-y-3">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 text-center shadow-[0_0_16px_rgba(34,211,238,0.25)]">
                  <span className="text-xs font-black tracking-wider">
                    🤿 프리다이빙
                  </span>
                </div>

                <div className="space-y-2.5">
                  {FREEDIVING_COURSES.map((fc) => renderCourseCardItem(fc, 'ring-cyan-300'))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-sky-400/50 rounded-2xl p-4 space-y-3">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950 text-center shadow-[0_0_14px_rgba(56,189,248,0.22)]">
                  <span className="text-xs font-black tracking-wider">
                    ⚓ 스쿠버다이빙
                  </span>
                </div>

                <div className="space-y-2.5">
                  {SCUBA_COURSES.map((sc) => renderCourseCardItem(sc, 'ring-sky-300'))}
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-950/90 via-slate-900 to-cyan-950/80 border border-cyan-400/45 rounded-2xl p-4 space-y-3 shadow-[0_0_25px_rgba(34,211,238,0.16)]">
                <div className="py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 text-slate-950 text-center shadow-inner">
                  <span className="text-xs font-black tracking-wider">
                    ✨🌊 블루 하이브리드 · ALL-ROUNDER 🌊✨
                  </span>
                </div>

                <div className="space-y-2.5">
                  {HYBRID_COURSES.map((hy) => renderCourseCardItem(hy, 'ring-cyan-300'))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-4 space-y-2 text-left">
                <div className="text-xs font-black text-cyan-300">
                  💰 가격에 포함 된 사항 안내
                </div>
                <div className="text-[11px] text-slate-200 leading-relaxed">
                  <strong className="text-emerald-300">포함사항:</strong> 이론 강습, 라이선스 등록비, e-러닝(PADI 프리, 스쿠버과정), 장비렌탈.
                </div>
                <div className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">불포함사항:</strong> 다이빙 풀 입장료, 해양 실습 실비(스쿠버), 수원 성남 다이빙 풀 장비 렌탈.
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-black text-cyan-300">📍 강습 가능 다이빙 풀</div>
                {VENUES.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-left"
                  >
                    <div className="text-xs font-extrabold text-white">{v.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{v.info}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'tours' ? (
            <div className="space-y-3">
              {roleView === 'admin' && (
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black text-cyan-400">🚤 펀다이빙 투어 일정</h2>
                    <span className="text-[10px] text-rose-300 font-bold">투어 기간 일반 예약 불가</span>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { key: 'all', label: '전체' },
                      { key: 'published', label: '게시' },
                      { key: 'hold', label: '보류' },
                      { key: 'cancelled', label: '취소' },
                      { key: 'past', label: '지난 일정' }
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setTourFilter(f.key)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition ${
                          tourFilter === f.key
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                  <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tourUnlimited}
                        onChange={(e) => setTourUnlimited(e.target.checked)}
                        className="accent-cyan-400"
                      />
                      인원 제한 없음
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-slate-300 font-bold">현재 인원</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={tourInitialEnrolled}
                          onChange={(e) => setTourInitialEnrolled(e.target.value)}
                          className="w-14 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-xs font-black text-amber-300 text-center"
                        />
                      </div>
                      {!tourUnlimited && (
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-slate-300 font-bold">정원</span>
                          <input
                            type="number"
                            min="1"
                            max="100"
                            value={tourCapacity}
                            onChange={(e) => setTourCapacity(e.target.value)}
                            className="w-14 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-xs font-black text-cyan-300 text-center"
                          />
                        </div>
                      )}
                    </div>
                  </div>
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
                    ✨ 투어 게시 및 캘린더 연동
                  </button>
                </form>
              )}

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="text-xs font-black text-cyan-300">🚤 투어 일정</div>
                <div className="space-y-2.5">
                  {filteredTours.map((tr) => {
                    const endMatch = [...String(tr.period || '').matchAll(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/g)];
                    const lastDate = endMatch.length > 0 ? endMatch[endMatch.length - 1] : null;
                    const isPastTour = Boolean(
                      lastDate &&
                        isPastDateKey(buildDateKey(Number(lastDate[1]), Number(lastDate[2]), Number(lastDate[3])))
                    );
                    const enrolledCount = Math.max(0, Number(tr.enrolled) || 0);
                    const isFull = isTourQuotaFull(tr);
                    const quotaLabel = tr.unlimited
                      ? `인원 제한 없음 (현재 ${enrolledCount}명)`
                      : `인원 ${enrolledCount}/${tr.capacity || 8}명`;

                    return (
                      <div
                        key={tr.id}
                        className={`bg-slate-950/85 border rounded-2xl p-3.5 space-y-2 ${
                          tr.status === 'cancelled'
                            ? 'border-rose-500/30 opacity-75'
                            : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-white">{tr.title}</div>
                            <div className="text-[11px] font-bold text-violet-300 mt-0.5">
                              🗓️ {formatPeriodWithoutYear(tr.period)} · <span className="text-cyan-300">{quotaLabel}</span>
                            </div>
                          </div>
                          {renderTourStatusBadge(tr.status)}
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{tr.description}</p>

                        {roleView === 'admin' && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between gap-2 px-1.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[10px] flex-wrap">
                              <button
                                type="button"
                                onClick={(e) => toggleTourUnlimited(tr.id, e)}
                                className={`px-2 py-0.5 rounded font-black border ${
                                  tr.unlimited
                                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                {tr.unlimited ? '제한 없음 활성' : '정원 제한 중'}
                              </button>

                              <div className="flex items-center gap-1">
                                <span className="text-slate-400 font-bold">현재 인원</span>
                                <button
                                  type="button"
                                  onClick={(e) => stepTourEnrolledManual(tr.id, -1, e)}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-black"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  value={enrolledCount}
                                  onChange={(e) => setTourEnrolledManual(tr.id, e.target.value)}
                                  className="w-11 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[10px] font-black text-amber-300 text-center"
                                />
                                <button
                                  type="button"
                                  onClick={(e) => stepTourEnrolledManual(tr.id, 1, e)}
                                  className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-black"
                                >
                                  +
                                </button>
                              </div>

                              {!tr.unlimited && (
                                <div className="flex items-center gap-1">
                                  <span className="text-slate-400 font-bold">정원</span>
                                  <input
                                    type="number"
                                    min="1"
                                    max="100"
                                    value={tr.capacity || 8}
                                    onChange={(e) => updateTourCapacity(tr.id, e.target.value)}
                                    className="w-11 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[10px] font-black text-cyan-300 text-center"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-5 gap-1">
                              {Object.keys(TOUR_STATUS_LABELS).map((stKey) => (
                                <button
                                  key={stKey}
                                  type="button"
                                  onClick={(e) => handleTourStatusChange(tr.id, stKey, e)}
                                  className={`py-1 rounded-lg text-[10px] font-black border transition ${
                                    tr.status === stKey
                                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {TOUR_STATUS_LABELS[stKey]}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={(e) => handleDeleteTour(tr.id, e)}
                                className="py-1 rounded-lg text-[10px] font-black border bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/40 transition"
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        )}

                        {roleView === 'student' && (
                          <button
                            type="button"
                            disabled={isGuest || isPastTour || tr.status !== 'published'}
                            onClick={(e) => openTourRequestModal(tr, e, isFull)}
                            className={`w-full py-2 rounded-xl font-black text-xs transition ${
                              isGuest || isPastTour || tr.status !== 'published'
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                : isFull
                                ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                            }`}
                          >
                            {isGuest
                              ? '🔒 게스트 투어 불가'
                              : isPastTour
                              ? '지난 일정 예약 불가'
                              : tr.status !== 'published'
                              ? `${TOUR_STATUS_LABELS[tr.status]} 상태 투어`
                              : isFull
                              ? '🔥모집 마감! 참여 가능 여부 문의 요청!🌊'
                              : '투어 참여 요청 🔥'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-cyan-400">📓 다이빙 로그북</h2>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLogMode('freediving')}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
                      logMode === 'freediving'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🤿 프리다이빙
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogMode('scuba')}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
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

                    <div className="px-2.5 py-2 rounded-xl bg-slate-950/80 border border-cyan-500/25 text-[11px] font-bold text-cyan-200">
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
                          className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={sessionNote}
                        onChange={(e) => setSessionNote(e.target.value)}
                        placeholder="세션 한줄 메모"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
                      />
                      <button
                        type="submit"
                        disabled={isGuest}
                        className={`w-full py-2.5 rounded-xl font-black text-xs transition ${
                          isGuest
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                        }`}
                      >
                        {isGuest ? '🔒 게스트 기록 저장 불가' : '✨ 로그 저장 및 다이브 스타 반영'}
                      </button>
                    </form>
                  </div>

                  <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setOpenFreedivingLogsBox((v) => !v)}
                      className="w-full flex items-center justify-between text-left text-xs font-black text-cyan-300"
                    >
                      <span>📖 프리다이빙 로그 목록 ({freedivingLogs.length}건)</span>
                      <span className="text-[10px] text-slate-400">
                        {openFreedivingLogsBox ? '접기 ▲' : '펼치기 ▼'}
                      </span>
                    </button>
                    {openFreedivingLogsBox && (
                      <div className="space-y-1.5 pt-1">
                        {freedivingLogs.map((fdItem) => (
                          <div
                            key={fdItem.id}
                            className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-0.5"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-extrabold text-white">{fdItem.record}</span>
                              <span className="text-[10px] text-cyan-300 font-bold">
                                {formatMonthDayWeekday(fdItem.date)} · {fdItem.site}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300 truncate">{fdItem.note}</div>
                          </div>
                        ))}
                      </div>
                    )}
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
                            onClick={() => {
                              setFederation(fed);
                              setSelectedLevelIdx(0);
                            }}
                            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black transition ${
                              federation === fed
                                ? 'bg-cyan-400 text-slate-950'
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
                          onClick={() => setSelectedLevelIdx(idx)}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-black border truncate transition ${
                            selectedLevelIdx === idx
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                              : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {lvItem.level}
                        </button>
                      ))}
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                      <div className="text-xs font-black text-white">
                        ✨ {federation} · {activeLevelObj.level}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        - CWT 합격 수심: <strong className="text-cyan-300">{activeLevelObj.cwtPass}</strong>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        - STA 기준: <strong className="text-cyan-200">{activeLevelObj.staLabel}</strong> (현재 {stats.sta}초)
                      </div>
                      <div className="text-[11px] text-slate-300">
                        - DYN 기준: <strong className="text-cyan-300">{activeLevelObj.dynLabel}</strong> (현재 {stats.dyn}m)
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-cyan-300">⚔️ 달성 퀘스트</span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {completedQuestCount} / {quests.length} 완료
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {quests.map((q) => {
                        const isDone = q.done || (stats[q.statKey] || 0) >= q.threshold;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={(e) => toggleQuestDone(q.id, e)}
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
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
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scSite}
                        onChange={(e) => setScSite(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={scDepth}
                        onChange={(e) => setScDepth(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scTime}
                        onChange={(e) => setScTime(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={scTank}
                        onChange={(e) => setScTank(e.target.value)}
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
                      disabled={isGuest}
                      className={`w-full py-2 rounded-xl font-black text-xs transition ${
                        isGuest
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      }`}
                    >
                      {isGuest ? '🔒 게스트 기록 저장 불가' : '✨ 로그북 저장'}
                    </button>
                  </form>

                  <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setOpenScubaLogsBox((v) => !v)}
                      className="w-full flex items-center justify-between text-left text-xs font-black text-white"
                    >
                      <span>📖 로그 목록 ({scubaLogs.length}장)</span>
                      <span className="text-[10px] text-slate-400">
                        {openScubaLogsBox ? '접기 ▲' : '펼치기 ▼'}
                      </span>
                    </button>

                    {openScubaLogsBox && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={safeScubaPage <= 1}
                            onClick={() => setScubaPage((p) => Math.max(1, p - 1))}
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
                            onClick={() => setScubaPage((p) => Math.min(totalScubaPages, p + 1))}
                            className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-40 text-[10px] font-black text-cyan-300"
                          >
                            다음 ›
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {pagedScubaLogs.map((item) => (
                            <div
                              key={item.id}
                              className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 space-y-0.5"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-extrabold text-white">{item.site}</span>
                                <span className="text-[10px] text-cyan-300 font-bold">{formatMonthDayWeekday(item.date)}</span>
                              </div>
                              <div className="text-[10px] text-cyan-200 font-bold">
                                {item.depth} · {item.time} · {item.tank}
                              </div>
                              <div className="text-[11px] text-slate-300 truncate">{item.note}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-900/95 border border-sky-500/35 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-sky-200">
                        ⚓ 스페셜티 과정 (26종)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black">
                        {clearedSpecialtyCount} / {specialties.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {specialties.map((sp) => (
                        <div
                          key={sp.id}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition ${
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
                if (item.id === 'pass' || item.id === 'tours') {
                  if (
                    blockRestrictedGuestAction(
                      item.id === 'tours' ? '투어' : '정기 트레이닝·캘린더',
                      e
                    )
                  ) {
                    return;
                  }
                }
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
            <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-2xl p-4 space-y-3 shadow-2xl bbyong-pop">
              {modal === 'tourRequest' && activeTourRequest ? (
                <form onSubmit={handleSubmitTourRequest} className="space-y-2.5">
                  <div>
                    <h3 className="text-sm font-black text-cyan-300">
                      {tourReqIsWaitlist ? '⏳ 투어 대기 요청' : '🚤 투어 참여 요청'}
                    </h3>
                    <p className="text-[11px] text-amber-200 font-bold mt-0.5">
                      {activeTourRequest.title}
                      {tourReqIsWaitlist ? ' · 정원 초과 대기 접수' : ''}
                    </p>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      문의사항, 성명, 연락처 등을 기입해 주시면 답변 드리겠습니다.
                    </p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">신청 인원 (명)</span>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        required
                        value={tourReqPeopleCount}
                        onChange={(e) => setTourReqPeopleCount(e.target.value)}
                        className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-black text-cyan-300 text-center"
                      />
                    </div>

                    <input
                      type="text"
                      required
                      value={tourReqName}
                      onChange={(e) => setTourReqName(e.target.value)}
                      placeholder="성명"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />

                    <input
                      type="text"
                      required
                      value={tourReqPhone}
                      onChange={(e) => setTourReqPhone(e.target.value)}
                      placeholder="연락처"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />

                    <textarea
                      rows={3}
                      required
                      value={tourReqInquiry}
                      onChange={(e) => setTourReqInquiry(e.target.value)}
                      placeholder="문의사항"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition"
                  >
                    {tourReqIsWaitlist ? '대기 요청 및 상담 등록' : '참여 요청 및 상담 등록'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      setActiveTourRequest(null);
                      setTourReqIsWaitlist(false);
                    }}
                    className="w-full py-1 text-xs text-slate-400"
                  >
                    닫기
                  </button>
                </form>
              ) : modal === 'nickname' ? (
                <form onSubmit={handleSaveNickname} className="space-y-2.5 text-center">
                  <div>
                    <div className="text-xl mb-1">🫧✨</div>
                    <h3 className="text-sm font-black text-cyan-300">
                      {isSignupNicknamePrompt ? '회원 가입 닉네임 설정' : '닉네임 변경'}
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {isSignupNicknamePrompt
                        ? '디오션51에서 사용할 닉네임을 설정해 주세요.'
                        : '원하시는 새 닉네임으로 변경할 수 있습니다.'}
                    </p>
                  </div>

                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    placeholder="닉네임 입력 (최대 16자)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white text-center placeholder:text-slate-500"
                  />

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition"
                  >
                    저장하기 🌊
                  </button>
                  {!isSignupNicknamePrompt && (
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      className="w-full py-1 text-xs text-slate-400"
                    >
                      닫기
                    </button>
                  )}
                </form>
              ) : modal === 'reminder' ? (
                <div className="space-y-2.5 text-center">
                  <div className="text-2xl">🫧🌊✨</div>
                  <h3 className="text-sm font-black text-amber-300">
                    아직 만나지 못한 깊이가 있습니다.
                  </h3>
                  <p className="text-xs font-extrabold text-cyan-200">
                    💙 마지막 기록 갱신으로부터 {postLessonReminder.elapsedDays}일
                  </p>
                  <p className="text-xs font-bold text-white leading-relaxed">
                    당신의 성장 이야기는 아직 끝나지 않았습니다. 🤿✨
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      popBbyong('bbyong', e, 'reminder-go-courses');
                      setModal(null);
                      setTab('courses');
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    다음 코스 둘러보기 🌊
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="w-full py-1 text-xs text-slate-400"
                  >
                    닫기
                  </button>
                </div>
              ) : modal === 'consult' && consultCourse ? (
                consultSubmitted ? (
                  <div className="space-y-3 text-center py-1">
                    <div className="text-2xl">💬</div>
                    <h3 className="text-sm font-black text-emerald-300">상담 요청이 접수되었습니다!</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      모든 과정은 1:1 프라이빗 진행됩니다. 카카오채널 '디오션51' 또는 010-7128-8253
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setModal(null);
                        setTab('courses');
                      }}
                      className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs"
                    >
                      확인 완료
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitConsult} className="space-y-2.5">
                    <div>
                      <h3 className="text-sm font-black text-amber-300">상담 연결</h3>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        아래 1박스에 직접 내용을 적어 등록해 주세요.
                      </p>
                    </div>

                    <textarea
                      rows={5}
                      required
                      value={analogConsultText}
                      onChange={(e) => setAnalogConsultText(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white leading-relaxed"
                    />

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                    >
                      상담 등록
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
              ) : modal === 'chargeRequest' ? (
                <form onSubmit={handleSubmitChargeRequest} className="space-y-2.5">
                  <div>
                    <h3 className="text-sm font-black text-amber-300">
                      오션 패스 충전(1 OP = 50,000)
                    </h3>
                    <p className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                      오션 패스 충전 계좌: 100-167-990275 케이뱅크 최창민
                    </p>
                  </div>

                  <div className="bg-slate-950 border border-slate-700 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">충전 개수 (OP)</span>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        required
                        value={requestChargeCount}
                        onChange={(e) => setRequestChargeCount(e.target.value)}
                        className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-black text-cyan-300 text-center"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
                      <span className="text-slate-400">예상 금액</span>
                      <span className="font-black text-amber-300">
                        {((Math.max(1, Number(requestChargeCount) || 1)) * 50000).toLocaleString()}원
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs transition"
                  >
                    관리자에게 충전 요청
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="w-full py-1 text-xs text-slate-400"
                  >
                    닫기
                  </button>
                </form>
              ) : modal === 'shortage' ? (
                <>
                  <h3 className="text-sm font-black text-amber-300">오션 패스가 부족합니다</h3>
                  <p className="text-xs text-slate-300">오션 패스 충전(1 OP = 50,000) 요청 후 관리자 수락을 받아 주세요.</p>
                  <button
                    type="button"
                    onClick={() => setModal('chargeRequest')}
                    className="w-full py-2.5 rounded-xl bg-amber-300 text-slate-950 font-black text-xs"
                  >
                    💳 오션 패스 충전(1 OP = 50,000)
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
                    닫기
                  </button>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-black text-white">
                    {modal === 'simple' ? '일정 변경(1 SP 또는 1 OP 차감)' : '당일 취소(2 SP 또는 1 OP 차감)'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {modal === 'simple'
                      ? '서비스 패스(SP) 1개가 차감됩니다. SP가 없으면 오션 패스(OP) 1개가 차감됩니다.'
                      : '당일 취소로 서비스 패스(SP) 2개가 차감됩니다. SP가 부족하면 오션 패스(OP) 1개가 차감됩니다.'}
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setModal(null)}
                      className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs"
                    >
                      유지하기
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleCancelOrChangeWithRule(modal, e)}
                      className="w-full py-2 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs border border-slate-700"
                    >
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