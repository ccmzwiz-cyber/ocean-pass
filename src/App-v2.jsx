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
    id: 'fd-lv1',
    name: 'Lv1 입문(원데이)',
    scheduleText: '1일 세 시간 진행',
    base2Price: '120,000원',
    soloAddText: '1인 등록 시 별도 문의/상담',
    badge: '원데이',
    featured: false
  },
  {
    id: 'fd-lv2',
    name: 'Lv2 초급(풀장2일)',
    scheduleText: '2일 6 시간 진행',
    base2Price: '250,000원',
    soloAddText: '1인 등록 시 별도 문의/상담',
    badge: '초급',
    featured: false
  },
  {
    id: 'fd-lv12',
    name: '★ Lv1+2 입문+초급(풀장3일)',
    scheduleText: '풀장 3일 진행',
    base2Price: '290,000원',
    soloAddText: '1인 등록 시 +50,000원 (340,000원)',
    badge: '추천 ★',
    featured: true
  },
  {
    id: 'fd-lv3',
    name: 'Lv3 중급(풀장3일)',
    scheduleText: '풀장 3일 진행',
    base2Price: '350,000원',
    soloAddText: '1인 등록 시 +40,000원 (390,000원)',
    badge: '중급',
    featured: false
  },
  {
    id: 'fd-pkg',
    name: '★ Lv1+2+3 중급 패키지(풀장6일)',
    scheduleText: '풀장 6일 진행',
    base2Price: '590,000원',
    soloAddText: '1인 등록 시 +70,000원 (660,000원)',
    badge: '패키지 ★',
    featured: true
  },
  {
    id: 'fd-lv4',
    name: 'Lv4 상급(풀장4회)',
    scheduleText: '풀장 4회 진행',
    base2Price: '590,000원',
    soloAddText: '1인 개인 등록 기준 (590,000원)',
    badge: '상급',
    featured: false
  }
];

const CATEGORY_LABELS = {
  freediving: '프리다이빙',
  scuba: '스쿠버',
  training: '정기 트레이닝',
  tour: '펀다이빙 투어'
};

const POP_THEMES = {
  attend: ['🫧', '💧', '✨', '🌊', '🎉'],
  change: ['💫', '✨', '🫧', '💨'],
  buy: ['⭐', '💛', '✨', '🎟️', '🌟'],
  request: ['📩', '🌊', '✨', '🫧'],
  approve: ['✅', '🎉', '✨', '💙']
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
    customTitle: '★ Lv1+2 입문+초급(풀장3일) · 2인 기준 290,000원',
    isSpecial: false,
    slotId: 'slot-am',
    venueId: 'suwon',
    peopleCount: 2,
    status: 'approved',
    consultRequired: false
  }
];

export default function App() {
  const [tab, setTab] = useState('pass');
  const [roleView, setRoleView] = useState('student');

  const [selectedDay, setSelectedDay] = useState(12);
  const [alwaysCourse, setAlwaysCourse] = useState('freediving');
  const [selectedCourseValue, setSelectedCourseValue] = useState('fd-lv12');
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

  const selectedCourseObj =
    FREEDIVING_COURSES.find((c) => c.id === selectedCourseValue) || FREEDIVING_COURSES[2];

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

  const getSlotObj = (slotId) =>
    TIME_SLOTS.find((s) => s.id === slotId) || TIME_SLOTS[0];

  const getVenueObj = (venueId) =>
    VENUES.find((v) => v.id === venueId) || VENUES[0];

  const openConsultForCourse = (courseObj) => {
    setAlwaysCourse('freediving');
    setSelectedCourseValue(courseObj.id);
    setConsultCourse(courseObj);
    setConsultSubmitted(false);
    setConsultNote(
      `${courseObj.name} (2인 기준 ${courseObj.base2Price} / ${courseObj.soloAddText}) 상담 문의합니다.`
    );
    setModal('consult');
  };

  const handleSubmitConsult = (e) => {
    e.preventDefault();
    if (!consultCourse) return;
    const newReq = {
      id: `bk-${Date.now()}`,
      date: selectedDateKey,
      category: 'freediving',
      customTitle: `[상담신청] ${consultCourse.name} (${consultCourse.base2Price})`,
      isSpecial: false,
      slotId: selectedSlotId,
      venueId: selectedVenueId,
      peopleCount,
      status: 'pending',
      consultRequired: true
    };
    setBookings((prev) => [newReq, ...prev]);
    setConsultSubmitted(true);
    spawnPopAtElement('request', null, e?.clientX, e?.clientY);
  };

  const toggleFullDateClosed = (dateKey) => {
    setClosedFullDates((prev) =>
      prev.includes(dateKey) ? prev.filter((d) => d !== dateKey) : [...prev, dateKey]
    );
  };

  const toggleSlotClosed = (dateKey, slotId) => {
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
    spawnPopAtElement('approve', null, e?.clientX, e?.clientY);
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
    spawnPopAtElement('request', null, e?.clientX, e?.clientY);
  };

  const handleRequestBooking = (e) => {
    if (isCurrentSlotClosed) return;
    const slotObj = getSlotObj(selectedSlotId);
    const newReq = {
      id: `bk-${Date.now()}`,
      date: selectedDateKey,
      category: alwaysCourse,
      customTitle:
        alwaysCourse === 'freediving'
          ? `${selectedCourseObj.name} (2인 ${selectedCourseObj.base2Price})`
          : '',
      isSpecial: false,
      slotId: selectedSlotId,
      venueId: selectedVenueId,
      peopleCount,
      status: 'pending',
      consultRequired: slotObj.consult
    };
    setBookings((prev) => [newReq, ...prev]);
    spawnPopAtElement('request', null, e?.clientX, e?.clientY);
  };

  const handleDecision = (bookingId, decision, e) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: decision } : b))
    );
    if (decision === 'approved') {
      setJustApprovedId(bookingId);
      setTimeout(() => setJustApprovedId(null), 900);
      spawnPopAtElement('approve', null, e?.clientX, e?.clientY);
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
    spawnPopAtElement('change', null, e?.clientX, e?.clientY);
    setModal(null);
  };

  const handleReset = () => {
    setRegularPasses(3);
    setBonusPasses(2);
    setCombo(0);
    setClosedFullDates([]);
    setClosedSlotMap({});
    setTours(INITIAL_TOURS);
    setBookings(INITIAL_BOOKINGS);
    setSelectedDay(12);
    setAlwaysCourse('freediving');
    setSelectedCourseValue('fd-lv12');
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
            <h1 className="text-base font-black tracking-wider text-cyan-400">🌊 OCEAN PASS</h1>
            <p className="text-[10px] text-slate-400">
              {roleView === 'student' ? '수강생 예약 화면' : '관리자 승인·마감·투어 화면'}
            </p>
          </div>

          <button
            onClick={() => setRoleView(roleView === 'student' ? 'admin' : 'student')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
              roleView === 'admin'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-800 text-cyan-300 border-slate-700'
            }`}
          >
            {roleView === 'student' ? '🛡️ 관리자 화면' : '🤿 수강생 화면'}
          </button>
        </header>

        <main className="flex-1 px-4 py-3 pb-20 space-y-3 overflow-y-auto">
          {tab === 'pass' ? (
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
                        onClick={() => setSelectedDay(day)}
                        className={`h-8 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition ${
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
                          onClick={() => setTab('tours')}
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
                <div className="grid grid-cols-2 gap-2">
                  {['freediving', 'scuba'].map((cType) => (
                    <button
                      key={cType}
                      onClick={() => setAlwaysCourse(cType)}
                      className={`py-2 rounded-xl text-xs font-extrabold border transition ${
                        alwaysCourse === cType
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {CATEGORY_LABELS[cType]}
                    </button>
                  ))}
                </div>

                {alwaysCourse === 'freediving' && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-300">🤿 프리다이빙 과정 (2인 기준)</span>
                      <span className="font-black text-cyan-300">{selectedCourseObj.base2Price}</span>
                    </div>
                    <select
                      value={selectedCourseValue}
                      onChange={(e) => setSelectedCourseValue(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-cyan-200"
                    >
                      {FREEDIVING_COURSES.map((fc) => (
                        <option key={fc.id} value={fc.id}>
                          {fc.name} · 2인 {fc.base2Price} ({fc.soloAddText})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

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
                            disabled={slotClosed && roleView === 'student'}
                            onClick={() => !slotClosed && setSelectedSlotId(slot.id)}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition ${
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
                              onClick={() => toggleSlotClosed(selectedDateKey, slot.id)}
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
                          onClick={() => setSelectedVenueId(v.id)}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border truncate transition ${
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
                      onClick={() => setPeopleCount((prev) => Math.max(1, prev - 1))}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black"
                    >
                      -
                    </button>
                    <span className="text-xs font-black text-cyan-300 min-w-[34px] text-center">
                      {peopleCount}명
                    </span>
                    <button
                      onClick={() => setPeopleCount((prev) => Math.min(6, prev + 1))}
                      className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black"
                    >
                      +
                    </button>
                  </div>
                </div>

                {roleView === 'admin' && (
                  <button
                    onClick={() => toggleFullDateClosed(selectedDateKey)}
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
                      onClick={handleRequestBooking}
                      className="w-full py-2.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition truncate"
                    >
                      예약 요청 ({alwaysCourse === 'freediving' ? `${selectedCourseObj.name} · 2인 ${selectedCourseObj.base2Price}` : CATEGORY_LABELS[alwaysCourse]} · {peopleCount}명)
                    </button>
                  )
                )}
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-200">
                    {roleView === 'admin' ? '🛡️ 승인 대기열' : '📋 예약 현황'}
                  </span>
                  <button
                    onClick={handleReset}
                    className="text-[11px] text-slate-500 hover:text-slate-300"
                  >
                    초기화
                  </button>
                </div>

                <div className="space-y-2">
                  {bookings.map((bk) => {
                    const slotInfo = getSlotObj(bk.slotId);
                    const venueObj = getVenueObj(bk.venueId);
                    const displayTitle = bk.customTitle || CATEGORY_LABELS[bk.category];
                    return (
                      <div
                        key={bk.id}
                        className={`p-3 rounded-xl border space-y-2 transition-all duration-300 ${getBookingCardStyle(bk)}`}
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
                          </div>
                          {renderStatusBadge(bk.status)}
                        </div>

                        {roleView === 'admin' && bk.status === 'pending' && (
                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              onClick={(e) => handleDecision(bk.id, 'approved', e)}
                              className="py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-black text-xs"
                            >
                              수락
                            </button>
                            <button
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
                              onClick={(e) => handleAttend(bk.id, e)}
                              className="py-1.5 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px]"
                            >
                              ✅ 출석(-1)
                            </button>
                            <button
                              onClick={() => {
                                setTargetBookingId(bk.id);
                                setModal('simple');
                              }}
                              className="py-1.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 font-bold text-[11px]"
                            >
                              📅 변경(-1)
                            </button>
                            <button
                              onClick={() => {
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
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5">
                <h2 className="text-sm font-black text-cyan-400">📘 코스 안내 · 상담 연결</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  웹에서 직접 결제하지 않고 과정을 선택해 상담으로 연결됩니다. <strong className="text-cyan-300">2인 기준 금액</strong>을 기준으로 안내하며, 옆에 1인 등록 시 추가 금액이 표시됩니다.
                </p>
              </div>

              <div className="bg-slate-900/95 border border-cyan-500/35 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-cyan-300">🤿 프리다이빙</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-bold">
                    2인 기준가 안내
                  </span>
                </div>

                <div className="space-y-2">
                  {FREEDIVING_COURSES.map((fc) => (
                    <div
                      key={fc.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        fc.featured
                          ? 'bg-amber-500/10 border-amber-400/35'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white">{fc.name}</div>
                          <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{fc.scheduleText}</span>
                            <span>·</span>
                            <span className="text-cyan-300 font-black">2인 기준 {fc.base2Price}</span>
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

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => openConsultForCourse(fc)}
                          className="py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] transition"
                        >
                          💬 과정 선택 · 상담 연결
                        </button>
                        <button
                          onClick={() => {
                            setAlwaysCourse('freediving');
                            setSelectedCourseValue(fc.id);
                            setTab('pass');
                          }}
                          className="py-1.5 px-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-extrabold text-[11px] transition"
                        >
                          캘린더에서 날짜 보기 →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-black text-amber-300">📍 지정 풀장</div>
                {VENUES.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white">{v.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{v.info}</div>
                    </div>
                    <button
                      onClick={() => { setSelectedVenueId(v.id); setTab('pass'); }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-cyan-300 text-[11px] font-bold shrink-0"
                    >
                      선택
                    </button>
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
                    투어 일정 추가 및 캘린더 연동
                  </button>
                </form>
              )}

              <div className="space-y-2.5">
                {tours.map((tr) => (
                  <div
                    key={tr.id}
                    className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 space-y-2"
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
                        onClick={(e) => handleRequestTour(tr, e)}
                        className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition"
                      >
                        투어 참여 요청 ({peopleCount}명)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 text-center space-y-2 mt-4">
              <div className="text-3xl">
                {tab === 'home' ? '🏝️' : '📓'}
              </div>
              <h2 className="text-sm font-black text-cyan-400">
                {tab === 'home' ? '홈' : '로그북'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {tab === 'home'
                  ? '인도네시아 다이빙 리조트 & 트레이닝 센터 메인입니다.'
                  : '수심, 다이빙 로그, 수료 기록을 관리하는 로그북입니다.'}
              </p>
            </div>
          )}
        </main>

        <nav className="fixed bottom-0 w-full max-w-md bg-slate-950/95 border-t border-slate-800 grid grid-cols-5 py-2 px-1 z-20">
          {[
            { id: 'home', label: '홈', icon: '🏝️' },
            { id: 'courses', label: '코스안내', icon: '📘' },
            { id: 'pass', label: '캘린더', icon: '📆' },
            { id: 'tours', label: '투어', icon: '🚤' },
            { id: 'logbook', label: '로그북', icon: '📓' }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-bold transition ${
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
                      선택하신 <strong className="text-white">{consultCourse.name}</strong> 과정 기준으로 상담을 진행해 드립니다. (웹 결제는 진행되지 않습니다.)
                    </p>
                    <button
                      onClick={() => {
                        setModal(null);
                        setTab('pass');
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
                    >
                      예약 현황 확인하기 →
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitConsult} className="space-y-2.5">
                    <div>
                      <h3 className="text-sm font-black text-amber-300">💬 과정 선택 · 상담 연결</h3>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        <strong className="text-white">{consultCourse.name}</strong> · 2인 기준 {consultCourse.base2Price}
                      </p>
                      <p className="text-[10px] text-cyan-300 mt-0.5">{consultCourse.soloAddText}</p>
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
                      상담 접수하기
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
                    onClick={(e) => {
                      setRegularPasses(regularPasses + 1);
                      setModal(null);
                      spawnPopAtElement('buy', null, e?.clientX, e?.clientY);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    💳 추가 패스 1개 구매 (+1)
                  </button>
                  <button onClick={() => setModal(null)} className="w-full py-1.5 text-xs text-slate-400">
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
                      onClick={() => setModal(null)}
                      className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
                    >
                      유지하기
                    </button>
                    <button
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