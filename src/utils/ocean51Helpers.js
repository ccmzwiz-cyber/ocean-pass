export const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
export function todayInSeoul(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
}

export function bestStats(entries) {
  const best = { sta: 0, dyn: 0, fim: 0, cwt: 0, rescue: 0 };
  for (const {statKey, statValue} of entries) {
    if (Object.hasOwn(best, statKey) && Number.isFinite(statValue)) best[statKey] = Math.max(best[statKey], statValue);
  }
  return best;
}

export function mergeById(rows, row) {
  return [row, ...rows.filter(item => item.id !== row.id)];
}

export const pad2 = (n) => String(n).padStart(2, '0');

export const buildDateKey = (year, month, day) =>
  `${year}-${pad2(month)}-${pad2(day)}`;

export function readStorageJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStorageJson(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장소 용량/권한 예외 무시
  }
}

export function isPastDateKey(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})[.-](\d{1,2})[.-](\d{1,2})$/);
  if (!m) return false;
  const norm = `${m[1]}-${pad2(Number(m[2]))}-${pad2(Number(m[3]))}`;
  return norm < todayInSeoul();
}

export function formatMonthDayWeekday(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).match(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/);
  if (!match) return String(dateStr);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (Number.isNaN(dt.getTime())) return `${month}월 ${day}일`;
  return `${month}월 ${day}일(${WEEKDAY_NAMES[dt.getDay()]})`;
}

export function toTwelveHourKorean(rawTime) {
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
}

export function formatTrainingDateTime12h(dateStr, timeLabel) {
  const match = String(dateStr || '').match(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/);
  const monthDay = match ? `${Number(match[2])}월 ${Number(match[3])}일` : '';
  const twelveTime = toTwelveHourKorean(timeLabel);
  return [monthDay, twelveTime].filter(Boolean).join(' ');
}

export function formatPeriodWithoutYear(periodStr) {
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
}

/**
 * 시작일 ~ 종료일 전체 날짜 키 목록을 생성합니다.
 * 예: "2027.01.29 ~ 2027.02.01" -> ["2027-01-29", "2027-01-30", "2027-01-31", "2027-02-01"]
 */
export function getTourDatesInPeriod(periodStr) {
  if (!periodStr) return [];
  const matches = [...String(periodStr).matchAll(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/g)];
  if (matches.length === 0) return [];

  const start = new Date(
    Number(matches[0][1]),
    Number(matches[0][2]) - 1,
    Number(matches[0][3])
  );
  if (Number.isNaN(start.getTime())) return [];

  if (matches.length === 1) {
    return [buildDateKey(start.getFullYear(), start.getMonth() + 1, start.getDate())];
  }

  const lastMatch = matches[matches.length - 1];
  const end = new Date(
    Number(lastMatch[1]),
    Number(lastMatch[2]) - 1,
    Number(lastMatch[3])
  );
  if (Number.isNaN(end.getTime())) {
    return [buildDateKey(start.getFullYear(), start.getMonth() + 1, start.getDate())];
  }

  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  const keys = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());

  // 비정상적인 장기간 입력 방지를 위해 최대 90일 제한
  let guard = 0;
  while (cursor <= to && guard < 90) {
    keys.push(buildDateKey(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return keys;
}
export function validTourPeriod(value) {
  const dates = value.trim().split(/\s*~\s*/);
  if (dates.length > 2) return false;
  const keys = dates.map(day => day.replaceAll('.', '-'));
  for (const key of keys) {
    const date = new Date(key);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== key) return false;
  }
  return keys.length === 1 || (keys[0] <= keys[1] && Date.parse(keys[1])-Date.parse(keys[0]) < 90*86400000);
}

export function formatTourOpenRange(period) {
  const dates = String(period || '').split('~').map(part => part.trim().match(/^(?:(\d{4})[./년-]\s*)?(\d{1,2})[./월-]\s*(\d{1,2})일?$/));
  if (dates.some(d => !d)) return period || '';
  const includeYear = dates[0][1] !== dates.at(-1)[1];
  return dates.map(([,year,month,day]) =>
    (includeYear && year ? year + '년 ' : '') + Number(month) + '월 ' + Number(day) + '일'
  ).join(' ~ ');
}
