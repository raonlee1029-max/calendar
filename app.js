// =========================================================
// app.js — 달력 화면을 그리고 버튼 동작을 처리하는 파일
// =========================================================

// ---------------------------------------------------------
// 1. localStorage 도우미
//    브라우저 설정에 따라 저장소를 쓸 수 없을 때도 앱이 멈추지 않도록
//    try/catch로 감싸 둡니다.
// ---------------------------------------------------------
const STORAGE_KEYS = {
  theme: 'studentCalendar.theme', // 'light' 또는 'dark'
  events: 'studentCalendar.events', // 일정 목록 (JSON 문자열)
  subjects: 'studentCalendar.subjects', // 과목 목록 (JSON 문자열, 화면에서 추가·수정한 내용)
  timetable: 'studentCalendar.timetable', // 시간표 (JSON 문자열)
};

function loadSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

// 저장에 성공하면 true, 실패하면 false를 돌려줍니다.
function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    return false;
  }
}

// 예전의 '시험' 일정을 지금 종류로 바꿔요. 바뀐 게 있으면 true를 돌려줘요.
//   하루 시험 → 모의고사 / 기간이 켜진 시험 → 정기고사
//   과목은 내용 앞에 붙이고(예: '문학 쪽지'), 교시는 지워요. 한 번 바꾸면 다시 바뀌지 않아요.
function migrateOldExam(event) {
  if (!event || event.type !== 'exam') return false;
  let changed = false;
  if (event.subject && typeof event.title === 'string') {
    event.title = `${event.subject} ${event.title}`.trim().slice(0, 100);
  }
  if (event.subject) changed = true;
  event.subject = null;
  if ('period' in event) {
    delete event.period;
    changed = true;
  }
  if (event.endDate) {
    event.type = 'regularExam';
    delete event.dayOrder;
    changed = true;
  }
  return changed;
}

// 저장된 일정 목록 불러오기 (없거나 망가져 있으면 빈 목록)
function loadEvents() {
  const raw = loadSetting(STORAGE_KEYS.events);
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    // 예전 일정을 바꿨으면 바로 저장해서 다음부터는 바꿀 일이 없게 해요.
    const changed = data.map(migrateOldExam).some(Boolean);
    if (changed) saveSetting(STORAGE_KEYS.events, JSON.stringify(data));
    return data;
  } catch (e) {
    return [];
  }
}

function saveEvents() {
  const ok = saveSetting(STORAGE_KEYS.events, JSON.stringify(events));
  if (!ok) {
    alert('일정을 저장하지 못했어요. 브라우저의 저장소 설정(사이트 데이터 차단, 시크릿 모드 등)을 확인해 주세요.');
  }
}

// 과목 하나가 올바른 모양인지 검사하고 다듬기 (이름 + #RRGGBB 색). 틀리면 null
function normalizeSubject(raw) {
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (typeof raw.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(raw.color)) return null;
  return { name: raw.name.trim().slice(0, 20), color: raw.color.toLowerCase() };
}

// 과목 목록 여러 개를 검사 (잘못된 것과 이름이 겹치는 것은 빼요)
function normalizeSubjectList(list) {
  const seen = new Set();
  return list.map(normalizeSubject).filter((s) => s && !seen.has(s.name) && seen.add(s.name));
}

// 예전 버전에서 기본으로 들어 있던 과목 목록
// 예전 버전은 과목을 화면에서 고치지 않으면 브라우저에 따로 저장하지 않았어요.
// 그래서 예전 버전으로 이미 일정을 쓰던 브라우저에서는, 기본값이 '과목 없음'으로 바뀌어도
// 쓰던 과목이 사라지지 않도록 이 목록을 한 번만 저장해 줍니다. (새로 쓰는 사람은 빈 목록)
const LEGACY_DEFAULT_SUBJECTS = [
  { name: '문학', color: '#fab005' },
  { name: '영어Ⅱ', color: '#7048e8' },
  { name: '미적분Ⅰ', color: '#37b24d' },
  { name: '확률과 통계', color: '#f76707' },
  { name: '역학과 에너지', color: '#1c7ed6' },
  { name: '물질과 에너지', color: '#e64980' },
  { name: '인공지능 기초', color: '#8d6e63' },
];

// 저장된 과목 목록 불러오기
//   - 저장된 목록이 있으면 그대로 (모두 지워서 빈 목록이면 빈 목록 그대로)
//   - 없으면: 예전 버전으로 일정을 쓰던 브라우저 → 예전 기본 과목,
//             처음 쓰는 브라우저 → config.js의 SUBJECTS(기본은 빈 목록)
//   그리고 바로 저장해 두어서, 이 판단은 처음 한 번만 해요.
function loadSubjects() {
  const raw = loadSetting(STORAGE_KEYS.subjects);
  if (raw) {
    try {
      const data = JSON.parse(raw);
      if (Array.isArray(data)) return normalizeSubjectList(data);
    } catch (e) {
      // 망가진 값이면 아래에서 새로 정해요
    }
  }
  const usedBefore = loadSetting(STORAGE_KEYS.events) !== null;
  const initial = (usedBefore ? LEGACY_DEFAULT_SUBJECTS : SUBJECTS).map((s) => ({ ...s }));
  saveSetting(STORAGE_KEYS.subjects, JSON.stringify(initial));
  return initial;
}

function saveSubjects() {
  const ok = saveSetting(STORAGE_KEYS.subjects, JSON.stringify(subjects));
  if (!ok) {
    alert('과목을 저장하지 못했어요. 브라우저의 저장소 설정(사이트 데이터 차단, 시크릿 모드 등)을 확인해 주세요.');
  }
}

// 시간표가 올바른 모양인지 검사하고 다듬기. 시간표 모양이 아니면 null
//   { cells: { '1-3': { kind: 'subject', name: '문학' }, '1-7': { kind: 'custom', name: '동아리' } } }
//   칸 이름은 '요일번호-교시'(1 = 월요일)이고, 빈 칸은 아예 적지 않아요.
//   kind가 subject면 과목 목록의 과목, custom이면 직접 추가한 이름이에요.
function normalizeTimetable(raw) {
  if (!raw || typeof raw !== 'object' || !raw.cells || typeof raw.cells !== 'object') return null;
  const cells = {};
  Object.keys(raw.cells).forEach((key) => {
    const match = /^(\d+)-(\d+)$/.exec(key);
    if (!match) return;
    // config.js에 없는 요일이나 교시 칸은 빼요.
    const count = PERIODS_PER_WEEKDAY[Number(match[1])] || 0;
    const period = Number(match[2]);
    if (period < 1 || period > count) return;

    const cell = raw.cells[key];
    if (!cell || (cell.kind !== 'subject' && cell.kind !== 'custom')) return;
    if (typeof cell.name !== 'string' || !cell.name.trim()) return;
    cells[`${Number(match[1])}-${period}`] = { kind: cell.kind, name: cell.name.trim().slice(0, 20) };
  });
  return { cells };
}

// 저장된 시간표 불러오기 (없거나 망가져 있으면 빈 시간표)
function loadTimetable() {
  const raw = loadSetting(STORAGE_KEYS.timetable);
  if (raw) {
    try {
      const data = normalizeTimetable(JSON.parse(raw));
      if (data) return data;
    } catch (e) {
      // 망가진 값이면 아래의 빈 시간표로
    }
  }
  return { cells: {} };
}

function saveTimetable() {
  const ok = saveSetting(STORAGE_KEYS.timetable, JSON.stringify(timetable));
  if (!ok) {
    alert('시간표를 저장하지 못했어요. 브라우저의 저장소 설정(사이트 데이터 차단, 시크릿 모드 등)을 확인해 주세요.');
  }
}

// ---------------------------------------------------------
// 2. 날짜 도우미
// ---------------------------------------------------------
const WEEKDAY_NAMES = '일월화수목금토';

// Date 객체를 'YYYY-MM-DD' 문자열로 바꿉니다. (예: 2026-10-29)
// 이 형식은 문자열끼리 크기 비교를 해도 날짜 순서와 같아서 편리합니다.
function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 'YYYY-MM-DD' 문자열을 Date 객체로 바꿉니다.
function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// '2026-10-29' → '2026년 10월 29일 (목)'
function formatDateLabel(key) {
  const d = parseDateKey(key);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAY_NAMES[d.getDay()]})`;
}

// '2026-10-29' → '10월 29일 (목)' (올해가 아니면 앞에 연도도 붙여요)
function formatShortDate(key) {
  const d = parseDateKey(key);
  const yearPart = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}년 `;
  return `${yearPart}${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAY_NAMES[d.getDay()]})`;
}

// 오늘 날짜 문자열
function getTodayKey() {
  return toDateKey(new Date());
}

// 오늘부터 그 날짜까지 며칠 남았는지 (지난 날짜면 음수)
// 시간은 무시하고 '날짜'만 비교하려고 둘 다 자정(0시) 기준으로 계산합니다.
function getDaysUntil(dateKey) {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ONE_DAY = 24 * 60 * 60 * 1000;
  // Math.round: 서머타임이 있는 지역에서도 하루가 23/25시간이 되는 오차를 없애 줘요.
  return Math.round((parseDateKey(dateKey) - todayMidnight) / ONE_DAY);
}

// 남은 날 수 → 'D-5' / 'D-DAY' / 'D+3'
function formatDday(days) {
  if (days > 0) return `D-${days}`;
  if (days === 0) return 'D-DAY';
  return `D+${-days}`;
}

// ---------------------------------------------------------
// 2-1. 공휴일 찾기표 만들기
//    holidays.js의 HOLIDAYS에서 '올해 ± HOLIDAY_YEAR_RANGE년'만 골라
//    { '2026-10-03': ['개천절'], ... } 모양으로 바꿔 둡니다.
//    하루에 공휴일이 두 개일 수도 있어서(예: 추석 + 개천절) 이름을 배열로 모읍니다.
// ---------------------------------------------------------
function buildHolidayMap() {
  const map = {};
  const thisYear = new Date().getFullYear();

  for (let year = thisYear - HOLIDAY_YEAR_RANGE; year <= thisYear + HOLIDAY_YEAR_RANGE; year++) {
    const list = HOLIDAYS[year] || []; // 데이터가 없는 연도는 그냥 건너뜀
    list.forEach((holiday) => {
      if (!map[holiday.date]) map[holiday.date] = [];
      map[holiday.date].push(holiday.name);
    });
  }
  return map;
}

let holidayMap = buildHolidayMap();

// ---------------------------------------------------------
// 3. 일정 종류·과목 도우미
// ---------------------------------------------------------
const UNKNOWN_SUBJECT_COLOR = '#868e96'; // 과목 목록에 없는(삭제된) 과목의 색 (회색)

// 종류 id로 종류 정보 찾기 (못 찾으면 '기타'처럼 마지막 종류로 취급)
function getEventType(typeId) {
  return EVENT_TYPES.find((t) => t.id === typeId) || EVENT_TYPES[EVENT_TYPES.length - 1];
}

function getSubjectColor(subjectName) {
  const subject = subjects.find((s) => s.name === subjectName);
  return subject ? subject.color : UNKNOWN_SUBJECT_COLOR;
}

// 일정 하나의 표시 색: 과목을 쓰는 종류면 과목 색, 아니면 종류 색
function getEventColor(event) {
  const type = getEventType(event.type);
  return type.useSubject ? getSubjectColor(event.subject) : type.color;
}

// 그날의 정기고사 시험 목록: [{ period, subject, event }] (교시 순서)
// 같은 날 같은 교시에 둘 이상 적혀 있으면(겹치는 정기고사) 먼저인 일정만 줄에 놓고 hidden으로 세요.
function getExamBarsOn(dateKey) {
  const bars = [];
  let hidden = 0;
  getRangeEventsOn(dateKey).forEach((event) => {
    const slots = event.examSlots && event.examSlots[dateKey];
    if (!slots) return;
    Object.keys(slots).map(Number).sort((a, b) => a - b).forEach((period) => {
      if (bars.some((bar) => bar.period === period)) hidden++;
      else bars.push({ period, subject: slots[period], event });
    });
  });
  bars.sort((a, b) => a.period - b.period);
  return { bars, hidden };
}

// 정기고사 기간 전체에서 시험이 있는 가장 늦은 교시 (시험 시간표가 비어 있으면 0)
//   달력에서 정기고사 남색 막대의 두께(줄 수)가 이 값이에요. 예: 2교시까지 시험이면 두 줄.
function getExamRowCount(event) {
  let max = 0;
  Object.entries(event.examSlots || {}).forEach(([key, slots]) => {
    if (key < event.date || key > getEventEnd(event)) return;
    Object.keys(slots).forEach((period) => {
      max = Math.max(max, Number(period));
    });
  });
  return max;
}

// 그 일정(과 시험 시간표)에 들어 있는 과목 이름 바꾸기
function renameSubjectInEvent(event, oldName, newName) {
  if (event.subject === oldName) event.subject = newName;
  Object.values(event.examSlots || {}).forEach((slots) => {
    Object.keys(slots).forEach((period) => {
      if (slots[period] === oldName) slots[period] = newName;
    });
  });
}

// 기간 일정 도우미 (endDate가 있으면 기간 일정, date가 시작일이에요)
function isRangeEvent(event) {
  return Boolean(event.endDate);
}

function getEventEnd(event) {
  return event.endDate || event.date;
}

// 이 일정이 시간표로 날마다 교시를 찾는 일정인지 (수행평가의 기간 일정)
function usesDailyPeriods(event) {
  return isRangeEvent(event) && Boolean(getEventType(event.type).useTimetable);
}

// ---------------------------------------------------------
// 예전 반복 일정 바꾸기
//   반복 일정 기능은 없앴어요(2026-12-01). 예전에 만든 반복 일정(repeat 규칙이 있는 일정)은
//   불러올 때와 백업을 가져올 때 날짜마다 보통 하루 일정으로 바꿔요.
//   repeat: { freq: 'weekly'|'monthly', weekdays: [1, 3], until, skipHolidays,
//             excludedDates: [...], dayOrders: { 날짜: 순서 } }
// ---------------------------------------------------------

// 반복 규칙에 맞는 모든 날짜
function getOldRepeatDates(series) {
  const { repeat } = series;
  const startDay = parseDateKey(series.date).getDate();
  const excluded = Array.isArray(repeat.excludedDates) ? repeat.excludedDates : [];
  const weekdays = Array.isArray(repeat.weekdays) ? repeat.weekdays : [];
  const dates = [];
  const date = parseDateKey(series.date);
  // 종료일이 아주 먼 미래여도 멈추지 않도록 최대 10년까지만 세요.
  for (let i = 0; i < 3660; i++) {
    const key = toDateKey(date);
    if (key > repeat.until) break;
    const matches = repeat.freq === 'weekly'
      ? weekdays.includes(date.getDay())
      : date.getDate() === startDay; // 매월: 시작일과 같은 날짜 (그 날짜가 없는 달은 건너뛰어요)
    const skipped = excluded.includes(key) || (repeat.skipHolidays && holidayMap[key]);
    if (matches && !skipped) dates.push(key);
    date.setDate(date.getDate() + 1);
  }
  return dates;
}

// 반복할 수 있었던 종류 (수행평가, 기타)
const OLD_REPEATABLE_TYPE_IDS = ['assessment', 'etc'];

// 반복 일정 하나 → 날짜마다 하루 일정 여러 개
//   메모와 날짜별 순서는 그대로, 수행평가 교시는 시간표(table)에서 찾아 넣어요.
//   D-day는 오늘 이후 가장 가까운 날짜 하나에 붙여요 (모두 지났으면 마지막 날짜).
function expandOldRepeatEvent(series, table) {
  const dates = getOldRepeatDates(series);
  const todayKey = getTodayKey();
  const ddayDate = dates.find((key) => key >= todayKey) || dates[dates.length - 1];
  const dayOrders = series.repeat.dayOrders || {};
  const useTimetable = Boolean(getEventType(series.type).useTimetable);

  return dates.map((dateKey) => {
    const event = { ...series, id: `${series.id}-${dateKey}`, date: dateKey };
    delete event.repeat;
    delete event.dayOrder;
    delete event.dday;
    delete event.ddayOrder;
    if (typeof dayOrders[dateKey] === 'number') event.dayOrder = dayOrders[dateKey];
    if (useTimetable) {
      delete event.period;
      const first = getTimetablePeriods(series.subject, dateKey, table)[0];
      if (first) event.period = first;
    }
    if (series.dday && dateKey === ddayDate) {
      event.dday = true;
      event.ddayOrder = series.ddayOrder;
    }
    return event;
  });
}

// 일정 목록 안의 반복 일정을 모두 하루 일정으로 바꾼 새 목록
//   ('이 일정만' 고쳤던 날의 seriesId 표시도 지워요)
//   table: 수행평가 교시를 찾을 시간표
function expandOldRepeatEvents(list, table) {
  const result = [];
  list.forEach((event) => {
    if (event && event.repeat && typeof event.repeat === 'object' && typeof event.repeat.until === 'string') {
      result.push(...expandOldRepeatEvent(event, table));
    } else {
      if (event && 'repeat' in event) delete event.repeat;
      if (event && 'seriesId' in event) delete event.seriesId;
      result.push(event);
    }
  });
  return result;
}

// 바꿀 예전 반복 일정이 있는지
function hasOldRepeatEvents(list) {
  return list.some((event) => event && ('repeat' in event || 'seriesId' in event));
}

// 그날 시간표에서 그 과목의 교시들. 공휴일이거나 수업이 없으면 빈 목록이에요.
// table을 주지 않으면 지금 시간표를 봐요.
function getTimetablePeriods(subjectName, dateKey, table = timetable) {
  if (!subjectName || holidayMap[dateKey]) return [];
  const weekday = parseDateKey(dateKey).getDay();
  const periods = [];
  for (let period = 1; period <= (PERIODS_PER_WEEKDAY[weekday] || 0); period++) {
    const cell = table.cells[`${weekday}-${period}`];
    if (cell && cell.kind === 'subject' && cell.name === subjectName) periods.push(period);
  }
  return periods;
}

// 기간 글자: '11월 10일~13일', '11월 30일~12월 2일', 연도가 다르면 연도까지
function formatRangeLabel(startKey, endKey) {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  if (s.getFullYear() !== e.getFullYear()) {
    return `${s.getFullYear()}년 ${s.getMonth() + 1}월 ${s.getDate()}일~${e.getFullYear()}년 ${e.getMonth() + 1}월 ${e.getDate()}일`;
  }
  const yearPart = s.getFullYear() === new Date().getFullYear() ? '' : `${s.getFullYear()}년 `;
  const endPart = s.getMonth() === e.getMonth() ? `${e.getDate()}일` : `${e.getMonth() + 1}월 ${e.getDate()}일`;
  return `${yearPart}${s.getMonth() + 1}월 ${s.getDate()}일~${endPart}`;
}

// 그 종류·날짜에 고를 수 있는 교시 수 (교시를 쓰지 않거나, 수업 없는 요일이면 0)
//   시험: 요일 상관없이 3 / 수행평가: 월·수·금 7, 화·목 6, 토·일 0 (config.js)
function getPeriodCount(type, dateKey) {
  if (typeof type.periods === 'number') return type.periods;
  if (type.periods === 'weekday') return PERIODS_PER_WEEKDAY[parseDateKey(dateKey).getDay()] || 0;
  return 0;
}

// 하루 안에서 보여 줄 '기본' 순서
//   1) config.js의 종류 순서 (정기고사 → 모의고사 → 학교 행사 → 수행평가 → 기타)
//   2) 같은 종류끼리는 교시 순서 (교시를 안 정한 것은 맨 뒤)
//   3) 그래도 같으면 먼저 등록한 순서
function compareEvents(a, b) {
  const typeOrder = (ev) => EVENT_TYPES.findIndex((t) => t.id === ev.type);
  const periodOrder = (ev) => (typeof ev.period === 'number' ? ev.period : Infinity);
  return (
    typeOrder(a) - typeOrder(b) ||
    periodOrder(a) - periodOrder(b) ||
    (a.createdAt || 0) - (b.createdAt || 0)
  );
}

// 기간 일정끼리의 순서: 시작일이 빠른 순서 → 긴 순서 → 기본 순서
function compareRangeEvents(a, b) {
  return (
    a.date.localeCompare(b.date) ||
    getEventEnd(b).localeCompare(getEventEnd(a)) ||
    compareEvents(a, b)
  );
}

// 그날을 포함하는 기간 일정들
function getRangeEventsOn(dateKey) {
  return events
    .filter((ev) => isRangeEvent(ev) && ev.date <= dateKey && ev.endDate >= dateKey)
    .sort(compareRangeEvents);
}

// 특정 날짜의 일정 전체: 기간 일정이 항상 위, 그 아래에 하루 일정
function getEventsOn(dateKey) {
  return [...getRangeEventsOn(dateKey), ...getSingleEventsOn(dateKey)];
}

// 특정 날짜의 하루 일정 목록 (보여 줄 순서대로)
// - 날짜 창에서 끌어서 순서를 바꾼 일정에는 dayOrder(0, 1, 2...)가 붙어 있어 그 순서를 따라요.
// - 그 뒤에 새로 추가한 일정(dayOrder 없음)은, 기본 순서로 따져서 자기보다 먼저 와야 하는
//   일정들 중 '가장 아래에 있는 것' 바로 뒤에 끼워 넣어요.
//   (예: 2교시·5교시 수행평가 사이에 3교시 수행평가를 추가하면 그 둘 사이로)
function getSingleEventsOn(dateKey) {
  const dayEvents = events.filter((ev) => !isRangeEvent(ev) && ev.date === dateKey);
  const ordered = dayEvents
    .filter((ev) => typeof ev.dayOrder === 'number')
    .sort((a, b) => a.dayOrder - b.dayOrder);
  const unordered = dayEvents.filter((ev) => typeof ev.dayOrder !== 'number').sort(compareEvents);

  unordered.forEach((ev) => {
    let index = 0;
    ordered.forEach((other, i) => {
      if (compareEvents(other, ev) <= 0) index = i + 1;
    });
    ordered.splice(index, 0, ev);
  });
  return ordered;
}

// 일정을 글로 표현 (삭제 확인 창, 마우스 올렸을 때 설명 등에 사용)
// 예: '수행평가 · 영어Ⅱ · 3교시 · 단어시험'
function describeEvent(event) {
  const type = getEventType(event.type);
  const parts = [type.label];
  if (type.useSubject && event.subject) parts.push(event.subject);
  if (isRangeEvent(event)) parts.push(formatRangeLabel(event.date, event.endDate));
  if (event.period) {
    parts.push(`${event.period}교시`);
  }
  if (event.title) parts.push(event.title);
  return parts.join(' · ');
}

// 화면에 보일 일정 이름. 이름은 비워 둘 수 있어서, 비어 있으면 [과목] 종류 이름(예: '문학 수행평가')을 대신 써요.
function getEventName(event) {
  if (event.title) return event.title;
  const type = getEventType(event.type);
  return type.useSubject && event.subject ? `${event.subject} ${type.label}` : type.label;
}

// 일정마다 겹치지 않는 id 만들기
function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// 색칠된 막대 위의 글자색 고르기
// 노란색처럼 밝은 바탕엔 검은 글자, 파란색처럼 어두운 바탕엔 흰 글자가 잘 보여요.
// (밝기를 계산해서 두 글자색 중 더 또렷하게 보이는 쪽을 고릅니다)
const BAR_TEXT_DARK = '#1f2937';
const BAR_TEXT_LIGHT = '#ffffff';

function getLuminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getBarTextColor(backgroundHex) {
  const bg = getLuminance(backgroundHex);
  const contrastWithWhite = 1.05 / (bg + 0.05);
  const contrastWithDark = (bg + 0.05) / (getLuminance(BAR_TEXT_DARK) + 0.05);
  return contrastWithWhite >= contrastWithDark ? BAR_TEXT_LIGHT : BAR_TEXT_DARK;
}

// 모양 표시(막대, ●, ○)를 만듭니다. 색은 CSS 변수 --event-color로 넘겨요.
// number를 주면 동그라미 안에 숫자(교시)를 넣어요. 숫자 색은 바탕색에 맞춰 흰색/진회색.
function createMarker(shape, color, number) {
  const marker = document.createElement('span');
  marker.className = `marker marker-${shape}`;
  marker.style.setProperty('--event-color', color);
  marker.setAttribute('aria-hidden', 'true');
  if (number) {
    marker.classList.add('marker-numbered');
    marker.textContent = number;
    marker.style.color = getBarTextColor(color);
  }
  return marker;
}

// 범례·종류 버튼에 쓰는 모양: 수행평가(원)는 달력에서 끝이 둥근 막대라서 작은 알약 모양으로 보여 줘요.
function getLegendShape(type) {
  return type.shape === 'circle' ? 'pill' : type.shape;
}

// 교시가 있는 수행평가처럼 '동그라미 안에 교시 숫자'를 넣는 일정이면 그 숫자, 아니면 null
function getMarkerNumber(event) {
  return getEventType(event.type).shape === 'circle' && event.period ? event.period : null;
}

// ---------------------------------------------------------
// 3-1. 끌어서 순서 바꾸기 (과목 목록, 하루 일정 목록에서 함께 사용)
//    목록의 각 줄(li)에 data-key(이름표)와 손잡이(⋮⋮ 버튼)를 붙여 두면,
//    손잡이를 누른 채 위아래로 끌어서 순서를 바꿀 수 있어요.
//    마우스·손가락(터치) 모두 되고, 손잡이에서 키보드 ↑ ↓ 로도 옮길 수 있어요.
// ---------------------------------------------------------
const GRIP_ICON =
  '<svg viewBox="0 0 12 16" aria-hidden="true">' +
  '<circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/>' +
  '<circle cx="3" cy="8" r="1.5"/><circle cx="9" cy="8" r="1.5"/>' +
  '<circle cx="3" cy="13" r="1.5"/><circle cx="9" cy="13" r="1.5"/></svg>';

let dragJustEnded = false; // 끌기를 막 끝낸 순간의 클릭이 '창 닫기'로 오해되지 않도록

function createDragHandle(label) {
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'drag-handle';
  handle.innerHTML = GRIP_ICON;
  handle.setAttribute('aria-label', `${label} 순서 바꾸기 (위아래 화살표 키)`);
  handle.title = '끌어서 순서 바꾸기';
  return handle;
}

function getListOrder(list) {
  return [...list.children].map((li) => li.dataset.key);
}

// 움직이는 연출 시간 (운영체제에서 '애니메이션 줄이기'를 켰으면 0 = 연출 없음)
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
function getMotionMs() {
  return reduceMotionQuery.matches ? 0 : 200;
}

// 다른 줄들이 자리를 비켜 줄 때 '툭' 하고 바뀌지 않고 부드럽게 미끄러지게 하는 연출
// (줄 순서를 바꾸기 전 위치를 기억해 두었다가, 바꾼 뒤 원래 위치에서 새 위치로 움직여 보여 줘요)
function animateSiblings(items, beforeTops) {
  const ms = getMotionMs();
  items.forEach((li) => {
    const delta = beforeTops.get(li) - li.offsetTop;
    if (!delta || !ms) return;
    // 원래 자리(delta만큼 떨어진 곳)에서 시작해 새 자리(0)로 미끄러지는 애니메이션
    li.animate(
      [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
      { duration: ms, easing: 'ease' }
    );
  });
}

// list: 순서를 바꿀 목록(ul), onChange: 순서가 바뀌면 새 이름표 배열을 받아 저장하는 함수
function makeSortable(list, onChange) {
  list.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.drag-handle');
    if (!handle || e.button !== 0) return; // 왼쪽 버튼(또는 손가락)만
    e.preventDefault();

    const item = handle.closest('li');
    const startOrder = getListOrder(list).join('\n');

    // 잡은 순간의 위치를 기억해 둬요.
    //   grabOffset: 줄의 윗변에서 손가락까지 거리 (줄이 손가락을 그대로 따라오게)
    //   startTop/startOffsetTop: 화면 기준 위치와 목록 안 위치 (줄이 다른 자리로 옮겨 가도 계산하려고)
    const startTop = item.getBoundingClientRect().top;
    const startOffsetTop = item.offsetTop;
    const grabOffset = e.clientY - startTop;
    let pointerY = e.clientY;

    // 들어올리기: 살짝 커지고 그림자가 생겨요 (CSS의 li.dragging)
    item.classList.add('dragging');
    document.body.classList.add('is-dragging');

    // 잡은 줄을 손가락 위치에 맞춰 위아래로 옮겨 그려요.
    const followPointer = () => {
      const layoutTop = startTop + (item.offsetTop - startOffsetTop); // 지금 자리(줄 순서 기준)의 화면 위치
      item.style.translate = `0 ${pointerY - grabOffset - layoutTop}px`;
    };

    // 잡은 줄의 가장자리가 다른 줄의 가운데를 넘어가면 그 줄과 자리를 바꿔요.
    //   아래로 끌 때: 잡은 줄의 아랫변이 아래 줄의 가운데를 넘으면
    //   위로 끌 때: 잡은 줄의 윗변이 위 줄의 가운데를 넘으면
    const onMove = (ev) => {
      pointerY = ev.clientY;
      const all = [...list.children];
      const myIndex = all.indexOf(item);
      const others = all.filter((li) => li !== item);
      const draggedTop = startOffsetTop + (pointerY - grabOffset - startTop); // 목록 안 기준 위치
      const draggedBottom = draggedTop + item.offsetHeight;

      // 잡은 줄보다 위에 있어야 할 줄이 몇 개인지 세요.
      const aboveCount = others.filter((li) => {
        const middle = li.offsetTop + li.offsetHeight / 2;
        const isAboveNow = all.indexOf(li) < myIndex;
        return isAboveNow ? draggedTop > middle : draggedBottom > middle;
      }).length;
      const next = others[aboveCount]; // 이 줄 바로 앞에 들어가요 (없으면 맨 끝)
      const needsMove = next ? item.nextElementSibling !== next : list.lastElementChild !== item;

      if (needsMove) {
        const beforeTops = new Map(others.map((li) => [li, li.offsetTop]));
        if (next) list.insertBefore(item, next);
        else list.appendChild(item);
        animateSiblings(others, beforeTops);
      }
      followPointer();
    };

    const onEnd = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onEnd);
      document.removeEventListener('pointercancel', onEnd);
      document.body.classList.remove('is-dragging');
      dragJustEnded = true;
      setTimeout(() => (dragJustEnded = false), 0);

      // 내려놓기: 손가락 위치에서 정해진 자리로 부드럽게 내려앉아요.
      const ms = getMotionMs();
      const from = item.style.translate || '0 0';
      item.style.translate = '';
      item.classList.remove('dragging'); // 커진 크기·그림자도 CSS 전환으로 부드럽게 원래대로
      if (ms) item.animate([{ translate: from }, { translate: '0 0' }], { duration: ms, easing: 'ease' });

      // 내려앉는 연출이 끝난 뒤에 저장하고 목록을 다시 그려요. (먼저 그리면 연출이 끊겨요)
      const order = getListOrder(list);
      setTimeout(() => {
        if (order.join('\n') !== startOrder) onChange(order);
      }, ms);
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onEnd);
    document.addEventListener('pointercancel', onEnd);
  });

  // 키보드: 손잡이에 초점이 있을 때 ↑ ↓ 로 한 칸씩 옮기기
  list.addEventListener('keydown', (e) => {
    const handle = e.target.closest('.drag-handle');
    if (!handle || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const item = handle.closest('li');
    const sibling = e.key === 'ArrowUp' ? item.previousElementSibling : item.nextElementSibling;
    if (!sibling) return;
    if (e.key === 'ArrowUp') list.insertBefore(item, sibling);
    else list.insertBefore(sibling, item);

    const key = item.dataset.key;
    onChange(getListOrder(list)); // 저장하면서 목록이 새로 그려져요
    // 새로 그려진 목록에서 같은 줄의 손잡이에 다시 초점을 맞춰 계속 옮길 수 있게
    const again = [...list.children].find((li) => li.dataset.key === key);
    if (again) again.querySelector('.drag-handle').focus();
  });
}

// ---------------------------------------------------------
// 4. 화면 상태
//    지금 달력에 보이는 연도와 달을 기억합니다.
//    month는 자바스크립트 규칙대로 0 = 1월, 11 = 12월입니다.
// ---------------------------------------------------------
const today = new Date();
const state = {
  year: today.getFullYear(),
  month: today.getMonth(),
};

let events = loadEvents(); // 모든 일정
let subjects = loadSubjects(); // 과목 목록 (범례에 보이는 순서 그대로)
let timetable = loadTimetable(); // 시간표
// 예전 반복 일정이 남아 있으면 날짜마다 하루 일정으로 바꿔서 저장해요.
// (수행평가 교시를 시간표에서 찾아야 해서 시간표를 불러온 뒤에 해요)
if (hasOldRepeatEvents(events)) {
  events = expandOldRepeatEvents(events, timetable);
  saveEvents();
}
let timetableEditing = false; // 시간표 수정 모드인지 (수정 모드에서만 칸을 바꿀 수 있어요)
let pickerCellKey = null; // 작은 선택 창이 열려 있는 시간표 칸 ('요일번호-교시')
// 새 일정 창에서 사용자가 직접 건드린 칸 (직접 고른 값은 자동 선택으로 덮어쓰지 않아요)
const formTouched = { subject: false, period: false, type: false };
// 일정 창에서 적는 중인 시험 시간표: { 날짜: { 교시: 과목 } } (저장할 때 일정에 넣어요)
let formExamSlots = {};
let renderedTodayKey = ''; // 마지막으로 달력을 그린 날 (자정이 지나면 다시 그리기 위해 기억)
let openDayKey = null; // 일정 목록 창에 보이는 날짜
let editingId = null; // 수정 중인 일정의 id (새 일정이면 null)
let editingSubjectName = null; // 수정 중인 과목 이름 (새 과목이면 null)
// 하루 일정 창에서 펼쳐 둔 메모의 일정 id (창을 닫으면 다시 모두 접혀요)
const expandedMemoIds = new Set();
// 되돌릴 수 있는 가장 최근 삭제: { entries: [{ event: 삭제 직전 일정의 복사본, index: 목록에서의 자리 }], timer }
let pendingUndo = null;
// 되돌리기 알림이 내려가는 중일 때의 애니메이션과 타이머 (그사이 또 삭제하면 취소하려고 기억해요)
let undoToastExit = null;

// 날짜 칸 하나에 보여 줄 최대 줄 수 (넘치면 마지막 줄을 '+N개'로 표시)
const MAX_EVENTS_PER_CELL = 3;

// 자주 쓰는 화면 요소를 미리 찾아 둡니다.
const els = {
  grid: document.getElementById('calendarGrid'),
  yearInput: document.getElementById('yearInput'),
  monthInput: document.getElementById('monthInput'),
  prev: document.getElementById('prevMonth'),
  next: document.getElementById('nextMonth'),
  today: document.getElementById('todayBtn'),
  theme: document.getElementById('themeToggle'),
  now: document.getElementById('now'),
  todayDate: document.getElementById('todayDate'),
  clock: document.getElementById('clock'),
  clockHM: document.getElementById('clockHM'),
  clockSec: document.getElementById('clockSec'),
  ddayList: document.getElementById('ddayList'),
  ddayEmpty: document.getElementById('ddayEmpty'),
  exportBtn: document.getElementById('exportBtn'),
  importBtn: document.getElementById('importBtn'),
  importFile: document.getElementById('importFile'),
  // 백업 코드 (복사 / 붙여넣기 버튼과 창)
  copyCodeBtn: document.getElementById('copyCodeBtn'),
  pasteCodeBtn: document.getElementById('pasteCodeBtn'),
  codeDialog: document.getElementById('codeDialog'),
  codeForm: document.getElementById('codeForm'),
  codeDialogTitle: document.getElementById('codeDialogTitle'),
  codeDialogHint: document.getElementById('codeDialogHint'),
  codeText: document.getElementById('codeText'),
  codeError: document.getElementById('codeError'),
  codeCancel: document.getElementById('codeCancel'),
  codeSubmit: document.getElementById('codeSubmit'),
  infoToast: document.getElementById('infoToast'),
  legendTypes: document.getElementById('legendTypes'),
  legendSubjects: document.getElementById('legendSubjects'),
  subjectEmpty: document.getElementById('subjectEmpty'),
  addSubject: document.getElementById('addSubjectBtn'),
  // 시간표
  timetablePanel: document.getElementById('timetablePanel'),
  timetableTable: document.getElementById('timetableTable'),
  timetableEmpty: document.getElementById('timetableEmpty'),
  timetableHint: document.getElementById('timetableHint'),
  timetableEdit: document.getElementById('timetableEdit'),
  timetableClear: document.getElementById('timetableClear'),
  timetableRegister: document.getElementById('timetableRegister'),
  // 시간표 칸의 작은 선택 창
  ttPicker: document.getElementById('ttPicker'),
  ttPickerTitle: document.getElementById('ttPickerTitle'),
  ttPickerList: document.getElementById('ttPickerList'),
  ttPickerAddToggle: document.getElementById('ttPickerAddToggle'),
  ttPickerAddForm: document.getElementById('ttPickerAddForm'),
  ttPickerAddName: document.getElementById('ttPickerAddName'),
  ttPickerError: document.getElementById('ttPickerError'),
  ttPickerClear: document.getElementById('ttPickerClear'),
  // 과목 추가/수정 창
  subjectDialog: document.getElementById('subjectDialog'),
  subjectForm: document.getElementById('subjectForm'),
  subjectDialogTitle: document.getElementById('subjectDialogTitle'),
  subjectName: document.getElementById('subjectName'),
  subjectColor: document.getElementById('subjectColor'),
  subjectColorOptions: document.getElementById('subjectColorOptions'),
  subjectError: document.getElementById('subjectError'),
  subjectDelete: document.getElementById('subjectDelete'),
  subjectCancel: document.getElementById('subjectCancel'),
  // 일정 목록 창
  dayDialog: document.getElementById('dayDialog'),
  dayTitle: document.getElementById('dayDialogTitle'),
  dayHoliday: document.getElementById('dayDialogHoliday'),
  dayClose: document.getElementById('dayDialogClose'),
  dayPrev: document.getElementById('dayPrev'),
  dayNext: document.getElementById('dayNext'),
  dayRangeList: document.getElementById('dayRangeList'),
  dayList: document.getElementById('dayEventList'),
  dayEmpty: document.getElementById('dayEmpty'),
  addEvent: document.getElementById('addEventBtn'),
  pasteEvent: document.getElementById('pasteEventBtn'),
  // 일정 검색 창
  searchBtn: document.getElementById('searchBtn'),
  searchDialog: document.getElementById('searchDialog'),
  searchClose: document.getElementById('searchClose'),
  searchInput: document.getElementById('searchInput'),
  searchSubjects: document.getElementById('searchSubjects'),
  searchCount: document.getElementById('searchCount'),
  searchResults: document.getElementById('searchResults'),
  searchEmpty: document.getElementById('searchEmpty'),
  // 단축키 안내 창
  shortcutDialog: document.getElementById('shortcutDialog'),
  shortcutClose: document.getElementById('shortcutClose'),
  // 일정 추가/수정 창
  eventDialog: document.getElementById('eventDialog'),
  eventForm: document.getElementById('eventForm'),
  eventDialogTitle: document.getElementById('eventDialogTitle'),
  formDate: document.getElementById('eventDate'),
  formDateLabel: document.getElementById('eventDateLabel'),
  formRangeToggle: document.getElementById('eventRangeToggle'),
  formEndField: document.getElementById('eventEndField'),
  formEndDate: document.getElementById('eventEndDate'),
  formPeriodNote: document.getElementById('eventPeriodNote'),
  formRangeField: document.getElementById('eventRangeField'),
  examScheduleField: document.getElementById('examScheduleField'),
  examScheduleRows: document.getElementById('examScheduleRows'),
  formTypeOptions: document.getElementById('eventTypeOptions'),
  formSubjectField: document.getElementById('subjectField'),
  formSubject: document.getElementById('eventSubject'),
  formPeriodField: document.getElementById('periodField'),
  formPeriod: document.getElementById('eventPeriod'),
  formTitle: document.getElementById('eventTitle'),
  formTitleField: document.getElementById('eventTitleField'),
  formTitleChoice: document.getElementById('eventTitleChoice'),
  formTitleChoiceField: document.getElementById('eventTitleChoiceField'),
  formMemo: document.getElementById('eventMemo'),
  formError: document.getElementById('formError'),
  formCancel: document.getElementById('eventCancel'),
  // 삭제 되돌리기 알림
  undoToast: document.getElementById('undoToast'),
  undoBtn: document.getElementById('undoBtn'),
};

// ---------------------------------------------------------
// 5. 달력 그리기
// ---------------------------------------------------------

// 메모가 있는 일정에 붙는 작은 연필 아이콘 (색은 글자색을 따라감)
const MEMO_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/>' +
  '<path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

// 달력 칸 안에 들어갈 일정 한 줄을 만듭니다.
//   모의고사·학교 행사: 색칠된 막대 안에 이름
//   수행평가: 과목 색으로 칠한 끝이 둥근 막대 안에 [교시 숫자] 이름 (기간 수행평가 띠와 같은 모양,
//             공간을 아끼려고 과목 이름은 빼요) / 기타: [모양] 이름
//   메모가 있으면 오른쪽 끝에 작은 연필 아이콘 (메모 내용은 달력에 보여 주지 않아요)
function createEventChip(event) {
  const type = getEventType(event.type);
  const color = getEventColor(event);

  const chip = document.createElement('div');
  chip.className = `event-chip shape-${type.shape}`;
  chip.style.setProperty('--event-color', color);
  chip.title = describeEvent(event);

  if (type.shape === 'bar') {
    chip.style.color = getBarTextColor(color);
  } else if (type.shape === 'circle') {
    // 수행평가: 끝이 둥근 과목 색 막대. 교시 숫자 동그라미는 막대와 같은 색이라 숫자만 보여요.
    chip.className = 'event-chip shape-pill';
    chip.style.color = getBarTextColor(color);
    const number = getMarkerNumber(event);
    if (number) chip.appendChild(createMarker('circle', color, number));
    else chip.classList.add('no-number');
  } else {
    // 교시가 있는 수행평가: 과목 색 동그라미 안에 교시 숫자 (예: ⑤ 문학 발표)
    chip.appendChild(createMarker(type.shape, color, getMarkerNumber(event)));
  }

  chip.appendChild(createEventText(event));
  if (event.memo) chip.appendChild(createMemoIcon());
  return chip;
}

// 일정 이름 글자: 과목 이름 (과목을 숨기는 종류는 이름만)
// 이름을 비워 둔 일정: 과목이 있으면 과목 이름, 없으면 종류 이름을 적어요.
function createEventText(event) {
  const type = getEventType(event.type);
  const text = document.createElement('span');
  text.className = 'event-text';
  const hasSubject = type.useSubject && event.subject;
  if (hasSubject && !type.hideSubjectInCalendar) {
    const subject = document.createElement('b');
    subject.textContent = event.subject;
    text.append(subject);
    if (event.title) text.append(' ', event.title);
  } else {
    text.append(event.title || (hasSubject ? event.subject : type.label));
  }
  return text;
}

function createMemoIcon() {
  const icon = document.createElement('span');
  icon.className = 'event-memo-icon';
  icon.innerHTML = MEMO_ICON;
  return icon;
}

// 정기고사 시험 막대: 과목 색으로 진하게 칠하고 과목 이름만 적어요. (줄 위치가 곧 교시예요)
// 두꺼운 정기고사 남색 막대 위에 얹혀서, 둘레로 남색이 조금씩 보여요.
function createExamBar(bar) {
  const color = getSubjectColor(bar.subject);
  const element = document.createElement('div');
  element.className = 'event-chip exam-bar';
  element.style.setProperty('--event-color', color);
  element.style.color = getBarTextColor(color);
  element.title = `${bar.event.title} · ${bar.period}교시 · ${bar.subject}`;
  const text = document.createElement('span');
  text.className = 'event-text';
  text.textContent = bar.subject;
  element.appendChild(text);
  return element;
}

// 일정 모양에 따른 띠 모양: 막대·원은 진하게 칠한 띠, 테두리 원은 테두리 띠
// (수행평가(원)는 2026-12-08부터 하루 수행평가와 같은 진한 과목 색이에요)
const BAND_STYLES = { bar: 'solid', square: 'solid', circle: 'solid', ring: 'outline' };

// 기간 일정의 띠 한 조각 만들기 (fromCol~toCol: 이 주에서 차지하는 칸 번호 0~6)
//   실제 시작일·종료일 쪽만 모서리가 둥글고, 주가 바뀌어 끊긴 쪽은 각져 있어요.
//   수행평가 띠는 끝이 완전히 둥근 알약 모양이에요. (수행평가 = 둥근 모양)
// shownRows: 이 조각이 실제로 차지하는 줄 수 (정기고사 막대가 '+N개' 때문에 그날만 얇아질 때)
function createBand(event, weekKeys, fromCol, toCol, shownRows) {
  const color = getEventColor(event);
  const type = getEventType(event.type);
  const style = BAND_STYLES[type.shape] || 'solid';

  const band = document.createElement('div');
  band.className = `event-chip band band-${style}`;
  if (type.shape === 'circle') band.classList.add('band-pill');
  if (type.examSchedule) band.classList.add('band-exam'); // 정기고사 띠
  band.style.setProperty('--event-color', color);
  band.title = describeEvent(event);
  if (weekKeys[fromCol] === event.date) band.classList.add('round-start');
  if (weekKeys[toCol] === event.endDate) band.classList.add('round-end');
  if (style === 'solid') band.style.color = getBarTextColor(color);

  if (type.examSchedule) {
    // 정기고사: 달력에는 이름(과 메모 아이콘)을 적지 않아요. (사용자 요청)
    // 이름은 마우스 설명, 하루 일정 창, D-day 목록, 검색에서 볼 수 있어요.
    // 시험 시간표가 있으면 시험 교시 수만큼 두꺼운 남색 막대이고, 과목 막대는 그 위에 따로 얹어요.
    // 글자가 없어도 높이가 줄어들지 않게, 한 줄 높이의 빈 칸을 줄 수만큼 넣어요.
    const rows = getExamRowCount(event);
    if (rows > 0) band.classList.add('band-exam-rows');
    for (let row = 0; row < (shownRows || Math.max(1, rows)); row++) {
      const spacer = document.createElement('span');
      spacer.className = 'band-exam-spacer';
      spacer.textContent = ' ';
      band.appendChild(spacer);
    }
    return band;
  } else if (usesDailyPeriods(event)) {
    // 수행평가: 그 과목 수업이 있는 날마다 칸 왼쪽에 교시 숫자 동그라미(하루 수행평가와 같은 모양)와
    // 일정 이름을 적어요. 그래서 이름이 여러 번 나올 수 있어요.
    // 띠 안의 칸은 날짜 칸과 폭이 똑같아서, 숫자가 다른 주 같은 요일의 하루 수행평가 숫자와 같은 열에 와요.
    band.classList.add('band-daily');
    band.style.gridTemplateColumns = `repeat(${toCol - fromCol + 1}, minmax(0, 1fr))`;
    const slots = [];
    for (let col = fromCol; col <= toCol; col++) {
      const slot = document.createElement('span');
      slot.className = 'band-slot';
      const periods = getTimetablePeriods(event.subject, weekKeys[col]);
      periods.forEach((period) => slot.append(createMarker('circle', color, period)));
      if (periods.length > 0) slot.append(createBandName(event));
      if (col === toCol) slot.classList.add('band-slot-last');
      slots.push(slot);
      band.appendChild(slot);
    }
    // 이 조각에 수업이 있는 날이 하나도 없으면(주말뿐인 조각 등) 첫 칸에 이름만 적어요.
    if (!slots.some((slot) => slot.childElementCount > 0)) slots[0].append(createBandName(event));
  } else {
    band.appendChild(createEventText(event));
  }
  if (event.memo) band.appendChild(createMemoIcon());
  return band;
}

// 수행평가 띠의 일정 이름 (그 칸 폭에서 잘려요)
function createBandName(event) {
  const name = document.createElement('span');
  name.className = 'event-text';
  name.textContent = event.title || event.subject || getEventType(event.type).label; // 이름을 비워 두면 과목 이름
  return name;
}

// 달력 한 주의 일정 자리를 정해서 주(week) 칸에 넣어요.
//   - 기간 일정을 먼저 윗줄부터 놓아요. 주 안에서는 같은 줄을 유지해요.
//   - 하루 일정은 그날 비어 있는 줄을 위에서부터 채워요.
//   - 그날 일정이 3개를 넘으면 셋째 줄은 '+N개'이고, 그 줄을 지나던 띠는 그날만 끊겨요.
//   - 시험 시간표가 있는 정기고사는 '시험이 있는 가장 늦은 교시'만큼 두꺼운 남색 막대로 맨 위 줄부터 그려요.
//   - 정기고사 시험이 적힌 날은 그 막대 위에 과목 막대를 얹어요. (1교시 = 첫째 줄 …)
//     시험이 없는 교시 줄은 남색만 보이고, 다른 일정은 모두 날짜 숫자 옆 '+N개'로 묶어요.
function placeWeekEvents(week, weekKeys, todayKey) {
  const first = weekKeys[0];
  const last = weekKeys[6];
  const bands = events
    .filter((ev) => isRangeEvent(ev) && ev.date <= last && ev.endDate >= first)
    .map((event) => {
      // examRows: 시험 시간표가 있는 정기고사면 남색 막대의 두께(줄 수), 아니면 0
      const examRows = getEventType(event.type).examSchedule ? getExamRowCount(event) : 0;
      return {
        event,
        fromCol: event.date < first ? 0 : weekKeys.indexOf(event.date),
        toCol: event.endDate > last ? 6 : weekKeys.indexOf(event.endDate),
        lane: 0,
        examRows,
        size: Math.max(1, examRows), // 차지하는 줄 수
      };
    })
    // 두꺼운 정기고사 막대가 맨 위 줄부터 자리를 잡아야 1교시 = 첫째 줄이 맞아요.
    .sort((a, b) => (b.examRows > 0) - (a.examRows > 0) || compareRangeEvents(a.event, b.event));

  // 기간 일정의 줄 정하기: 겹치지 않는 가장 위쪽 줄 (두꺼운 막대는 그 두께만큼 비어 있어야 해요)
  const laneUsed = []; // laneUsed[줄][칸] = true
  bands.forEach((band) => {
    let lane = 0;
    const isFree = (l) => {
      for (let row = l; row < l + band.size; row++) {
        for (let col = band.fromCol; col <= band.toCol; col++) {
          if (laneUsed[row] && laneUsed[row][col]) return false;
        }
      }
      return true;
    };
    while (!isFree(lane)) lane++;
    for (let row = lane; row < lane + band.size; row++) {
      if (!laneUsed[row]) laneUsed[row] = [];
      for (let col = band.fromCol; col <= band.toCol; col++) laneUsed[row][col] = true;
    }
    band.lane = lane;
  });

  // 시험 날에도 보이는 띠: 맨 위 줄에 자리 잡은 두꺼운 정기고사 막대
  const showsOnExamDay = (band) => band.examRows > 0 && band.lane === 0;

  const place = (element, col, span, lane, rows = 1) => {
    element.classList.add('week-item');
    element.setAttribute('aria-hidden', 'true'); // 내용은 날짜 칸의 설명에 들어 있어요
    element.style.gridColumn = `${col + 1} / span ${span}`;
    element.style.gridRow = `${lane + 2} / span ${rows}`; // 1번 줄은 날짜 숫자 자리
    week.appendChild(element);
  };

  // 날마다 몇 줄까지 쓸 수 있는지 정하고 하루 일정을 놓아요.
  const dayCells = week.querySelectorAll('.day');
  const examDays = []; // examDays[칸] = 그날 시험이 적혀 있는지
  const dayLimits = weekKeys.map((key, col) => {
    const bandsHere = bands.filter((b) => b.fromCol <= col && col <= b.toCol);
    const singles = getSingleEventsOn(key);
    const total = bandsHere.length + singles.length;

    // 정기고사 시험이 적힌 날: 두꺼운 정기고사 막대 말고는 띠와 하루 일정을 줄에 놓지 않아요. (limit 0)
    const { bars, hidden } = getExamBarsOn(key);
    if (bars.length > 0) {
      examDays[col] = true;
      const isDim = key < todayKey || parseDateKey(key).getMonth() !== state.month;
      const lastPeriod = bars[bars.length - 1].period;
      for (let period = 1; period <= lastPeriod; period++) {
        const bar = bars.find((b) => b.period === period);
        let element;
        if (bar) {
          element = createExamBar(bar);
          if (isDim) element.classList.add('dim');
        } else {
          // 시험이 없는 교시: 줄 높이만 차지하는 빈 자리 (그래야 3교시가 셋째 줄에 있어요)
          element = document.createElement('div');
          element.className = 'event-chip exam-gap';
          element.textContent = ' ';
        }
        place(element, col, 1, period - 1);
      }
      // 시험이 적힌 정기고사 일정과 보이는 남색 막대는 '+N개'에서 빼요.
      const others = hidden + singles.length + bandsHere.filter(
        (b) => !showsOnExamDay(b) && !(b.event.examSlots && b.event.examSlots[key])
      ).length;
      if (others > 0) {
        const more = document.createElement('span');
        more.className = 'more-events';
        more.textContent = `+${others}개`;
        dayCells[col].querySelector('.day-top').appendChild(more);
      }
      return 0;
    }

    // 두꺼운 정기고사 막대는 두께만큼 줄을 차지해요.
    const lanesNeeded = bandsHere.reduce((sum, b) => sum + b.size, 0) + singles.length;
    const overflow = lanesNeeded > MAX_EVENTS_PER_CELL || bandsHere.some((b) => b.lane + b.size > MAX_EVENTS_PER_CELL);
    const limit = overflow ? MAX_EVENTS_PER_CELL - 1 : MAX_EVENTS_PER_CELL;

    const usedLanes = [];
    let shown = 0;
    bandsHere.forEach((b) => {
      if (b.lane >= limit) return;
      shown++;
      for (let row = b.lane; row < Math.min(b.lane + b.size, limit); row++) usedLanes.push(row);
    });
    let lane = 0;
    singles.forEach((ev) => {
      while (usedLanes.includes(lane)) lane++;
      if (lane >= limit) return;
      const chip = createEventChip(ev);
      if (key < todayKey || parseDateKey(key).getMonth() !== state.month) chip.classList.add('dim');
      place(chip, col, 1, lane);
      usedLanes.push(lane);
      shown++;
    });

    if (overflow) {
      const more = document.createElement('div');
      more.className = 'more-events';
      more.textContent = `+${total - shown}개`;
      place(more, col, 1, MAX_EVENTS_PER_CELL - 1);
    }
    return limit;
  });

  // 그 칸에서 띠가 보이는 줄 수 (0이면 안 보임)
  //   시험 날에는 두꺼운 정기고사 막대만 보이고, 다른 날에는 '+N개' 줄 앞까지만 보여요.
  const getBandRows = (band, col) => {
    if (col > band.toCol) return 0;
    if (examDays[col]) return showsOnExamDay(band) ? band.size : 0;
    if (band.lane >= dayLimits[col]) return 0;
    return Math.min(band.size, dayLimits[col] - band.lane);
  };

  // 띠 그리기: 보이지 않는 날이나 두께가 달라지는 날에서 조각을 나눠요.
  bands.forEach((band) => {
    let runStart = null;
    let runRows = 0;
    for (let col = band.fromCol; col <= band.toCol + 1; col++) {
      const rows = getBandRows(band, col);
      if (runStart !== null && rows !== runRows) {
        const element = createBand(band.event, weekKeys, runStart, col - 1, runRows);
        if (band.event.endDate < todayKey) element.classList.add('dim'); // 기간이 다 끝난 일정만 흐리게
        place(element, runStart, col - runStart, band.lane, runRows);
        runStart = null;
      }
      if (rows > 0 && runStart === null) {
        runStart = col;
        runRows = rows;
      }
    }
  });
}

function renderCalendar() {
  const { year, month } = state;
  const todayKey = getTodayKey();
  renderedTodayKey = todayKey;

  // 연도·월 입력칸에 지금 보고 있는 달을 넣어 둡니다. (화면에는 사람 기준 1~12월)
  els.yearInput.value = year;
  els.monthInput.value = month + 1;

  // 이번 달 1일이 무슨 요일인지 (0 = 일요일 ... 6 = 토요일)
  const firstWeekday = new Date(year, month, 1).getDay();
  // 이번 달의 마지막 날짜 (다음 달 0일 = 이번 달 마지막 날)
  const lastDate = new Date(year, month + 1, 0).getDate();
  // 필요한 주(줄) 수만큼만 칸을 만듭니다. (4~6주)
  const totalCells = Math.ceil((firstWeekday + lastDate) / 7) * 7;

  // 칸을 하나씩 만든 뒤 한 번에 화면에 넣어야 빠릅니다.
  const fragment = document.createDocumentFragment();
  let week = null; // 지금 채우는 주
  let weekKeys = []; // 그 주의 날짜들

  for (let i = 0; i < totalCells; i++) {
    // 첫 칸은 1일보다 firstWeekday만큼 앞선 날짜(지난달 날짜)부터 시작합니다.
    // new Date는 0일, -1일, 32일 같은 값도 알아서 앞뒤 달로 넘겨 줍니다.
    const date = new Date(year, month, 1 - firstWeekday + i);
    const key = toDateKey(date);
    const weekday = date.getDay();
    const holidayNames = holidayMap[key]; // 공휴일이 아니면 undefined
    const dayEvents = getEventsOn(key);

    // 일요일마다 새로운 주를 시작해요. 일정 띠가 칸을 넘어 이어지도록 주 단위로 묶어요.
    if (weekday === 0) {
      week = document.createElement('div');
      week.className = 'week';
      weekKeys = [];
      fragment.appendChild(week);
    }
    weekKeys.push(key);

    const cell = document.createElement('div');
    cell.className = 'day';
    cell.dataset.date = key;
    cell.style.gridColumn = String(weekday + 1);
    // 키보드(Tab → Enter)로도 날짜를 누를 수 있게
    cell.tabIndex = 0;
    cell.setAttribute('role', 'button');

    if (weekday === 0) cell.classList.add('sun');
    if (weekday === 6) cell.classList.add('sat');
    if (holidayNames) cell.classList.add('holiday'); // 공휴일은 일요일처럼 빨간색
    if (date.getMonth() !== month) cell.classList.add('other-month');
    if (key < todayKey) cell.classList.add('past');
    if (key === todayKey) cell.classList.add('today');

    // 칸 맨 윗줄: [날짜 숫자] [공휴일 이름]
    const top = document.createElement('div');
    top.className = 'day-top';

    const number = document.createElement('span');
    number.className = 'day-number';
    number.textContent = date.getDate();
    top.appendChild(number);

    // 공휴일 이름은 날짜 오른쪽에 작게 (두 개면 "추석 · 개천절"처럼 이어서 표시)
    if (holidayNames) {
      const holidayText = holidayNames.join(' · ');
      const name = document.createElement('span');
      name.className = 'holiday-name';
      name.textContent = holidayText;
      name.title = holidayText; // 칸이 좁아 잘려도 마우스를 올리면 전체 이름이 보여요
      top.appendChild(name);
    }
    cell.appendChild(top);

    // 화면 읽기 프로그램을 위한 설명 (예: "10월 29일 목요일, 오늘, 일정 2개")
    let label = `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAY_NAMES[weekday]}요일`;
    if (holidayNames) label += `, ${holidayNames.join(', ')}`;
    if (key === todayKey) label += ', 오늘';
    if (dayEvents.length > 0) label += `, 일정 ${dayEvents.length}개`;
    const examBars = getExamBarsOn(key).bars;
    if (examBars.length > 0) label += `, 시험 ${examBars.map((b) => `${b.period}교시 ${b.subject}`).join(', ')}`;
    cell.setAttribute('aria-label', label);

    week.appendChild(cell);
    // 토요일까지 칸을 다 만들면 그 주의 일정을 놓아요.
    if (weekday === 6) placeWeekEvents(week, weekKeys, todayKey);
  }

  els.grid.replaceChildren(fragment);
}

// ---------------------------------------------------------
// 5-1. 달력에서 끌어서 기간 고르기
//    컴퓨터: 날짜를 누른 채 끌면 지나간 날짜가 칠해지고, 놓으면 일정 추가 창이 떠요.
//    휴대폰: 끌면 화면이 스크롤되니, 약 0.4초 길게 누른 뒤에 끌어요.
//    움직이지 않고 누르면 지금처럼 하루 일정 창이 열려요. Esc를 누르면 취소돼요.
// ---------------------------------------------------------
const LONG_PRESS_MS = 400;
const LONG_PRESS_MOVE_LIMIT = 10; // 길게 누르는 중 이만큼 움직이면 스크롤로 보고 취소 (px)
let rangeDrag = null; // 끌기 상태: { startKey, endKey, active, isTouch, startX, startY, timer }
let rangeDragJustEnded = false; // 끌기를 끝낸 순간의 클릭이 '날짜 누르기'로 오해되지 않도록

// 화면의 한 점에 있는 날짜 칸 찾기 (일정 띠 위를 눌러도 그 아래 날짜를 찾아요)
function getDayCellAt(x, y) {
  const element = document.elementFromPoint(x, y);
  const week = element && element.closest('.week');
  if (!week) return null;
  const rect = week.getBoundingClientRect();
  const col = Math.max(0, Math.min(6, Math.floor(((x - rect.left) / rect.width) * 7)));
  return week.querySelectorAll('.day')[col];
}

// 고른 범위의 칸을 칠해요. (거꾸로 끌어도 되도록 앞뒤를 맞춰요)
function paintRangeDrag() {
  const start = rangeDrag.startKey < rangeDrag.endKey ? rangeDrag.startKey : rangeDrag.endKey;
  const end = rangeDrag.startKey < rangeDrag.endKey ? rangeDrag.endKey : rangeDrag.startKey;
  els.grid.querySelectorAll('.day').forEach((cell) => {
    const key = cell.dataset.date;
    cell.classList.toggle('selecting', rangeDrag.active && start <= key && key <= end);
  });
}

function handleRangeDragStart(e) {
  if (e.button !== 0) return;
  const cell = getDayCellAt(e.clientX, e.clientY);
  if (!cell) return;
  rangeDrag = {
    startKey: cell.dataset.date,
    endKey: cell.dataset.date,
    active: false,
    isTouch: e.pointerType === 'touch',
    startX: e.clientX,
    startY: e.clientY,
    timer: null,
  };
  if (rangeDrag.isTouch) {
    rangeDrag.timer = setTimeout(() => {
      rangeDrag.active = true;
      paintRangeDrag();
    }, LONG_PRESS_MS);
  }
  document.addEventListener('pointermove', handleRangeDragMove);
  document.addEventListener('pointerup', handleRangeDragEnd);
  document.addEventListener('pointercancel', cancelRangeDrag);
  document.addEventListener('keydown', handleRangeDragKey);
}

function handleRangeDragMove(e) {
  // 휴대폰에서 길게 누르기 전에 움직이면 스크롤하려는 것이니 끌기를 취소해요.
  if (rangeDrag.isTouch && !rangeDrag.active) {
    const moved = Math.hypot(e.clientX - rangeDrag.startX, e.clientY - rangeDrag.startY);
    if (moved > LONG_PRESS_MOVE_LIMIT) cancelRangeDrag();
    return;
  }
  const cell = getDayCellAt(e.clientX, e.clientY);
  if (!cell) return;
  rangeDrag.endKey = cell.dataset.date;
  if (rangeDrag.endKey !== rangeDrag.startKey) rangeDrag.active = true;
  if (rangeDrag.active) paintRangeDrag();
}

function stopRangeDrag() {
  clearTimeout(rangeDrag.timer);
  const finished = rangeDrag;
  rangeDrag.active = false;
  paintRangeDrag();
  rangeDrag = null;
  document.removeEventListener('pointermove', handleRangeDragMove);
  document.removeEventListener('pointerup', handleRangeDragEnd);
  document.removeEventListener('pointercancel', cancelRangeDrag);
  document.removeEventListener('keydown', handleRangeDragKey);
  return finished;
}

function cancelRangeDrag() {
  stopRangeDrag();
}

function handleRangeDragKey(e) {
  if (e.key === 'Escape') {
    const wasActive = rangeDrag.active;
    stopRangeDrag();
    if (wasActive) suppressNextDayClick();
  }
}

// 끌기를 끝낸 뒤 바로 따라오는 클릭은 무시해요.
function suppressNextDayClick() {
  rangeDragJustEnded = true;
  setTimeout(() => (rangeDragJustEnded = false), 0);
}

function handleRangeDragEnd() {
  const wasActive = rangeDrag.active;
  const { startKey, endKey } = stopRangeDrag();
  if (!wasActive) return; // 그냥 누른 것: 클릭으로 처리돼서 하루 일정 창이 열려요
  suppressNextDayClick();
  if (startKey === endKey) return; // 제자리로 돌아왔거나 길게 누르기만 하면 아무것도 하지 않아요
  const start = startKey < endKey ? startKey : endKey;
  const end = startKey < endKey ? endKey : startKey;
  openEventForm(null, { start, end });
}

// ---------------------------------------------------------
// 6. 범례 그리기 (일정 종류는 config.js, 과목은 저장된 과목 목록으로 자동 생성)
// ---------------------------------------------------------
function renderLegend() {
  // 일정 종류: 모양 + 이름
  els.legendTypes.replaceChildren(
    ...EVENT_TYPES.map((type) => {
      const li = document.createElement('li');
      // 과목 색을 쓰는 종류는 과목마다 색이 달라서 범례에서는 회색으로 모양만 보여 줍니다.
      const color = type.useSubject ? 'var(--text-muted)' : type.color;
      const label = document.createElement('span');
      label.textContent = type.label;
      li.append(createMarker(getLegendShape(type), color), label);
      return li;
    })
  );

  // 과목: [⋮⋮ 손잡이] [큰 동그라미(과목 색)] [과목 이름] [수정]
  els.subjectEmpty.hidden = subjects.length > 0;
  els.legendSubjects.replaceChildren(
    ...subjects.map((subject) => {
      const li = document.createElement('li');
      li.className = 'subject-row';
      li.dataset.key = subject.name; // 끌어서 순서 바꿀 때 쓰는 이름표

      const label = document.createElement('span');
      label.className = 'subject-name';
      label.textContent = subject.name;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'small-btn subject-edit';
      editBtn.textContent = '수정';
      editBtn.setAttribute('aria-label', `${subject.name} 수정`);
      editBtn.addEventListener('click', () => openSubjectForm(subject));

      li.append(createDragHandle(subject.name), createMarker('dot', subject.color), label, editBtn);
      return li;
    })
  );
}

// 과목 목록에서 끌어서 순서를 바꿨을 때: 새 순서대로 저장
function reorderSubjects(names) {
  subjects = names.map((name) => subjects.find((s) => s.name === name));
  saveSubjects();
  renderLegend();
}

// ---------------------------------------------------------
// 6-0. 과목 추가/수정/삭제 창
// ---------------------------------------------------------

// 색 견본 버튼 만들기 (config.js의 SUBJECT_COLOR_PRESETS)
function buildColorOptions() {
  els.subjectColorOptions.replaceChildren(
    ...SUBJECT_COLOR_PRESETS.map((color) => {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'color-swatch';
      swatch.dataset.color = color;
      swatch.style.setProperty('--swatch', color);
      swatch.setAttribute('aria-label', `색 ${color}`);
      swatch.addEventListener('click', () => {
        els.subjectColor.value = color;
        updateColorSelection();
      });
      return swatch;
    })
  );
}

// 지금 고른 색과 같은 견본에 표시(테두리)를 해 줘요.
function updateColorSelection() {
  const current = els.subjectColor.value.toLowerCase();
  els.subjectColorOptions.querySelectorAll('.color-swatch').forEach((swatch) => {
    swatch.setAttribute('aria-pressed', swatch.dataset.color === current ? 'true' : 'false');
  });
}

// subject가 있으면 수정, 없으면 새 과목 추가
function openSubjectForm(subject) {
  editingSubjectName = subject ? subject.name : null;
  els.subjectDialogTitle.textContent = subject ? '과목 수정' : '과목 추가';
  els.subjectError.textContent = '';
  els.subjectName.value = subject ? subject.name : '';
  els.subjectDelete.hidden = !subject; // 삭제 버튼은 수정할 때만

  // 새 과목은 아직 아무 과목도 쓰지 않는 색으로 미리 골라 둬요.
  const usedColors = subjects.map((s) => s.color);
  const freeColor = SUBJECT_COLOR_PRESETS.find((c) => !usedColors.includes(c)) || SUBJECT_COLOR_PRESETS[0];
  els.subjectColor.value = subject ? subject.color : freeColor;
  updateColorSelection();

  els.subjectDialog.showModal();
  els.subjectName.focus();
}

// 과목 표시가 바뀌면 다시 그려야 하는 곳들
function refreshAfterSubjectChange() {
  renderLegend();
  renderCalendar();
  renderDdayList();
  renderTimetable();
  if (els.dayDialog.open) renderDayDialog();
}

function handleSubjectSubmit(e) {
  e.preventDefault();
  const name = els.subjectName.value.trim();
  const color = els.subjectColor.value.toLowerCase();

  let error = '';
  if (!name) error = '과목 이름을 입력해 주세요.';
  else if (subjects.some((s) => s.name === name && s.name !== editingSubjectName)) {
    error = `'${name}' 과목이 이미 있어요.`;
  }
  if (error) {
    els.subjectError.textContent = error;
    return;
  }

  if (editingSubjectName) {
    const target = subjects.find((s) => s.name === editingSubjectName);
    // 이름을 바꾸면 그 과목으로 저장된 일정들의 과목 이름도 같이 바꿔 줘요.
    if (name !== editingSubjectName) {
      events.forEach((ev) => renameSubjectInEvent(ev, editingSubjectName, name));
      saveEvents();
      // 되돌리기를 기다리는 일정의 과목 이름도 같이 바꿔요.
      if (pendingUndo) {
        pendingUndo.entries.forEach((entry) => renameSubjectInEvent(entry.event, editingSubjectName, name));
      }
      // 복사해 둔 일정의 과목 이름도 같이 바꿔요.
      if (copiedEvent) renameSubjectInEvent(copiedEvent, editingSubjectName, name);
      // 검색 창에서 켜 둔 과목이면 새 이름으로 계속 켜 둬요.
      if (searchSelectedSubjects.delete(editingSubjectName)) searchSelectedSubjects.add(name);
      // 시간표의 그 과목도 같이 바꿔요. (직접 추가한 이름은 이름이 같아도 그대로)
      getSubjectCellKeys(editingSubjectName).forEach((key) => {
        timetable.cells[key].name = name;
      });
      saveTimetable();
    }
    Object.assign(target, { name, color });
  } else {
    subjects.push({ name, color });
  }
  saveSubjects();
  els.subjectDialog.close();
  refreshAfterSubjectChange();
}

function deleteSubject() {
  const name = editingSubjectName;
  const count = events.filter((ev) => ev.subject === name).length;
  let message = `'${name}' 과목을 삭제할까요?`;
  if (count > 0) message += `\n\n이 과목의 일정 ${count}개는 지워지지 않고 회색으로 표시돼요.`;
  let examCount = 0;
  events.forEach((ev) => {
    Object.values(ev.examSlots || {}).forEach((slots) => {
      examCount += Object.values(slots).filter((subject) => subject === name).length;
    });
  });
  if (examCount > 0) message += `\n\n시험 시간표의 이 과목 ${examCount}칸도 지워지지 않고 회색으로 표시돼요.`;
  const cellKeys = getSubjectCellKeys(name);
  if (cellKeys.length > 0) message += `\n\n시간표에서 이 과목이 있는 ${cellKeys.length}칸은 비워져요.`;
  if (!confirm(message)) return;

  subjects = subjects.filter((s) => s.name !== name);
  saveSubjects();
  // 시간표의 그 과목 칸은 비워요. (직접 추가한 이름은 이름이 같아도 그대로)
  cellKeys.forEach((key) => delete timetable.cells[key]);
  saveTimetable();
  els.subjectDialog.close();
  refreshAfterSubjectChange();
}

// ---------------------------------------------------------
// 6-1. D-day 목록
//    일정에 dday: true 가 붙어 있으면 목록에 나옵니다.
//    ddayOrder에는 D-day로 설정한 시각을 넣어요. (날짜가 같은 일정끼리의 순서에 써요)
//    ddayPinned에는 상단 고정한 시각을 넣어요. (고정한 일정끼리는 먼저 고정한 순서)
//    지난 일정도 직접 해제할 때까지 목록에 남아 있어요.
// ---------------------------------------------------------
const DDAY_URGENT_DAYS = 7; // D-7(같은 요일 일주일 전)부터 D-DAY까지 빨간색

// D-day 목록 순서 (정렬 방법은 고를 수 없고 항상 이 순서예요)
//   1) 상단 고정한 일정: 먼저 고정한 순서 (날짜가 지나도 맨 위)
//   2) 아직 안 지난 일정: D-day까지 가까운 순서 (진행 중인 기간 일정은 D-DAY와 같은 자리)
//   3) 지난 일정: 맨 아래, 최근에 지난 것 먼저 (D+1 → D+3 → D+10)
//   같은 자리끼리는 D-day로 설정한 순서
function sortDdayEvents(list) {
  const rank = (ev) => {
    if (typeof ev.ddayPinned === 'number') return [0, ev.ddayPinned];
    const untilStart = getDaysUntil(ev.date);
    const untilEnd = isRangeEvent(ev) ? getDaysUntil(ev.endDate) : untilStart;
    if (untilEnd < 0) return [2, -untilEnd]; // 지난 날 수가 적을수록 위로
    return [1, Math.max(untilStart, 0)];
  };
  return list
    .map((ev) => ({ ev, key: rank(ev) }))
    .sort((a, b) =>
      a.key[0] - b.key[0] ||
      a.key[1] - b.key[1] ||
      (a.ev.ddayOrder || 0) - (b.ev.ddayOrder || 0))
    .map((item) => item.ev);
}

// D-day 표시와 색
//   시작 전: 시작일까지 남은 날 (D-5), D-7부터 빨강
//   기간 일정의 기간 중: '진행 중' (빨강) / 하루 일정의 당일: 'D-DAY' (빨강)
//   끝난 뒤: 종료일 기준 지난 날 (D+1), 회색
function getDdayStatus(event) {
  const untilStart = getDaysUntil(event.date);
  const untilEnd = isRangeEvent(event) ? getDaysUntil(event.endDate) : untilStart;
  if (untilEnd < 0) return { label: formatDday(untilEnd), state: 'passed' };
  if (isRangeEvent(event) && untilStart <= 0) return { label: '진행 중', state: 'urgent' };
  return { label: formatDday(untilStart), state: untilStart <= DDAY_URGENT_DAYS ? 'urgent' : '' };
}

function renderDdayList() {
  const list = sortDdayEvents(events.filter((ev) => ev.dday));
  els.ddayEmpty.hidden = list.length > 0;

  els.ddayList.replaceChildren(
    ...list.map((ev) => {
      const type = getEventType(ev.type);
      const status = getDdayStatus(ev);

      const li = document.createElement('li');
      li.className = 'dday-item';
      if (status.state) li.classList.add(status.state);
      const pinned = typeof ev.ddayPinned === 'number';

      // 누르면 그 날짜가 있는 달로 이동하는 버튼 (목록 한 줄 전체)
      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'dday-go';
      goBtn.title = '이 날짜로 이동';
      goBtn.addEventListener('click', () => goToDate(ev.date));

      const badge = document.createElement('span');
      badge.className = 'dday-badge';
      badge.textContent = status.label;

      const body = document.createElement('span');
      body.className = 'dday-body';
      const title = document.createElement('span');
      title.className = 'dday-title';
      title.append(createMarker(type.shape, getEventColor(ev), getMarkerNumber(ev)));
      const titleText = document.createElement('span');
      titleText.className = 'dday-title-text';
      titleText.textContent = ev.title && type.useSubject && ev.subject ? `${ev.subject} ${ev.title}` : getEventName(ev);
      title.append(titleText);
      const date = document.createElement('span');
      date.className = 'dday-date';
      const dateText = isRangeEvent(ev) ? formatRangeLabel(ev.date, ev.endDate) : formatShortDate(ev.date);
      date.textContent = `${dateText} · ${type.label}${ev.period ? ` · ${ev.period}교시` : ''}`;
      body.append(title, date);

      goBtn.append(badge, body);

      // 오른쪽 × 버튼: D-day 해제 (일정 자체는 지워지지 않아요)
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'dday-remove';
      removeBtn.textContent = '×';
      removeBtn.title = 'D-day 해제';
      removeBtn.setAttribute('aria-label', `${getEventName(ev)} D-day 해제`);
      removeBtn.addEventListener('click', () => toggleDday(ev));

      // × 왼쪽 압정 버튼: 상단 고정 ↔ 해제
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'dday-pin';
      pinBtn.title = pinned ? '고정 해제' : '맨 위에 고정';
      pinBtn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      pinBtn.setAttribute('aria-label', `${getEventName(ev)} ${pinned ? '고정 해제' : '맨 위에 고정'}`);
      pinBtn.appendChild(createPinIcon());
      pinBtn.addEventListener('click', () => toggleDdayPin(ev));

      li.append(goBtn, pinBtn, removeBtn);
      return li;
    })
  );
}

// 압정 모양 아이콘 (윤곽선 SVG, 고정하면 CSS에서 안을 채워요)
function createPinIcon() {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  // 압정 머리와 몸통
  const head = document.createElementNS(svgNS, 'path');
  head.setAttribute('d', 'M9 3h6l-1 6 3 3v2H7v-2l3-3z');
  // 바늘
  const needle = document.createElementNS(svgNS, 'path');
  needle.setAttribute('d', 'M12 14v7');
  svg.append(head, needle);
  return svg;
}

// D-day 상단 고정 ↔ 해제 (고정한 시각을 저장해서 먼저 고정한 것이 위로 와요)
function toggleDdayPin(event) {
  if (typeof event.ddayPinned === 'number') delete event.ddayPinned;
  else event.ddayPinned = Date.now();
  saveEvents();
  renderDdayList();
}

// D-day 설정 ↔ 해제 (해제하면 상단 고정도 함께 풀려요)
function toggleDday(event) {
  if (event.dday) {
    delete event.dday;
    delete event.ddayOrder;
    delete event.ddayPinned;
  } else {
    event.dday = true;
    event.ddayOrder = Date.now();
  }
  saveEvents();
  renderDdayList();
  if (els.dayDialog.open) renderDayDialog();
}

// D-day 목록에서 일정을 누르면: 그 달로 이동 + 해당 날짜 칸을 잠깐 반짝여서 알려 줌
function goToDate(dateKey) {
  const date = parseDateKey(dateKey);
  setMonth(date.getFullYear(), date.getMonth());

  const cell = els.grid.querySelector(`.day[data-date="${dateKey}"]`);
  if (cell) {
    cell.classList.add('flash');
    // 휴대폰에서는 달력이 D-day 목록 아래에 있으니 그 칸이 보이도록 화면을 내려 줘요.
    cell.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => cell.classList.remove('flash'), 1600);
  }
}

// ---------------------------------------------------------
// 6-2. 시간표
//    timetable.cells에 칸마다 과목(subject) 또는 직접 추가한 이름(custom)이 들어 있어요.
//    요일과 교시 수는 config.js의 PERIODS_PER_WEEKDAY를 따라요.
//    수정 모드에서만 칸을 눌러 바꿀 수 있어요.
// ---------------------------------------------------------

// 시간표에 나올 요일 번호 (1 = 월요일 ...)
function getTimetableWeekdays() {
  return Object.keys(PERIODS_PER_WEEKDAY).map(Number).sort((a, b) => a - b);
}

// 그 과목이 들어 있는 시간표 칸 이름들
function getSubjectCellKeys(subjectName) {
  return Object.keys(timetable.cells).filter((key) => {
    const cell = timetable.cells[key];
    return cell.kind === 'subject' && cell.name === subjectName;
  });
}

// 직접 추가한 이름 목록: 칸에 쓰이고 있는 이름만 모아요.
// (어느 칸에서도 쓰지 않게 되면 목록에서 저절로 사라져요)
function getCustomNames() {
  const names = [];
  getTimetableWeekdays().forEach((weekday) => {
    for (let period = 1; period <= PERIODS_PER_WEEKDAY[weekday]; period++) {
      const cell = timetable.cells[`${weekday}-${period}`];
      if (cell && cell.kind === 'custom' && !names.includes(cell.name)) names.push(cell.name);
    }
  });
  return names;
}

// 칸의 색: 과목은 과목 색, 직접 추가한 이름은 회색 (목록에 없는 과목도 회색)
function getCellColor(cell) {
  return cell.kind === 'subject' ? getSubjectColor(cell.name) : UNKNOWN_SUBJECT_COLOR;
}

function renderTimetable() {
  const hasCells = Object.keys(timetable.cells).length > 0;
  const showTable = hasCells || timetableEditing;

  // 비어 있으면 표 대신 안내 문구와 '시간표 등록' 버튼
  els.timetableEmpty.hidden = showTable;
  els.timetableTable.hidden = !showTable;
  els.timetableEdit.hidden = !showTable;
  els.timetableEdit.textContent = timetableEditing ? '완료' : '수정';
  els.timetableClear.hidden = !(timetableEditing && hasCells);
  els.timetableHint.hidden = !timetableEditing;
  els.timetablePanel.classList.toggle('editing', timetableEditing);
  if (!showTable) {
    els.timetableTable.replaceChildren();
    return;
  }

  const weekdays = getTimetableWeekdays();
  const todayWeekday = new Date().getDay();
  const rowCount = Math.max(...weekdays.map((weekday) => PERIODS_PER_WEEKDAY[weekday]));

  // 맨 윗줄: [빈칸] 월 화 수 목 금
  const headRow = document.createElement('tr');
  const corner = document.createElement('th');
  corner.className = 'tt-period';
  corner.scope = 'col';
  corner.setAttribute('aria-label', '교시');
  headRow.appendChild(corner);
  weekdays.forEach((weekday) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = WEEKDAY_NAMES[weekday];
    if (weekday === todayWeekday) th.className = 'tt-today-head'; // 오늘 요일: 진하게 채움
    headRow.appendChild(th);
  });
  const thead = document.createElement('thead');
  thead.appendChild(headRow);

  const tbody = document.createElement('tbody');
  for (let period = 1; period <= rowCount; period++) {
    const row = document.createElement('tr');
    const rowHead = document.createElement('th');
    rowHead.className = 'tt-period';
    rowHead.scope = 'row';
    rowHead.textContent = `${period}교시`;
    row.appendChild(rowHead);

    weekdays.forEach((weekday) => {
      const td = document.createElement('td');
      if (weekday === todayWeekday) td.classList.add('tt-today'); // 오늘 요일: 열 전체에 연한 배경
      if (period > PERIODS_PER_WEEKDAY[weekday]) {
        td.classList.add('tt-off'); // 그 요일에 없는 교시: 빗금
      } else {
        td.appendChild(createTimetableCell(`${weekday}-${period}`, weekday, period));
      }
      row.appendChild(td);
    });
    tbody.appendChild(row);
  }
  els.timetableTable.replaceChildren(thead, tbody);
}

// 칸 하나 만들기: 수정 모드에서는 누를 수 있는 버튼, 평소에는 글자만
function createTimetableCell(key, weekday, period) {
  const cell = timetable.cells[key];
  const box = document.createElement(timetableEditing ? 'button' : 'div');
  box.className = 'tt-cell';

  if (cell) {
    box.classList.add('tt-filled');
    box.style.setProperty('--tt-color', getCellColor(cell));
    box.title = cell.name; // 칸이 좁아 잘려도 마우스를 올리면 전체 이름이 보여요
    const name = document.createElement('span');
    name.className = 'tt-name';
    name.textContent = cell.name;
    box.appendChild(name);
  }
  if (timetableEditing) {
    box.type = 'button';
    box.dataset.cell = key;
    const place = `${WEEKDAY_NAMES[weekday]}요일 ${period}교시`;
    box.setAttribute('aria-label', cell ? `${place}, ${cell.name}, 바꾸기` : `${place}, 비어 있음, 고르기`);
    if (!cell) box.textContent = '+';
  }
  return box;
}

// 수정 모드 켜기/끄기
function toggleTimetableEditing() {
  timetableEditing = !timetableEditing;
  renderTimetable();
}

function clearTimetable() {
  if (!confirm('시간표의 모든 칸을 비울까요?\n비우면 되돌릴 수 없어요.')) return;
  timetable.cells = {};
  saveTimetable();
  renderTimetable();
}

// 칸을 누르면 뜨는 작은 선택 창의 목록 한 줄
function createPickerOption(label, markerEl, isCurrent, onPick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tt-option';
  if (isCurrent) button.setAttribute('aria-current', 'true');
  const text = document.createElement('span');
  text.className = 'tt-option-name';
  text.textContent = label;
  button.append(markerEl, text);
  if (isCurrent) {
    const check = document.createElement('span');
    check.textContent = '✓';
    check.setAttribute('aria-hidden', 'true');
    button.appendChild(check);
  }
  button.addEventListener('click', onPick);
  const li = document.createElement('li');
  li.appendChild(button);
  return li;
}

function openTimetablePicker(key, anchor) {
  pickerCellKey = key;
  const [weekday, period] = key.split('-').map(Number);
  const current = timetable.cells[key];
  const isSame = (kind, name) => Boolean(current) && current.kind === kind && current.name === name;

  els.ttPickerTitle.textContent = `${WEEKDAY_NAMES[weekday]}요일 ${period}교시`;
  els.ttPickerError.textContent = '';
  els.ttPickerAddName.value = '';
  els.ttPickerAddForm.hidden = true;
  els.ttPickerAddToggle.hidden = false;
  els.ttPickerClear.disabled = !current; // 이미 빈 칸이면 비울 게 없어요

  // 1) 등록한 과목(범례 순서) 2) 직접 추가한 이름
  els.ttPickerList.replaceChildren(
    ...subjects.map((subject) =>
      createPickerOption(subject.name, createMarker('dot', subject.color), isSame('subject', subject.name), () =>
        setTimetableCell(key, { kind: 'subject', name: subject.name })
      )
    ),
    ...getCustomNames().map((name) =>
      createPickerOption(name, createMarker('dot', UNKNOWN_SUBJECT_COLOR), isSame('custom', name), () =>
        setTimetableCell(key, { kind: 'custom', name })
      )
    )
  );

  els.ttPicker.showModal();
  positionTimetablePicker(anchor);
}

// 선택 창을 누른 칸 바로 아래에 놓아요. 화면 밖으로 나가면 칸 위쪽으로 옮기고 안쪽으로 밀어 넣어요.
function positionTimetablePicker(anchor) {
  const margin = 8;
  const rect = anchor.getBoundingClientRect();
  const width = els.ttPicker.offsetWidth;
  const height = els.ttPicker.offsetHeight;

  let top = rect.bottom + 4;
  if (top + height > window.innerHeight - margin) top = rect.top - height - 4;
  top = Math.max(margin, Math.min(top, window.innerHeight - height - margin));
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));

  els.ttPicker.style.top = `${top}px`;
  els.ttPicker.style.left = `${left}px`;
}

// 칸에 값을 넣거나(value) 비우고(null) 저장. 선택 창을 닫고 그 칸에 초점을 돌려줘요.
function setTimetableCell(key, value) {
  if (value) timetable.cells[key] = value;
  else delete timetable.cells[key];
  saveTimetable();
  els.ttPicker.close();
  renderTimetable();
  const cell = els.timetableTable.querySelector(`[data-cell="${key}"]`);
  if (cell) cell.focus();
}

// '직접 추가' 저장: 등록한 과목과 이름이 같으면 그 과목으로 넣어요.
function handleTimetableCustomAdd(e) {
  e.preventDefault();
  const name = els.ttPickerAddName.value.trim();
  if (!name) {
    els.ttPickerError.textContent = '이름을 입력해 주세요.';
    return;
  }
  const kind = subjects.some((s) => s.name === name) ? 'subject' : 'custom';
  setTimetableCell(pickerCellKey, { kind, name });
}

// ---------------------------------------------------------
// 7. 날짜를 눌렀을 때: 그날의 일정 목록 창
// ---------------------------------------------------------
function openDayDialog(dateKey) {
  openDayKey = dateKey;
  renderDayDialog();
  if (!els.dayDialog.open) els.dayDialog.showModal();
  updateMemoToggles(); // 창이 화면에 나타난 뒤에야 메모 길이를 잴 수 있어요
  placeUndoToast(); // 되돌리기 알림이 떠 있으면 창 안에서도 눌리도록
}

// 일정 목록 창에서 전날(-1)/다음날(+1)로 넘어가기
// 다른 달로 넘어가면 뒤의 달력도 그 달로 함께 이동해요.
function moveDay(step) {
  const date = parseDateKey(openDayKey);
  date.setDate(date.getDate() + step); // 31일 + 1 → 다음 달 1일도 알아서 계산
  // 같은 달 안에서 움직일 때는 setMonth가 아무 연출 없이 그대로 다시 그리기만 해요.
  setMonth(date.getFullYear(), date.getMonth());
  openDayKey = toDateKey(date);
  renderDayDialog();
}

function renderDayDialog() {
  const key = openDayKey;
  els.dayTitle.textContent = formatDateLabel(key);

  const holidayNames = holidayMap[key];
  els.dayHoliday.textContent = holidayNames ? holidayNames.join(' · ') : '';
  els.dayHoliday.hidden = !holidayNames;

  const rangeEvents = getRangeEventsOn(key);
  const singleEvents = getSingleEventsOn(key);
  els.dayEmpty.hidden = rangeEvents.length + singleEvents.length > 0;

  // 기간 일정은 위에 고정하고, 하루 일정끼리만 끌어서 순서를 바꿔요.
  // (하루 일정이 2개 이상일 때만 맨 왼쪽에 순서 바꾸기 손잡이)
  els.dayRangeList.hidden = rangeEvents.length === 0;
  els.dayList.hidden = singleEvents.length === 0;
  els.dayRangeList.replaceChildren(...rangeEvents.map((ev) => createDayEventItem(ev, key, false)));
  els.dayList.replaceChildren(
    ...singleEvents.map((ev) => createDayEventItem(ev, key, singleEvents.length > 1))
  );
  updatePasteButton();
  updateMemoToggles();
}

// 하루 일정 창의 일정 한 줄 만들기
function createDayEventItem(ev, dateKey, withHandle) {
  const type = getEventType(ev.type);

  const li = document.createElement('li');
  li.className = 'day-event';
  li.dataset.key = ev.id; // 끌어서 순서 바꿀 때 쓰는 이름표

  // 왼쪽: 모양 (교시가 있는 수행평가는 동그라미 안에 숫자)
  const marker = createMarker(type.shape, getEventColor(ev), getMarkerNumber(ev));

  // 가운데: 종류·과목·교시 + 내용
  const body = document.createElement('div');
  body.className = 'day-event-body';
  const meta = document.createElement('div');
  meta.className = 'day-event-meta';
  const metaParts = [type.label];
  if (type.useSubject && ev.subject) metaParts.push(ev.subject);
  if (isRangeEvent(ev)) metaParts.push(formatRangeLabel(ev.date, ev.endDate));
  if (usesDailyPeriods(ev)) {
    // 수행평가 기간 일정: 그날 시간표의 교시 (없으면 빼요)
    const periods = getTimetablePeriods(ev.subject, dateKey).join('·');
    if (periods) metaParts.push(`${periods}교시`);
  } else if (ev.period) {
    metaParts.push(`${ev.period}교시`);
  }
  meta.textContent = metaParts.join(' · ');
  const title = document.createElement('div');
  title.className = 'day-event-title';
  title.textContent = getEventName(ev);
  body.append(meta, title);
  // 정기고사: 그날의 시험을 '1교시 문학'처럼 적어요.
  const examSlots = ev.examSlots && ev.examSlots[dateKey];
  if (examSlots) {
    const list = document.createElement('div');
    list.className = 'day-event-slots';
    Object.keys(examSlots).map(Number).sort((a, b) => a - b).forEach((period) => {
      const slot = document.createElement('span');
      slot.className = 'day-event-slot';
      const subject = examSlots[period];
      slot.append(createMarker('dot', getSubjectColor(subject)), `${period}교시 ${subject}`);
      list.appendChild(slot);
    });
    body.appendChild(list);
  }
  if (ev.memo) body.append(...createMemoBlock(ev));

  // 오른쪽: D-day / 복사 / 수정 / 삭제 버튼
  const actions = document.createElement('div');
  actions.className = 'day-event-actions';
  const ddayBtn = document.createElement('button');
  ddayBtn.type = 'button';
  ddayBtn.className = 'small-btn dday-toggle';
  ddayBtn.textContent = 'D-day';
  ddayBtn.setAttribute('aria-pressed', ev.dday ? 'true' : 'false'); // 켜져 있으면 색칠된 버튼
  ddayBtn.title = ev.dday ? 'D-day 해제' : 'D-day 설정';
  ddayBtn.addEventListener('click', () => toggleDday(ev));
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'small-btn icon-action copy-btn'; // 글자 대신 복사 그림(겹친 네모 두 개)
  copyBtn.title = '복사해서 다른 날에 붙여넣기';
  copyBtn.setAttribute('aria-label', '복사');
  copyBtn.appendChild(createCopyIcon(false));
  copyBtn.addEventListener('click', () => copyEvent(ev, copyBtn));
  // 수정(연필 그림), 삭제(빨간 × 그림): 글자 대신 그림이라 마우스 설명과 읽어 주기용 이름을 붙여요.
  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'small-btn icon-action';
  editBtn.title = '수정';
  editBtn.setAttribute('aria-label', '수정');
  editBtn.appendChild(createEditIcon());
  editBtn.addEventListener('click', () => openEventForm(ev));
  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'small-btn danger icon-action';
  deleteBtn.title = '삭제';
  deleteBtn.setAttribute('aria-label', '삭제');
  deleteBtn.appendChild(createDeleteIcon());
  deleteBtn.addEventListener('click', () => deleteEvent(ev));
  actions.append(ddayBtn, copyBtn, editBtn, deleteBtn);

  if (withHandle) li.append(createDragHandle(getEventName(ev)));
  li.append(marker, body, actions);
  return li;
}

// ---------------------------------------------------------
// 7-1. 일정 복사 / 붙여넣기
//   '복사'를 누르면 일정 내용을 메모리에 기억해요. (새로고침하면 사라져요)
//   그 뒤 어느 날의 하루 일정 창을 열어도 '붙여넣기' 버튼(또는 Ctrl+V)으로 그날에 똑같이 만들 수 있어요.
//   여러 날에 몇 번이든 붙일 수 있어요.
// ---------------------------------------------------------
let copiedEvent = null; // 복사해 둔 일정 (id, D-day, 고정, 하루 안 순서는 빼고)

function copyEvent(ev, button) {
  const copy = JSON.parse(JSON.stringify(ev));
  ['id', 'createdAt', 'dday', 'ddayOrder', 'ddayPinned', 'dayOrder'].forEach((key) => delete copy[key]);
  copiedEvent = copy;
  updatePasteButton();
  // 눌렀다는 걸 알 수 있게 잠깐 ✓ 표시로 바꿔요.
  button.replaceChildren(createCopyIcon(true));
  button.classList.add('copied');
  button.setAttribute('aria-label', '복사됨');
  setTimeout(() => {
    if (!button.isConnected) return;
    button.replaceChildren(createCopyIcon(false));
    button.classList.remove('copied');
    button.setAttribute('aria-label', '복사');
  }, 1200);
}

// 윤곽선 그림(SVG) 만들기. shapes: [['path', { d: ... }], ['rect', { ... }]] 처럼 모양 목록
// (선 색은 CSS에서 글자색을 따라가요)
function createLineIcon(shapes) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  shapes.forEach(([tag, attrs]) => {
    const el = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
    svg.appendChild(el);
  });
  return svg;
}

// 복사 버튼 그림: done이 false면 겹친 네모 두 개, true면 ✓ 표시
function createCopyIcon(done) {
  return createLineIcon(done
    ? [['path', { d: 'M5 12.5l4.5 4.5L19 7.5' }]] // ✓
    : [
      ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }], // 앞 네모
      ['path', { d: 'M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3' }], // 뒤 네모
    ]);
}

// 수정 버튼 그림: 연필
function createEditIcon() {
  return createLineIcon([
    ['path', { d: 'M4 20h4L18.5 9.5a2.12 2.12 0 0 0-3-3L5 17v3z' }], // 연필 몸통과 심
    ['path', { d: 'M13.5 8.5l3 3' }], // 연필 띠
  ]);
}

// 삭제 버튼 그림: ×
function createDeleteIcon() {
  return createLineIcon([['path', { d: 'M6 6l12 12M18 6L6 18' }]]);
}

// 붙여넣기 버튼은 복사해 둔 일정이 있을 때만 보여요. 마우스를 올리면 무엇을 붙일지 알려 줘요.
function updatePasteButton() {
  els.pasteEvent.hidden = !copiedEvent;
  if (!copiedEvent) return;
  const label = `붙여넣기: ${describeEvent(copiedEvent)} (Ctrl+V)`;
  els.pasteEvent.title = label;
  els.pasteEvent.setAttribute('aria-label', label);
}

// 날짜를 며칠 옮기기 / 두 날짜 사이의 날 수
function shiftDateKey(dateKey, days) {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

function getDaysBetween(fromKey, toKey) {
  return Math.round((parseDateKey(toKey) - parseDateKey(fromKey)) / 86400000);
}

// 붙여넣는 날의 교시: 그날 시간표에 그 과목이 한 번만 있으면 그 교시,
// 아니면 원래 교시를 쓰고, 그 교시가 그날 없으면(화요일 7교시, 주말 등) 비워요.
function getPastedPeriod(ev, dateKey) {
  const type = getEventType(ev.type);
  if (type.useTimetable && ev.subject) {
    const found = getTimetablePeriods(ev.subject, dateKey);
    if (found.length === 1) return found[0];
  }
  return ev.period <= getPeriodCount(type, dateKey) ? ev.period : null;
}

// 하루 일정 창에 열린 날짜에 복사해 둔 일정을 붙여넣어요.
// 기간 일정은 같은 길이로, 정기고사 시험 시간표도 같은 만큼 날짜를 옮겨요.
function pasteEvent() {
  if (!copiedEvent || !els.dayDialog.open) return;
  const date = openDayKey;
  const offset = getDaysBetween(copiedEvent.date, date);
  const ev = JSON.parse(JSON.stringify(copiedEvent));
  ev.id = createId();
  ev.date = date;
  ev.createdAt = Date.now();
  if (ev.endDate) ev.endDate = shiftDateKey(ev.endDate, offset);
  if (ev.examSlots) {
    const slots = {};
    Object.keys(ev.examSlots).forEach((key) => {
      slots[shiftDateKey(key, offset)] = ev.examSlots[key];
    });
    ev.examSlots = slots;
  }
  if (typeof ev.period === 'number') {
    const period = getPastedPeriod(ev, date);
    if (period) ev.period = period;
    else delete ev.period;
  }
  events.push(ev);
  saveEvents();
  renderCalendar();
  renderDayDialog();
}

// 메모 글과 '더 보기' 버튼 만들기 (내용은 textContent로만 넣어요)
function createMemoBlock(event) {
  const memo = document.createElement('div');
  memo.className = 'day-event-memo';
  memo.dataset.eventId = event.id;
  memo.textContent = event.memo;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'memo-toggle';
  toggle.addEventListener('click', () => {
    if (expandedMemoIds.has(event.id)) expandedMemoIds.delete(event.id);
    else expandedMemoIds.add(event.id);
    updateMemoToggles();
  });
  return [memo, toggle];
}

// 메모마다 3줄이 넘는지 재서, 넘을 때만 '더 보기 / 접기' 버튼을 보여 줘요.
// (창이 닫혀 있으면 길이를 잴 수 없어서 건너뛰어요. 창을 열 때 다시 불러요)
function updateMemoToggles() {
  if (!els.dayDialog.open) return;
  els.dayDialog.querySelectorAll('.day-event-memo').forEach((memo) => {
    const toggle = memo.nextElementSibling;
    memo.classList.add('collapsed'); // 일단 접은 상태로 재요
    const isLong = memo.scrollHeight > memo.clientHeight + 1;
    const isExpanded = isLong && expandedMemoIds.has(memo.dataset.eventId);

    memo.classList.toggle('collapsed', !isExpanded);
    toggle.hidden = !isLong;
    toggle.textContent = isExpanded ? '접기' : '더 보기';
    toggle.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  });
}

// 하루 일정 목록에서 끌어서 순서를 바꿨을 때
// 그날 일정마다 dayOrder(0, 1, 2...)를 붙여 저장 → 달력 칸에도 같은 순서로 보여요.
function reorderDayEvents(ids) {
  ids.forEach((id, index) => {
    const ev = events.find((e) => e.id === id);
    if (ev) ev.dayOrder = index;
  });
  saveEvents();
  renderCalendar();
  renderDayDialog();
}

// 삭제 직전 상태를 복사해 둬요. (시험 시간표까지 통째로)
function createUndoEntries(list) {
  return list.map((event) => ({
    event: JSON.parse(JSON.stringify(event)),
    index: events.indexOf(event),
  }));
}

// 일정 삭제: 확인 창 없이 바로 지우고, 약 5초 동안 되돌릴 수 있는 알림을 보여 줘요.
// 삭제 직전의 일정을 통째로 복사해 두어서 날짜·메모·교시·순서·D-day까지 그대로 되살릴 수 있어요.
function deleteEvent(event) {
  const entries = createUndoEntries([event]);
  events = events.filter((ev) => ev.id !== event.id);
  finishDelete(entries);
}

function finishDelete(entries) {
  saveEvents();
  renderCalendar();
  renderDdayList(); // D-day였던 일정이면 목록에서도 사라져요
  if (els.dayDialog.open) renderDayDialog();
  showUndoToast(entries);
}

const UNDO_TOAST_MS = 5000; // 되돌리기 알림을 보여 주는 시간

// 알림 띄우기: 이미 떠 있으면 앞의 삭제는 확정되고, 가장 최근 삭제만 되돌릴 수 있어요. 5초도 새로 시작해요.
function showUndoToast(entries) {
  if (pendingUndo) clearTimeout(pendingUndo.timer);
  cancelUndoToastExit(); // 알림이 내려가던 중이면 멈추고 다시 띄워요
  pendingUndo = { entries, timer: setTimeout(hideUndoToast, UNDO_TOAST_MS) };
  els.undoToast.hidden = false;
  placeUndoToast();
  const ms = getMotionMs();
  if (ms) {
    els.undoToast.animate(
      [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }],
      { duration: ms, easing: 'ease' }
    );
  }
}

// 알림 내리기: 올라올 때와 반대로 아래로 내려가며 사라져요. (시간이 다 되면 삭제가 확정돼요)
function hideUndoToast() {
  if (pendingUndo) clearTimeout(pendingUndo.timer);
  pendingUndo = null; // 내려가는 중에 버튼을 눌러도 되돌려지지 않아요
  if (els.undoToast.hidden || undoToastExit) return;

  const ms = getMotionMs();
  if (!ms) {
    els.undoToast.hidden = true;
    return;
  }
  const animation = els.undoToast.animate(
    [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 12px' }],
    { duration: ms, easing: 'ease', fill: 'forwards' } // 끝난 모습을 유지해야 사라지기 직전에 깜빡이지 않아요
  );
  const timer = setTimeout(() => {
    cancelUndoToastExit();
    els.undoToast.hidden = true;
  }, ms);
  undoToastExit = { animation, timer };
}

function cancelUndoToastExit() {
  if (!undoToastExit) return;
  clearTimeout(undoToastExit.timer);
  undoToastExit.animation.cancel();
  undoToastExit = null;
}

// 일정 창이 열려 있으면 그 바깥은 눌리지 않아서, 알림을 창 안으로 옮겨요. 창이 닫히면 다시 본문으로.
function placeUndoToast() {
  const parent = els.dayDialog.open ? els.dayDialog : document.body;
  if (els.undoToast.parentElement !== parent) parent.appendChild(els.undoToast);
}

// 되돌리기: 복사해 둔 일정을 원래 자리에 그대로 되살려요.
function undoDelete() {
  if (!pendingUndo) return;
  const { entries } = pendingUndo;
  hideUndoToast();

  entries.forEach(({ event, index }) => {
    // 5초 안에 같은 날 순서를 다시 바꿔서 번호가 겹치면, 뒤의 일정들을 한 칸씩 밀어 가장 가까운 자리에 넣어요.
    if (typeof event.dayOrder === 'number') {
      const sameDay = events.filter((ev) => ev.date === event.date && typeof ev.dayOrder === 'number');
      if (sameDay.some((ev) => ev.dayOrder === event.dayOrder)) {
        sameDay.filter((ev) => ev.dayOrder >= event.dayOrder).forEach((ev) => ev.dayOrder++);
      }
    }
    events.splice(Math.min(index, events.length), 0, event);
  });
  saveEvents();

  // 다른 달을 보고 있어도 화면은 그대로 두고, 보이는 내용만 새로 그려요.
  renderCalendar();
  renderDdayList();
  if (els.dayDialog.open) renderDayDialog();
}

// ---------------------------------------------------------
// 8. 일정 추가/수정 창
// ---------------------------------------------------------

// 종류 선택 버튼 만들기 (config.js의 EVENT_TYPES 순서대로)
function buildTypeOptions() {
  els.formTypeOptions.replaceChildren(
    ...EVENT_TYPES.map((type) => {
      const label = document.createElement('label');
      label.className = 'type-option';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'eventType';
      radio.value = type.id;
      radio.addEventListener('change', () => {
        formTouched.type = true; // 직접 고른 종류는 '기간'을 켜도 바꾸지 않아요
        updateTypeFields();
      });
      const color = type.useSubject ? 'var(--text-muted)' : type.color;
      const text = document.createElement('span');
      text.textContent = type.label;
      label.append(radio, createMarker(getLegendShape(type), color), text);
      return label;
    })
  );
}

// 과목 고르기 목록 채우기 (범례의 과목 순서 그대로)
// 수정하는 일정의 과목이 지금 목록에 없으면(삭제한 과목) 목록에 잠깐 추가해 둡니다.
function fillSubjectOptions(extraSubject) {
  const names = subjects.map((s) => s.name);
  if (extraSubject && !names.includes(extraSubject)) names.push(extraSubject);

  const placeholder = new Option('과목을 선택하세요', '');
  els.formSubject.replaceChildren(placeholder, ...names.map((name) => new Option(name, name)));
}

function getSelectedTypeId() {
  const checked = els.formTypeOptions.querySelector('input[name="eventType"]:checked');
  return checked ? checked.value : null;
}

// 교시 고르기 목록 채우기: 고른 종류와 날짜에 맞춰
//   시험 → 1~3교시, 수행평가 → 월·수·금 1~7교시 / 화·목 1~6교시
// 이미 고른 교시가 새 목록에도 있으면 그대로 두고, 없으면 '선택 안 함'으로 돌려요.
function fillPeriodOptions(selected) {
  const typeId = getSelectedTypeId();
  // 수행평가의 기간 일정은 교시를 고르지 않아요. (날마다 시간표에서 찾아요)
  const dailyPeriods = els.formRangeToggle.checked && typeId && getEventType(typeId).useTimetable;
  const count = typeId && !dailyPeriods ? getPeriodCount(getEventType(typeId), els.formDate.value || openDayKey) : 0;
  const options = [new Option('선택 안 함', '')];
  for (let p = 1; p <= count; p++) options.push(new Option(`${p}교시`, String(p)));
  els.formPeriod.replaceChildren(...options);
  els.formPeriod.value = selected && selected <= count ? String(selected) : '';
}

// 종류·날짜에 따라 과목 칸, 교시 칸을 보여 주거나 숨깁니다.
//   과목: 시험·수행평가일 때
//   교시: 그 종류·날짜에 고를 교시가 있을 때 (토·일의 수행평가는 숨김)
function updateTypeFields() {
  const isRange = els.formRangeToggle.checked;
  syncTypeOptions(isRange);
  const typeId = getSelectedTypeId();
  const type = typeId ? getEventType(typeId) : null;
  els.formSubjectField.hidden = !(type && type.useSubject);

  // 기간을 켜면 시작일·종료일 칸으로 보여 줘요.
  els.formEndField.hidden = !isRange;
  els.formDateLabel.textContent = isRange ? '시작일' : '날짜';

  fillPeriodOptions(Number(els.formPeriod.value) || null);
  els.formPeriodField.hidden = els.formPeriod.options.length <= 1;
  els.formPeriodNote.hidden = !(isRange && type && type.useTimetable);
  renderExamSchedule(Boolean(isRange && type && type.examSchedule));
  updateTitleFields(type);
  applyTimetableAutoSelect();
}

// 이름 칸: 보통은 직접 쓰고, titleOptions가 있는 종류(정기고사)는 목록에서 골라요.
function updateTitleFields(type) {
  const choices = type && type.titleOptions;
  els.formTitleField.hidden = Boolean(choices);
  els.formTitleChoiceField.hidden = !choices;
  if (!choices) return;
  // 예전에 직접 쓴 이름(예: '2학기 기말고사')으로 저장된 정기고사는 그 이름도 목록에 넣어 그대로 둬요.
  const current = els.formTitleChoice.value || formOriginalTitle;
  const names = [...choices];
  if (formOriginalTitle && !names.includes(formOriginalTitle)) names.push(formOriginalTitle);
  els.formTitleChoice.replaceChildren(...names.map((name) => new Option(name, name)));
  els.formTitleChoice.value = names.includes(current) ? current : names[0];
}

// 고치는 일정의 원래 이름 (새 일정이면 '')
let formOriginalTitle = '';

// 저장할 이름: 고르는 칸이 보이면 고른 값, 아니면 직접 쓴 값
function getFormTitle() {
  return els.formTitleChoiceField.hidden ? els.formTitle.value.trim() : els.formTitleChoice.value;
}

function selectEventType(typeId) {
  els.formTypeOptions.querySelectorAll('input[name="eventType"]').forEach((radio) => {
    radio.checked = radio.value === typeId;
  });
}

// 기간이 꺼져 있으면 모의고사, 켜져 있으면 정기고사만 보여 줘요.
// 선택돼 있던 종류가 숨겨지면 기본 종류로 바꿔요.
function syncTypeOptions(isRange) {
  els.formTypeOptions.querySelectorAll('.type-option').forEach((label) => {
    const radio = label.querySelector('input');
    const type = getEventType(radio.value);
    label.hidden = isRange ? Boolean(type.singleOnly) : Boolean(type.rangeOnly);
    if (label.hidden && radio.checked) {
      selectEventType(isRange ? DEFAULT_RANGE_EVENT_TYPE_ID : DEFAULT_EVENT_TYPE_ID);
    }
  });
}

// '기간'을 켜면 종료일 칸이 나와요. 비어 있거나 시작일보다 빠르면 시작일 다음 날로 채워요.
// 종류를 직접 고른 적이 없으면 기간 일정의 기본 종류(정기고사)로 바꿔요.
function handleRangeToggle() {
  if (els.formRangeToggle.checked) {
    if (!formTouched.type) selectEventType(DEFAULT_RANGE_EVENT_TYPE_ID);
    if (els.formDate.value) {
      const end = els.formEndDate.value;
      if (!end || end <= els.formDate.value) {
        const next = parseDateKey(els.formDate.value);
        next.setDate(next.getDate() + 1);
        els.formEndDate.value = toDateKey(next);
      }
    }
  }
  updateTypeFields();
}

// 정기고사 시험 시간표 칸 그리기: 시작일~종료일의 평일마다 1~3교시 과목 고르기
// (주말과 공휴일은 빼요. 이미 적힌 시험이 그날 있으면 보여 줘요)
function renderExamSchedule(isVisible) {
  els.examScheduleField.hidden = !isVisible;
  if (!isVisible) {
    els.examScheduleRows.replaceChildren();
    return;
  }
  const start = els.formDate.value;
  const end = els.formEndDate.value;
  const rows = [];
  if (start && end && start <= end) {
    // 연도를 입력하는 도중에는 기간이 아주 길게 잡힐 수 있어서 최대 92일까지만 줄을 만들어요.
    const date = parseDateKey(start);
    for (let i = 0; i < 92 && toDateKey(date) <= end; i++, date.setDate(date.getDate() + 1)) {
      const key = toDateKey(date);
      const isSchoolDay = PERIODS_PER_WEEKDAY[date.getDay()] && !holidayMap[key];
      if (isSchoolDay || formExamSlots[key]) rows.push(createExamRow(key));
    }
  }
  els.examScheduleRows.replaceChildren(...rows);
}

// 시험 시간표 한 줄: [11/26 (목)] [1교시 ▾] [2교시 ▾] [3교시 ▾]
function createExamRow(dateKey) {
  const date = parseDateKey(dateKey);
  const row = document.createElement('div');
  row.className = 'exam-row';
  const label = document.createElement('div');
  label.className = 'exam-row-date';
  label.textContent = `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAY_NAMES[date.getDay()]})`;
  row.appendChild(label);

  const saved = formExamSlots[dateKey] || {};
  for (let period = 1; period <= EXAM_SLOT_PERIODS; period++) {
    const field = document.createElement('label');
    field.className = 'exam-slot';
    const name = document.createElement('span');
    name.textContent = `${period}교시`;

    // 과목 목록에 없는(삭제한) 과목이 이미 적혀 있으면 목록에 잠깐 추가해 둬요.
    const names = subjects.map((s) => s.name);
    if (saved[period] && !names.includes(saved[period])) names.push(saved[period]);
    const select = document.createElement('select');
    select.setAttribute('aria-label', `${label.textContent} ${period}교시 과목`);
    select.append(new Option('없음', ''), ...names.map((n) => new Option(n, n)));
    select.value = saved[period] || '';
    select.addEventListener('change', () => {
      if (!formExamSlots[dateKey]) formExamSlots[dateKey] = {};
      if (select.value) formExamSlots[dateKey][period] = select.value;
      else delete formExamSlots[dateKey][period];
      if (Object.keys(formExamSlots[dateKey]).length === 0) delete formExamSlots[dateKey];
    });
    field.append(name, select);
    row.appendChild(field);
  }
  return row;
}

// 저장할 시험 시간표: 시작일~종료일 안의 날짜만 남겨요. (없으면 null)
function collectExamSlots(start, end) {
  const result = {};
  Object.keys(formExamSlots).forEach((key) => {
    if (key >= start && key <= end) result[key] = formExamSlots[key];
  });
  return Object.keys(result).length > 0 ? result : null;
}

// 새 수행평가를 추가할 때 시간표를 보고 빈 칸을 자동으로 골라 줘요.
//   교시를 고르면 → 그 시간의 과목
//   과목을 고르면 → 그날 그 과목이 한 번만 있을 때 그 교시 (두 번 이상이면 어느 교시인지 모르니 비워 둠)
// 시간표 칸이 비어 있거나 직접 추가한 이름(동아리 등)이면 고르지 않아요.
// 사용자가 직접 고른 칸은 건드리지 않고, 일정 수정 창에서는 동작하지 않아요.
function applyTimetableAutoSelect() {
  if (editingId) return;
  const typeId = getSelectedTypeId();
  const date = els.formDate.value;

  // 시간표를 쓰지 않는 종류로 바꾸거나 기간을 켜면, 자동으로 골랐던 값을 지워요.
  // (수행평가 기간 일정의 교시는 저장하지 않고 날마다 시간표에서 찾아 달력에 보여 줘요)
  if (!typeId || !getEventType(typeId).useTimetable || !date || els.formRangeToggle.checked) {
    if (!formTouched.subject) els.formSubject.value = '';
    if (!formTouched.period) els.formPeriod.value = '';
    return;
  }

  const weekday = parseDateKey(date).getDay();
  if (formTouched.period && !formTouched.subject) {
    const period = els.formPeriod.value;
    const cell = period ? timetable.cells[`${weekday}-${period}`] : null;
    const isSubject = cell && cell.kind === 'subject' && subjects.some((s) => s.name === cell.name);
    els.formSubject.value = isSubject ? cell.name : '';
  } else if (formTouched.subject && !formTouched.period) {
    const name = els.formSubject.value;
    const matches = [];
    for (let period = 1; period <= (PERIODS_PER_WEEKDAY[weekday] || 0); period++) {
      const cell = timetable.cells[`${weekday}-${period}`];
      if (name && cell && cell.kind === 'subject' && cell.name === name) matches.push(period);
    }
    els.formPeriod.value = matches.length === 1 ? String(matches[0]) : '';
  }
}

// 일정 창에 지금 적혀 있는 내용을 글자 하나로 (창을 연 때와 비교해서 바뀐 게 있는지 알아봐요)
// 기간이 꺼져 있으면 보이지 않는 종료일·시험 시간표는 비교하지 않아요.
let eventFormSnapshot = '';
function getEventFormSnapshot() {
  const isRange = els.formRangeToggle.checked;
  return JSON.stringify([
    els.formDate.value,
    isRange,
    isRange ? els.formEndDate.value : '',
    getSelectedTypeId(),
    els.formSubject.value,
    els.formPeriod.value,
    els.formTitle.value,
    els.formTitleChoiceField.hidden ? '' : els.formTitleChoice.value,
    els.formMemo.value,
    isRange ? formExamSlots : {},
  ]);
}

// 창 바깥(어두운 부분)을 눌렀는지: 누른 곳이 창 네모 밖이어야 해요.
// (글자를 고르다 창 밖에서 손을 떼거나, 창의 스크롤 막대를 누른 경우는 바깥이 아니에요)
function isOutsideDialog(dialog, e) {
  if (e.target !== dialog) return false;
  const rect = dialog.getBoundingClientRect();
  return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
}

// 일정 창 바깥을 누르면 닫아요. 바뀐 내용이 있으면 먼저 물어봐요.
let eventDialogPressedOutside = false;
function handleEventDialogOutsideClick(e) {
  const pressedOutside = eventDialogPressedOutside;
  eventDialogPressedOutside = false;
  if (!pressedOutside || !isOutsideDialog(els.eventDialog, e)) return;
  if (getEventFormSnapshot() !== eventFormSnapshot && !confirm('작성 중인 내용이 사라져요. 창을 닫을까요?')) return;
  els.eventDialog.close();
}

// event가 있으면 수정, 없으면 새 일정 추가 (날짜는 열려 있는 날짜로 미리 채움)
// range: 달력에서 끌어서 고른 기간 { start, end } (이때는 기간이 켜져 있고 종류는 정기고사로 시작)
function openEventForm(event, range) {
  editingId = event ? event.id : null;
  formTouched.subject = false;
  formTouched.period = false;
  formTouched.type = Boolean(event); // 기존 일정을 고칠 때는 '기간'을 켜도 종류를 바꾸지 않아요
  formExamSlots = event && event.examSlots ? JSON.parse(JSON.stringify(event.examSlots)) : {};
  els.eventDialogTitle.textContent = event ? '일정 수정' : '일정 추가';
  els.formError.textContent = '';

  fillSubjectOptions(event && event.subject);
  els.formDate.value = event ? event.date : range ? range.start : openDayKey;
  els.formRangeToggle.checked = Boolean(range || (event && event.endDate));
  els.formEndDate.value = range ? range.end : (event && event.endDate) || '';
  els.formSubject.value = (event && event.subject) || '';
  els.formTitle.value = event ? event.title : '';
  formOriginalTitle = event ? event.title : '';
  els.formTitleChoice.replaceChildren(); // 이름 고르는 칸은 updateTypeFields가 다시 채워요
  els.formMemo.value = (event && event.memo) || '';

  // 새 일정의 기본 종류는 config.js에서 정해요
  selectEventType(event ? event.type : range ? DEFAULT_RANGE_EVENT_TYPE_ID : DEFAULT_EVENT_TYPE_ID);
  fillPeriodOptions(event && event.period); // 종류를 먼저 고른 뒤에 채워야 교시 수가 맞아요
  updateTypeFields();

  eventFormSnapshot = getEventFormSnapshot(); // 바깥을 눌렀을 때 바뀐 내용이 있는지 비교하려고 기억해요
  els.eventDialog.showModal();
  (els.formTitleField.hidden ? els.formTitleChoice : els.formTitle).focus();
}

function handleEventSubmit(e) {
  e.preventDefault(); // 페이지가 새로고침되지 않도록

  const date = els.formDate.value;
  const typeId = getSelectedTypeId();
  const type = typeId ? getEventType(typeId) : null;
  const subject = (type && type.useSubject && els.formSubject.value) || null;
  // 기간: 종료일이 시작일과 같으면 하루 일정으로 저장해요.
  const rangeEnd = els.formRangeToggle.checked ? els.formEndDate.value : '';
  const endDate = rangeEnd && rangeEnd > date ? rangeEnd : null;
  // 교시 칸이 보일 때만 교시를 저장 (안 골랐으면 없음)
  const period = !els.formPeriodField.hidden && els.formPeriod.value ? Number(els.formPeriod.value) : null;
  const title = getFormTitle();
  // 메모: 앞뒤 공백만 지우고 가운데 줄바꿈은 그대로 (공백뿐이면 없는 것으로)
  const memo = els.formMemo.value.trim();

  // 빠진 값이 있으면 저장하지 않고 안내 문구를 보여 줍니다.
  let error = '';
  const subjectRequired = type && type.useSubject;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) error = '날짜를 선택해 주세요.';
  else if (els.formRangeToggle.checked && !rangeEnd) error = '종료일을 선택해 주세요.';
  else if (rangeEnd && rangeEnd < date) error = '종료일은 시작일보다 앞일 수 없어요.';
  else if (!type) error = '종류를 선택해 주세요.';
  else if (type.rangeOnly && !endDate) error = '정기고사는 이틀 이상이에요. 하루 시험은 모의고사로 만들어 주세요.';
  else if (subjectRequired && subjects.length === 0 && !subject) {
    error = "과목이 없어요. 범례의 '+ 과목 추가'로 먼저 과목을 만들어 주세요.";
  } else if (subjectRequired && !subject) error = '과목을 선택해 주세요.';
  // 이름은 비워 둬도 돼요. (화면에는 과목이나 종류 이름이 대신 보여요)
  if (error) {
    els.formError.textContent = error;
    return;
  }

  // 정기고사의 시험 시간표 (기간 밖 날짜는 지워져요)
  const examSlots = type.examSchedule ? collectExamSlots(date, endDate) : null;

  if (editingId) {
    // 수정: 기존 일정의 내용만 바꿉니다.
    const target = events.find((ev) => ev.id === editingId);
    if (target) {
      // 다른 날로 옮기면, 원래 날에서 정해 둔 순서는 의미가 없으니 지워요.
      // (옮겨 간 날에서는 기본 순서대로 알맞은 자리에 들어가요)
      // 기간 일정은 위에 고정이라 하루 안 순서도 필요 없어요.
      if (target.date !== date || endDate) delete target.dayOrder;
      Object.assign(target, { date, type: typeId, subject, title });
      if (endDate) target.endDate = endDate;
      else delete target.endDate;
      if (period) target.period = period;
      else delete target.period;
      if (memo) target.memo = memo;
      else delete target.memo;
      if (examSlots) target.examSlots = examSlots;
      else delete target.examSlots;
    }
  } else {
    // 추가
    const newEvent = { id: createId(), date, type: typeId, subject, title, createdAt: Date.now() };
    if (endDate) newEvent.endDate = endDate;
    if (period) newEvent.period = period;
    if (memo) newEvent.memo = memo;
    if (examSlots) newEvent.examSlots = examSlots;
    events.push(newEvent);
  }
  saveEvents();
  els.eventDialog.close();

  // 저장한 날짜가 있는 달로 이동하고, 일정 목록 창도 그 날짜로 바꿔 보여 줍니다.
  // (수정하면서 날짜를 다른 달로 옮겼을 때도 바로 확인할 수 있게)
  // 단, 기간 일정이 지금 보는 달에 걸쳐 있으면 달을 옮기지 않아요.
  const lastKey = endDate || date;
  const viewFirst = toDateKey(new Date(state.year, state.month, 1));
  const viewLast = toDateKey(new Date(state.year, state.month + 1, 0));
  if (endDate && date <= viewLast && lastKey >= viewFirst) {
    renderCalendar();
  } else {
    const saved = parseDateKey(date);
    setMonth(saved.getFullYear(), saved.getMonth());
  }
  renderDdayList(); // D-day 일정의 날짜나 내용이 바뀌었을 수 있으니 목록도 새로
  if (els.dayDialog.open) {
    // 보고 있던 날이 기간 안에 있으면 그 날의 창을 유지해요.
    if (!(openDayKey >= date && openDayKey <= lastKey)) openDayKey = date;
    renderDayDialog();
  }
}

// ---------------------------------------------------------
// 8-1. 백업: JSON 파일로 내보내기 / 가져오기
// ---------------------------------------------------------
const BACKUP_APP_NAME = 'student-calendar'; // 이 앱에서 만든 백업 파일인지 알아보는 표시
// 1: 일정만 / 2: 일정 + 과목 목록 / 3: 일정 + 과목 목록 + 시간표 / 4: 시험이 정기고사·모의고사로 나뉨 / 5: 반복 일정
// (반복 일정 기능은 없앴지만, 버전 5 백업의 반복 일정은 가져올 때 날짜마다 하루 일정으로 바꿔 읽어요)
const BACKUP_VERSION = 5;

// 예전(버전 5) 백업의 반복 규칙 검사. 틀리면 null (= 시작일의 하루 일정으로 읽어요)
// 맞으면 가져올 때 expandOldRepeatEvents로 날짜마다 하루 일정으로 바꿔요.
function normalizeImportedRepeat(raw, startDate) {
  const isDate = (key) =>
    typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && toDateKey(parseDateKey(key)) === key;
  if (!raw || typeof raw !== 'object' || !isDate(raw.until) || raw.until < startDate) return null;
  if (raw.freq !== 'weekly' && raw.freq !== 'monthly') return null;

  const repeat = { freq: raw.freq, until: raw.until, skipHolidays: raw.skipHolidays === true };
  if (raw.freq === 'weekly') {
    const days = Array.isArray(raw.weekdays) ? raw.weekdays : [];
    repeat.weekdays = [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
    if (repeat.weekdays.length === 0) return null;
  }
  repeat.excludedDates = Array.isArray(raw.excludedDates) ? raw.excludedDates.filter(isDate) : [];
  repeat.dayOrders = {};
  Object.entries(raw.dayOrders && typeof raw.dayOrders === 'object' ? raw.dayOrders : {}).forEach(([key, order]) => {
    if (isDate(key) && typeof order === 'number') repeat.dayOrders[key] = order;
  });
  return repeat;
}

// 백업에 넣을 내용: 일정 전체, 과목 목록, 시간표 (D-day 설정, 교시, 정한 순서, 메모도 함께)
// 백업 파일과 백업 코드가 똑같은 내용을 써요.
function getBackupData() {
  return {
    app: BACKUP_APP_NAME,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    subjects: subjects,
    timetable: timetable,
    events: events,
  };
}

// 지금 데이터를 파일로 저장
function exportEvents() {
  // 사람이 열어 봐도 읽기 쉽게 줄바꿈·들여쓰기를 넣어서 저장
  const blob = new Blob([JSON.stringify(getBackupData(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  // 보이지 않는 링크를 만들어 눌러서 파일을 내려받게 합니다.
  const link = document.createElement('a');
  link.href = url;
  link.download = `달력 백업(${getTodayKey()}).json`; // 예: 달력 백업(2026-10-30).json
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// 파일에서 읽은 일정 하나를 검사하고 앱이 쓰는 모양으로 다듬습니다.
// 날짜·내용이 없거나 형식이 틀리면 null (= 건너뜀)
function normalizeImportedEvent(original, usedIds) {
  if (!original || typeof original !== 'object') return null;
  // 예전 백업의 '시험'은 지금 종류로 바꿔서 읽어요. (파일 내용 자체는 건드리지 않아요)
  const raw = { ...original };
  migrateOldExam(raw);
  if (typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  // '2026-13-45'처럼 모양은 맞지만 없는 날짜도 걸러냅니다. (Date로 바꿨다가 되돌렸을 때 그대로여야 진짜 날짜)
  if (toDateKey(parseDateKey(raw.date)) !== raw.date) return null;
  if (raw.title !== undefined && typeof raw.title !== 'string') return null; // 이름은 비어 있어도 돼요

  // 모르는 종류면 마지막 종류('기타')로
  const type = EVENT_TYPES.some((t) => t.id === raw.type) ? raw.type : EVENT_TYPES[EVENT_TYPES.length - 1].id;
  const useSubject = getEventType(type).useSubject;

  // id가 없거나 겹치면 새로 만들어 줘요.
  let id = typeof raw.id === 'string' && raw.id && !raw.id.includes('@') ? raw.id : createId();
  while (usedIds.has(id)) id = createId();
  usedIds.add(id);

  const event = {
    id,
    date: raw.date,
    type,
    subject: useSubject && typeof raw.subject === 'string' ? raw.subject : null,
    title: (raw.title || '').trim().slice(0, 100),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
  if (raw.dday === true) {
    event.dday = true;
    event.ddayOrder = typeof raw.ddayOrder === 'number' ? raw.ddayOrder : Date.now();
    // 상단 고정한 시각 (없는 예전 백업도 그대로 읽혀요)
    if (typeof raw.ddayPinned === 'number') event.ddayPinned = raw.ddayPinned;
  }
  // 교시: 교시를 쓰는 종류이고 1~10 사이 정수일 때만
  if (getEventType(type).periods && Number.isInteger(raw.period) && raw.period >= 1 && raw.period <= 10) {
    event.period = raw.period;
  }
  // 기간 일정의 종료일: 진짜 날짜이고 시작일보다 뒤일 때만 (없는 예전 백업도 그대로 읽혀요)
  const validEnd =
    typeof raw.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.endDate) &&
    toDateKey(parseDateKey(raw.endDate)) === raw.endDate && raw.endDate > raw.date;
  if (validEnd) {
    event.endDate = raw.endDate;
    // 수행평가 기간 일정의 교시는 저장하지 않아요. (날마다 시간표에서 찾아요)
    if (getEventType(type).useTimetable) delete event.period;
    // 정기고사의 시험 시간표: 기간 안의 날짜, 1~3교시, 과목 이름이 있는 칸만 받아요.
    if (getEventType(type).examSchedule && raw.examSlots && typeof raw.examSlots === 'object') {
      const slots = {};
      Object.keys(raw.examSlots).forEach((key) => {
        if (key < raw.date || key > raw.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        const day = raw.examSlots[key];
        if (!day || typeof day !== 'object') return;
        Object.keys(day).forEach((p) => {
          const period = Number(p);
          const subject = day[p];
          if (!Number.isInteger(period) || period < 1 || period > EXAM_SLOT_PERIODS) return;
          if (typeof subject !== 'string' || !subject.trim()) return;
          if (!slots[key]) slots[key] = {};
          slots[key][period] = subject.trim().slice(0, 20);
        });
      });
      if (Object.keys(slots).length > 0) event.examSlots = slots;
    }
  } else if (getEventType(type).rangeOnly) {
    event.type = 'exam'; // 종료일이 잘못된 정기고사는 하루 일정인 모의고사로 읽어요
  }
  // 날짜 창에서 정한 순서 (기간 일정에는 없어요)
  if (typeof raw.dayOrder === 'number' && !validEnd) event.dayOrder = raw.dayOrder;
  // 예전 반복 규칙: 수행평가·기타의 하루 일정만. parseBackup에서 날짜마다 하루 일정으로 바꿔요.
  // ('이 일정만' 고친 날의 seriesId는 더 쓰지 않으니 받지 않아요)
  if (!validEnd && OLD_REPEATABLE_TYPE_IDS.includes(type)) {
    const repeat = normalizeImportedRepeat(raw.repeat, raw.date);
    if (repeat) event.repeat = repeat;
  }
  // 메모 (없는 예전 백업도 그대로 읽혀요)
  if (typeof raw.memo === 'string' && raw.memo.trim()) event.memo = raw.memo.trim().slice(0, 1000);
  return event;
}

// 백업 내용(글자)을 일정 목록으로 바꿉니다. 이 앱의 백업이 아니면 오류를 던져요.
// (파일에서 읽은 글자와, 백업 코드를 풀어 낸 글자를 똑같이 이 함수로 검사해요)
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error('JSON 형식이 아니에요.');
  }
  // { events: [...] } 모양이 기본이지만, 일정 배열만 들어 있는 파일도 받아 줘요.
  const list = Array.isArray(data) ? data : data && Array.isArray(data.events) ? data.events : null;
  if (!list) throw new Error('달력 백업이 아니에요.');

  const usedIds = new Set();
  const normalized = list
    .map((raw) => normalizeImportedEvent(raw, usedIds))
    .filter(Boolean);
  // 과목 목록이 들어 있는 백업(버전 2부터)이면 과목도 가져와요. 없으면 null (= 지금 과목 유지)
  const importedSubjects =
    data && Array.isArray(data.subjects) ? normalizeSubjectList(data.subjects) : null;
  // 시간표가 들어 있는 백업(버전 3부터)이면 시간표도 가져와요. 없으면 null (= 지금 시간표 유지)
  const importedTimetable = data ? normalizeTimetable(data.timetable) : null;

  // 예전 반복 일정은 날짜마다 하루 일정으로 바꿔요. (교시는 가져올 시간표 기준)
  // 날짜가 하나도 없는 반복 일정은 저절로 빠져요.
  const imported = expandOldRepeatEvents(normalized, importedTimetable || timetable);
  // 바꾸면서 만든 id가 혹시 겹치면 새로 만들어 줘요.
  const expandedIds = new Set();
  imported.forEach((ev) => {
    while (expandedIds.has(ev.id)) ev.id = createId();
    expandedIds.add(ev.id);
  });
  // 백업을 만든 시각 (확인 창에 보여 줘요, 없거나 틀리면 null)
  const exportedAt = data && typeof data.exportedAt === 'string' && !Number.isNaN(Date.parse(data.exportedAt))
    ? new Date(data.exportedAt)
    : null;
  return { imported, skipped: list.length - normalized.length, importedSubjects, importedTimetable, exportedAt };
}

// 고른 파일을 읽어서, 확인을 받은 뒤 기존 일정을 덮어씁니다.
async function importEventsFromFile(file) {
  let result;
  try {
    result = parseBackup(await file.text());
  } catch (e) {
    alert(`가져오지 못했어요.\n${e.message}`);
    return;
  }
  applyBackup(result, `'${file.name}' 파일`, '파일');
}

// 읽어 낸 백업을 확인 창을 거쳐 지금 데이터에 덮어써요. 가져왔으면 true, 그만두었으면 false.
//   sourceLabel: 확인 창 첫 줄에 쓸 이름 (예: "'달력 백업(2026-12-01).json' 파일")
//   sourceWord: '파일' 또는 '코드' (예: '시간표도 코드 내용으로 바뀌어요')
function applyBackup(result, sourceLabel, sourceWord) {
  const { imported, skipped, importedSubjects, importedTimetable } = result;

  // 쓸 수 있는 일정이 하나도 없으면 기존 일정을 지우지 않도록 여기서 멈춰요.
  // 다만 일정이 원래 없고 시간표나 과목만 있는 백업은 정상 백업이니 가져올 수 있어요.
  const hasOtherData = importedTimetable || (importedSubjects && importedSubjects.length > 0);
  if (imported.length === 0 && (skipped > 0 || !hasOtherData)) {
    alert(`가져올 수 있는 일정이 없어요. ${sourceWord} 내용을 확인해 주세요.`);
    return false;
  }

  let message = `${sourceLabel}의 일정 ${imported.length}개를 가져올까요?\n\n`;
  if (skipped > 0) message += `(형식이 맞지 않는 일정 ${skipped}개는 건너뛰어요)\n\n`;
  message += events.length > 0
    ? `⚠️ 지금 저장된 일정 ${events.length}개는 모두 지워지고 ${sourceWord} 내용으로 바뀌어요.\n필요하면 먼저 '코드 복사'나 '파일 내보내기'로 백업해 두세요.`
    : '지금 저장된 일정은 없어요.';
  if (importedSubjects) {
    message += `\n\n과목 목록도 ${sourceWord}에 있는 과목 ${importedSubjects.length}개로 바뀌어요.`;
  }
  if (importedTimetable) {
    message += `\n\n시간표도 ${sourceWord} 내용으로 바뀌어요.`;
  }
  if (!confirm(message)) return false;

  hideUndoToast(); // 일정 전체가 바뀌니 되돌리기는 취소해요
  events = imported;
  saveEvents();
  if (importedSubjects) {
    subjects = importedSubjects;
    saveSubjects();
  }
  if (importedTimetable) {
    timetable = importedTimetable;
    saveTimetable();
  }
  renderLegend();
  renderCalendar();
  renderDdayList();
  renderTimetable();
  alert(`일정 ${imported.length}개를 가져왔어요.`);
  return true;
}

// ---------------------------------------------------------
// 8-1-1. 백업 코드: 백업 내용을 글자 한 줄로 복사 / 붙여넣기 (기기 사이를 오갈 때)
//    코드 모양: '달력백업:' + 방식 글자 1개 + 내용
//      k = 꼭 필요한 것만 골라 한글·한자로 아주 짧게 줄인 것 (줄이고 푸는 일은 backup-code.js가 해요)
//      z, j = 예전 방식 (z는 압축한 것, j는 압축하지 않은 것). 새로 만들지는 않고, 전에 복사해 둔 코드를 읽을 때만 써요.
//    풀어 낸 내용은 백업 파일과 같은 모양이라 parseBackup으로 똑같이 검사하고 덮어써요.
// ---------------------------------------------------------
const BACKUP_CODE_PREFIX = '달력백업:';
const INFO_TOAST_MS = 2500; // 안내 알림을 보여 주는 시간
// 코드가 잘렸거나 바뀌었을 때의 안내 (여러 곳에서 같은 말을 써요)
const BROKEN_CODE_MESSAGE = '코드가 잘렸거나 일부가 바뀌었어요. 처음부터 끝까지 빠짐없이 복사했는지 확인해 주세요.';

// 지금 데이터를 백업 코드로. 만든 코드를 바로 다시 풀어 보고, 그대로 돌아오지 않으면 오류를 던져요.
function createBackupCode() {
  // 예전에 저장한 일정도 같은 모양이 되도록, 가져올 때와 똑같이 다듬은 뒤에 줄여요.
  const data = getBackupData();
  const { imported, importedSubjects, importedTimetable } = parseBackup(JSON.stringify(data));
  const code = packBackup({
    exportedAt: data.exportedAt,
    subjects: importedSubjects,
    timetable: importedTimetable,
    events: imported,
  });
  const restored = unpackBackup(code);
  if (!restored || packBackup(restored) !== code) throw new Error('백업 코드 확인 실패');
  return `${BACKUP_CODE_PREFIX}k${code}`;
}

// 예전 코드(z, j) 읽기: base64 글자 → 바이트
function base64ToBytes(text) {
  const binary = atob(text); // base64가 아니면 오류
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

// 예전 코드(z)의 압축 풀기 (브라우저에 들어 있는 DecompressionStream 사용)
async function pipeBytes(bytes, stream) {
  const piped = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}


// 붙여 넣은 글자에서 백업 내용(JSON 글자)을 꺼내요. 잘못된 코드면 오류를 던져요.
async function readBackupCode(input) {
  let text = input.trim();
  // 백업 파일 내용을 그대로 붙여 넣었으면 그대로 써요.
  if (text.startsWith('{') || text.startsWith('[')) return text;
  // 메신저가 긴 글자를 여러 줄로 나누거나 띄어쓰기를 넣어도 읽히게 빈칸은 모두 빼요.
  text = text.normalize('NFC').replace(/[\s\u200b\u2060]+/g, ''); // (눈에 안 보이는 빈칸과, 첫소리·가운뎃소리로 풀린 한글도 바로잡아요)
  if (!text) throw new Error('코드를 붙여 넣어 주세요.');
  if (!text.startsWith(BACKUP_CODE_PREFIX)) {
    throw new Error(`달력 백업 코드가 아니에요. '${BACKUP_CODE_PREFIX}'로 시작하는 코드를 붙여 넣어 주세요.`);
  }
  const kind = text[BACKUP_CODE_PREFIX.length];
  const body = text.slice(BACKUP_CODE_PREFIX.length + 1);
  if (kind === 'k') {
    const data = unpackBackup(body);
    if (!data) throw new Error(BROKEN_CODE_MESSAGE);
    return JSON.stringify({ app: BACKUP_APP_NAME, version: BACKUP_VERSION, ...data });
  }
  if (kind !== 'z' && kind !== 'j') throw new Error(BROKEN_CODE_MESSAGE);

  let bytes;
  try {
    bytes = base64ToBytes(body);
  } catch (e) {
    throw new Error(BROKEN_CODE_MESSAGE);
  }
  if (kind === 'z') {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('이 브라우저는 압축된 코드를 읽지 못해요. 브라우저를 최신 버전으로 업데이트해 주세요.');
    }
    try {
      bytes = await pipeBytes(bytes, new DecompressionStream('deflate'));
    } catch (e) {
      throw new Error(BROKEN_CODE_MESSAGE); // 잘린 압축 내용은 풀다가 오류가 나요
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (e) {
    throw new Error(BROKEN_CODE_MESSAGE);
  }
}

// '코드 복사': 바로 복사하고 알림. 브라우저가 복사를 막으면 코드를 창에 보여 줘서 직접 복사하게 해요.
async function copyBackupCode() {
  let code;
  try {
    code = createBackupCode();
  } catch (e) {
    alert('백업 코드를 만들지 못했어요. 파일 내보내기를 이용해 주세요.');
    return;
  }
  try {
    await writeClipboard(code);
    showCopiedToast();
  } catch (e) {
    openCodeDialog('show', code);
  }
}

// 클립보드에 쓰기. 브라우저가 막거나, 대답 없이 오래 기다리게 하면(1.5초) 실패로 봐요.
const CLIPBOARD_TIMEOUT_MS = 1500;
function writeClipboard(text) {
  if (!navigator.clipboard || !window.isSecureContext) return Promise.reject(new Error('복사 기능 없음'));
  return Promise.race([
    navigator.clipboard.writeText(text),
    new Promise((resolve, reject) => setTimeout(() => reject(new Error('시간 초과')), CLIPBOARD_TIMEOUT_MS)),
  ]);
}

function showCopiedToast() {
  showInfoToast(`백업 코드를 복사했어요 (일정 ${events.length}개)`);
}

// 백업 코드 창 열기
//   mode 'paste': 코드를 붙여 넣고 가져오기 / 'show': 자동 복사가 막혔을 때 코드를 보여 주기
function openCodeDialog(mode, code) {
  const isShow = mode === 'show';
  els.codeDialog.dataset.mode = mode;
  els.codeDialogTitle.textContent = isShow ? '백업 코드' : '백업 코드 붙여넣기';
  els.codeDialogHint.textContent = isShow
    ? "자동으로 복사하지 못했어요. '복사'를 누르거나, 아래 코드를 모두 선택해서 복사하세요."
    : "다른 기기의 달력에서 '코드 복사'로 복사한 코드를 붙여 넣으세요.";
  els.codeText.value = isShow ? code : '';
  els.codeText.readOnly = isShow;
  els.codeSubmit.textContent = isShow ? '복사' : '가져오기';
  els.codeCancel.textContent = isShow ? '닫기' : '취소';
  els.codeError.textContent = '';
  els.codeDialog.showModal();
  els.codeText.focus();
  if (isShow) els.codeText.select();
}

// 창의 '가져오기' / '복사' 버튼
async function handleCodeSubmit(e) {
  e.preventDefault();
  els.codeError.textContent = '';

  // 보기 모드: 코드 전체를 골라서 복사
  if (els.codeDialog.dataset.mode === 'show') {
    els.codeText.focus();
    els.codeText.select();
    let copied = false;
    try {
      await writeClipboard(els.codeText.value);
      copied = true;
    } catch (err) {
      els.codeText.focus();
      els.codeText.select();
      // 예전 방식의 복사 (고른 글자를 복사). 이것도 안 되면 직접 복사하도록 안내해요.
      try {
        copied = document.execCommand('copy');
      } catch (err2) {
        copied = false;
      }
    }
    if (copied) {
      els.codeDialog.close();
      showCopiedToast();
    } else {
      els.codeError.textContent = '복사하지 못했어요. 코드를 길게 누르거나 Ctrl+C로 직접 복사해 주세요.';
    }
    return;
  }

  // 붙여넣기 모드: 코드를 풀어서 검사한 뒤 확인 창을 거쳐 덮어쓰기
  let result;
  try {
    result = parseBackup(await readBackupCode(els.codeText.value));
  } catch (err) {
    els.codeError.textContent = err.message;
    return;
  }
  const when = result.exportedAt
    ? `${formatShortDate(toDateKey(result.exportedAt))} ${String(result.exportedAt.getHours()).padStart(2, '0')}:${String(result.exportedAt.getMinutes()).padStart(2, '0')}에 만든 코드`
    : '이 코드';
  if (applyBackup(result, when, '코드')) els.codeDialog.close();
}

// 잠깐 떴다가 사라지는 안내 알림 (아래에서 올라왔다가 내려가며 사라져요)
let infoToastTimer = null;
function showInfoToast(text) {
  clearTimeout(infoToastTimer);
  els.infoToast.getAnimations().forEach((a) => a.cancel());
  els.infoToast.textContent = text;
  els.infoToast.hidden = false;
  // 삭제 되돌리기 알림이 떠 있으면 그 위에 보이게 올려요.
  els.infoToast.classList.toggle('raised', !els.undoToast.hidden && els.undoToast.parentElement === document.body);
  const ms = getMotionMs();
  if (ms) {
    els.infoToast.animate(
      [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }],
      { duration: ms, easing: 'ease' }
    );
  }
  infoToastTimer = setTimeout(() => {
    if (!ms) {
      els.infoToast.hidden = true;
      return;
    }
    els.infoToast.animate(
      [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 12px' }],
      { duration: ms, easing: 'ease', fill: 'forwards' }
    );
    infoToastTimer = setTimeout(() => {
      els.infoToast.hidden = true;
      els.infoToast.getAnimations().forEach((a) => a.cancel());
    }, ms);
  }, INFO_TOAST_MS);
}

// ---------------------------------------------------------
// 8-2. 일정 검색 (돋보기 버튼 또는 F 키)
//    - 검색어는 일정 내용(title)과 메모(memo)에서 찾아요.
//      대소문자와 띄어쓰기는 무시해요. ('수행 평가'로 '수행평가'도 찾아요)
//    - 과목 버튼을 켜면 그 과목 일정만 남겨요. 여러 개를 켜면 그중 하나라도 맞으면 보여요.
//      정기고사는 시험 시간표에 그 과목이 있으면 나와요.
//    - 검색어와 과목을 함께 쓰면 둘 다 맞는 일정만 보여요.
//    - 결과는 날짜 순서(오래된 날짜부터)예요. 누르면 그 날짜로 이동해요.
//    - 저장하는 데이터는 없어요. 창을 다시 열면 마지막 검색이 그대로 남아 있어요(새로고침하면 사라짐).
// ---------------------------------------------------------
const searchSelectedSubjects = new Set(); // 켜 둔 과목 이름
const SEARCH_SNIPPET_BEFORE = 12; // 메모 미리보기에서 찾은 단어 앞에 보여 줄 글자 수

// 비교용 글자: 띄어쓰기(줄바꿈 포함)를 빼고 소문자로
function normalizeSearchText(text) {
  return text.replace(/\s+/g, '').toLowerCase();
}

// text 안에서 검색어가 나온 자리들: [{ start, end }] (원래 글자 기준, 띄어쓰기 무시)
// 예: text '수행 평가', 검색어 '수행평가' → [{ start: 0, end: 5 }]
function findSearchMatches(text, query) {
  const needle = normalizeSearchText(query);
  if (!needle) return [];
  // 띄어쓰기를 뺀 글자와, 그 글자가 원래 몇 번째 글자였는지를 같이 기억해요.
  let packed = '';
  const origin = [];
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue;
    packed += text[i].toLowerCase();
    origin.push(i);
  }
  const matches = [];
  let from = 0;
  while (from <= packed.length - needle.length) {
    const found = packed.indexOf(needle, from);
    if (found < 0) break;
    matches.push({ start: origin[found], end: origin[found + needle.length - 1] + 1 });
    from = found + needle.length;
  }
  return matches;
}

// 글자를 넣되, 찾은 부분은 <mark>로 칠해요. (사용자가 쓴 글자는 textContent로만 넣어요)
function appendHighlighted(el, text, query) {
  let last = 0;
  findSearchMatches(text, query).forEach(({ start, end }) => {
    if (start > last) el.append(text.slice(last, start));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(start, end);
    el.append(mark);
    last = end;
  });
  if (last < text.length) el.append(text.slice(last));
}

// 정기고사 시험 시간표에서 켜 둔 과목이 있는 칸들: [{ dateKey, period, subject }] (날짜·교시 순서)
function getMatchedExamSlots(event) {
  const found = [];
  Object.keys(event.examSlots || {}).sort().forEach((dateKey) => {
    const slots = event.examSlots[dateKey];
    Object.keys(slots).map(Number).sort((a, b) => a - b).forEach((period) => {
      if (searchSelectedSubjects.has(slots[period])) found.push({ dateKey, period, subject: slots[period] });
    });
  });
  return found;
}

// 켜 둔 과목에 맞는 일정인지
function matchesSearchSubjects(event) {
  if (searchSelectedSubjects.size === 0) return true;
  if (event.subject && searchSelectedSubjects.has(event.subject)) return true;
  return getMatchedExamSlots(event).length > 0;
}

// 검색어에 맞는 일정인지 (내용 또는 메모)
function matchesSearchQuery(event, query) {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return normalizeSearchText(event.title).includes(needle) ||
    normalizeSearchText(event.memo || '').includes(needle);
}

// 과목 버튼 만들기 (범례 순서, 과목 색 동그라미 + 이름)
function renderSearchSubjects() {
  // 그사이 삭제되었거나 이름이 바뀐 과목은 켜 둔 목록에서 빼요.
  [...searchSelectedSubjects].forEach((name) => {
    if (!subjects.some((s) => s.name === name)) searchSelectedSubjects.delete(name);
  });
  els.searchSubjects.hidden = subjects.length === 0;
  els.searchSubjects.replaceChildren(
    ...subjects.map((subject) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-chip';
      btn.setAttribute('aria-pressed', searchSelectedSubjects.has(subject.name) ? 'true' : 'false');
      const label = document.createElement('span');
      label.textContent = subject.name;
      btn.append(createMarker('dot', subject.color), label);
      btn.addEventListener('click', () => {
        if (searchSelectedSubjects.has(subject.name)) searchSelectedSubjects.delete(subject.name);
        else searchSelectedSubjects.add(subject.name);
        btn.setAttribute('aria-pressed', searchSelectedSubjects.has(subject.name) ? 'true' : 'false');
        renderSearchResults();
      });
      return btn;
    })
  );
}

// 메모 미리보기 (줄바꿈은 그대로, 화면에는 2줄까지 보이고 넘치면 …)
//   - 보통은 메모 처음부터 보여 줘요.
//   - 찾은 단어가 메모 뒤쪽(셋째 줄 이후나 앞 40글자 뒤)에 있으면, 그 단어가 보이도록
//     그 줄의 조금 앞부터 '…'를 붙여 보여 줘요.
const SEARCH_MEMO_HEAD = 40;
function getMemoPreview(memo, query) {
  const first = findSearchMatches(memo, query)[0];
  if (!first) return memo;
  const linesBefore = memo.slice(0, first.start).split('\n').length - 1;
  if (linesBefore < 2 && first.start < SEARCH_MEMO_HEAD) return memo;
  const lineStart = memo.lastIndexOf('\n', first.start - 1) + 1;
  const start = Math.max(lineStart, first.start - SEARCH_SNIPPET_BEFORE);
  return `…${memo.slice(start)}`;
}

// 결과 한 줄: [모양] 과목 내용 / 날짜 · 종류 · 교시 / (시험 과목) / (메모 미리보기)
function createSearchItem(ev, query) {
  const type = getEventType(ev.type);
  const examSlots = searchSelectedSubjects.size > 0 ? getMatchedExamSlots(ev) : [];

  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'search-item';
  btn.title = '이 날짜로 이동';
  // 정기고사를 과목으로 찾았으면 그 과목 시험 날짜로, 아니면 일정의 (시작) 날짜로 이동해요.
  const targetKey = examSlots.length > 0 ? examSlots[0].dateKey : ev.date;
  btn.addEventListener('click', () => {
    els.searchDialog.close();
    goToDate(targetKey);
  });

  const title = document.createElement('span');
  title.className = 'search-title';
  title.append(createMarker(type.shape, getEventColor(ev), getMarkerNumber(ev)));
  const titleText = document.createElement('span');
  titleText.className = 'search-title-text';
  if (type.useSubject && ev.subject) {
    const subject = document.createElement('span');
    subject.className = 'search-subject';
    subject.textContent = `${ev.subject} `;
    titleText.append(subject);
  }
  if (ev.title) appendHighlighted(titleText, ev.title, query);
  else titleText.append(type.label); // 이름을 비워 둔 일정 (과목은 앞에 이미 적혀 있어요)
  title.append(titleText);

  const meta = document.createElement('span');
  meta.className = 'search-meta';
  const dateText = isRangeEvent(ev) ? formatRangeLabel(ev.date, ev.endDate) : formatShortDate(ev.date);
  meta.textContent = `${dateText} · ${type.label}${ev.period ? ` · ${ev.period}교시` : ''}`;

  btn.append(title, meta);

  // 정기고사: 켜 둔 과목의 시험 날짜와 교시. 날마다 과목 색 동그라미를 붙여요.
  //   (예: ● 11월 10일 (화) 1교시 문학  ● 11월 12일 (목) 2교시 문학)
  if (examSlots.length > 0) {
    const exam = document.createElement('span');
    exam.className = 'search-exam';
    examSlots.forEach((slot) => {
      const item = document.createElement('span');
      item.className = 'search-day';
      item.append(
        createMarker('dot', getSubjectColor(slot.subject)),
        `${formatShortDate(slot.dateKey)} ${slot.period}교시 ${slot.subject}`
      );
      exam.append(item);
    });
    btn.append(exam);
  }

  // 수행평가 기간 일정: 날마다 시간표에서 찾은 교시를 달력과 같은 숫자 동그라미로 (예: 14일 ②  15일 ⑤)
  if (usesDailyPeriods(ev)) {
    const days = [];
    for (let key = ev.date; key <= ev.endDate; key = shiftDateKey(key, 1)) {
      const periods = getTimetablePeriods(ev.subject, key);
      if (periods.length > 0) days.push({ key, periods });
    }
    if (days.length > 0) {
      const color = getEventColor(ev);
      const line = document.createElement('span');
      line.className = 'search-exam';
      days.forEach(({ key, periods }) => {
        const item = document.createElement('span');
        item.className = 'search-day';
        item.append(formatShortDate(key));
        periods.forEach((period) => item.append(createMarker('circle', color, period)));
        line.append(item);
      });
      btn.append(line);
    }
  }

  // 메모가 있으면 항상 보여 줘요. (연필 아이콘 + 메모, 찾은 단어는 칠해요)
  if (ev.memo) {
    const memo = document.createElement('span');
    memo.className = 'search-memo';
    const text = document.createElement('span');
    text.className = 'search-memo-text';
    appendHighlighted(text, getMemoPreview(ev.memo, query), query);
    memo.append(createMemoIcon(), text);
    btn.append(memo);
  }

  li.append(btn);
  return li;
}

function renderSearchResults() {
  const query = els.searchInput.value;
  const hasQuery = normalizeSearchText(query) !== '';
  const hasSubjects = searchSelectedSubjects.size > 0;

  // 아무것도 고르지 않았으면 결과 대신 안내 문구
  if (!hasQuery && !hasSubjects) {
    els.searchResults.replaceChildren();
    els.searchCount.textContent = '';
    els.searchEmpty.hidden = false;
    els.searchEmpty.textContent = subjects.length > 0
      ? '일정 이름이나 메모에 적힌 단어를 입력하거나 과목을 골라 보세요.'
      : '일정 이름이나 메모에 적힌 단어를 입력해 보세요.';
    return;
  }

  // 날짜 순서 (기간 일정은 시작일 기준), 같은 날이면 기본 순서
  const found = events
    .filter((ev) => matchesSearchQuery(ev, query) && matchesSearchSubjects(ev))
    .sort((a, b) => a.date.localeCompare(b.date) || compareEvents(a, b));

  els.searchCount.textContent = found.length > 0 ? `${found.length}개` : '';
  els.searchEmpty.hidden = found.length > 0;
  els.searchEmpty.textContent = '찾는 일정이 없어요.';
  els.searchResults.replaceChildren(...found.map((ev) => createSearchItem(ev, query)));
}

// 창 열기: 지난번 검색어와 과목은 그대로 두고, 바뀐 일정에 맞춰 결과를 새로 그려요.
function openSearchDialog() {
  renderSearchSubjects();
  renderSearchResults();
  els.searchDialog.showModal();
  els.searchResults.scrollTop = 0;
  els.searchInput.focus();
  els.searchInput.select(); // 바로 새 검색어를 쳐 넣을 수 있게
}

// ---------------------------------------------------------
// 9. 달 이동
// ---------------------------------------------------------

// 보여 줄 달을 바꾸는 모든 곳(화살표, 오늘, 직접 입력, D-day, 일정 창 화살표)이 이 함수를 써요.
// 달이 실제로 바뀌면 날짜 칸들이 옆에서 부드럽게 밀려 들어오는 연출을 넣습니다.
//   미래 달로 가면 → 오른쪽에서, 과거 달로 가면 → 왼쪽에서 들어와요.
function setMonth(year, month) {
  // 몇 달 차이인지 계산해서 방향만 알아냅니다. (+1 = 앞으로, -1 = 뒤로, 0 = 그대로)
  const direction = Math.sign((year - state.year) * 12 + (month - state.month));
  state.year = year;
  state.month = month;
  renderCalendar();
  if (direction !== 0) playSlide(direction);
}

function playSlide(direction) {
  const grid = els.grid;
  grid.classList.remove('slide-next', 'slide-prev');
  // 빠르게 여러 번 눌러도 매번 처음부터 다시 움직이도록, 브라우저가 한 번 화면을 계산하게 합니다.
  void grid.offsetWidth;
  grid.classList.add(direction > 0 ? 'slide-next' : 'slide-prev');
}

// step이 -1이면 이전 달, +1이면 다음 달
function moveMonth(step) {
  // Date가 12월 → 다음 해 1월 같은 계산을 대신 해 줍니다.
  const moved = new Date(state.year, state.month + step, 1);
  setMonth(moved.getFullYear(), moved.getMonth());
}

function goToToday() {
  const now = new Date();
  setMonth(now.getFullYear(), now.getMonth());
}

// 연도·월 입력칸에 직접 입력한 값으로 이동합니다.
// 잘못된 값(빈칸, 13월, 범위 밖 연도 등)이면 원래 보고 있던 달로 되돌립니다.
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;

function goToInputMonth() {
  const year = Number(els.yearInput.value);
  const month = Number(els.monthInput.value);
  const isValid =
    Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX &&
    Number.isInteger(month) && month >= 1 && month <= 12;

  if (isValid) {
    setMonth(year, month - 1); // 다시 자바스크립트 기준(0~11)으로
  } else {
    renderCalendar(); // 잘못된 값이면 이 과정에서 입력칸이 원래 값으로 돌아갑니다.
  }
}

// ---------------------------------------------------------
// 9-1. 오늘 날짜·요일 + 현재 시각 (24시간제 '시:분', 마우스를 올리면 ':초'도 보여요)
// ---------------------------------------------------------

// '2026년 10월 31일 토요일' — 요일은 달력과 같은 색 (토 파랑, 일·공휴일 빨강)
// 연도·월·일·요일을 따로따로 만들어 두어서, 자리가 모자라면 하나씩 숨길 수 있게 해요.
// 날짜가 바뀔 때만 다시 만들어요.
function updateTodayDate() {
  const key = getTodayKey();
  if (els.todayDate.dataset.key === key) return;
  els.todayDate.dataset.key = key;

  const now = parseDateKey(key);
  const part = (className, text) => {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  };
  const weekday = part('td-weekday', `${WEEKDAY_NAMES[now.getDay()]}요일`);
  if (now.getDay() === 6) weekday.classList.add('sat');
  if (now.getDay() === 0 || holidayMap[key]) weekday.classList.add('sun');

  els.todayDate.replaceChildren(
    part('td-year', `${now.getFullYear()}년`),
    part('td-month', `${now.getMonth() + 1}월`),
    part('td-day', `${now.getDate()}일`),
    weekday
  );
  fitNow(); // 글자 길이가 바뀌었을 수 있으니 (예: 9월 → 10월) 다시 맞춰요
}

// 빈 공간에 들어가는 만큼만 날짜를 보여 줘요.
// 단계(level)가 높을수록 많이 보여요. 넓어질수록 시각 → 일 → 요일 → 월 → 연도 순으로 늘어나요.
//   4: 2026년 10월 31일 토요일 19:02
//   3: 10월 31일 토요일 19:02
//   2: 31일 토요일 19:02
//   1: 31일 19:02
//   0: 19:02
// 가장 많이 보이는 단계부터 하나씩 줄여 가며, 글자가 칸 밖으로 넘치지 않는 첫 단계를 골라요.
function fitNow() {
  for (let level = 4; level >= 0; level--) {
    els.now.dataset.level = level;
    if (els.now.scrollWidth <= els.now.clientWidth) return;
  }
}

function updateClock() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  els.clockHM.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  els.clockSec.textContent = `:${pad(now.getSeconds())}`;
  els.clock.dateTime = now.toISOString();

  // 달력을 켜 둔 채 자정이 지나면 '오늘' 표시, D-day 숫자, 시간표의 오늘 요일을 새로 계산해요.
  if (getTodayKey() !== renderedTodayKey) {
    holidayMap = buildHolidayMap();
    renderCalendar();
    renderDdayList();
    renderTimetable();
  }
  updateTodayDate();
}

// 창 크기가 바뀌거나 휴대폰을 가로/세로로 돌리면 날짜를 얼마나 보여 줄지 다시 맞춰요.
// (달력 판의 크기가 바뀌는 것을 지켜보다가 바뀔 때마다 fitNow 실행)
new ResizeObserver(() => fitNow()).observe(els.now.parentElement);

// 매초 정각(0.000초)에 맞춰 바뀌도록, 다음 초까지 남은 시간만큼 기다렸다가 다시 실행해요.
function startClock() {
  updateClock();
  setTimeout(startClock, 1000 - (Date.now() % 1000));
}

// ---------------------------------------------------------
// 10. 라이트/다크 모드
//    - 저장된 선택이 없으면 시스템 설정을 따릅니다. (CSS가 처리)
//    - 버튼을 누르면 <html data-theme="..."> 을 바꾸고 저장합니다.
// ---------------------------------------------------------
const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

// 지금 실제로 보이는 모드가 무엇인지 알아냅니다.
function getCurrentTheme() {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return systemDarkQuery.matches ? 'dark' : 'light';
}

// 테마 버튼 아이콘 (윤곽선만 있는 그림, 색은 글자색을 따라감)
const ICONS = {
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  sun:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/>' +
    '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  // 검색 버튼의 돋보기
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
};

// 버튼 아이콘을 "누르면 바뀔 모드" 기준으로 보여 줍니다.
// (지금 라이트 → 달 모양, 지금 다크 → 해 모양)
function updateThemeButton() {
  const isDark = getCurrentTheme() === 'dark';
  const label = isDark ? '라이트 모드로 전환' : '다크 모드로 전환';
  els.theme.innerHTML = isDark ? ICONS.sun : ICONS.moon;
  els.theme.setAttribute('aria-label', label);
  els.theme.title = `${label} (D)`;
}

// ---------------------------------------------------------
// 10-1. 키보드 단축키 (? 키로 안내 창을 열 수 있어요)
//   N: 새 일정 / ← →: 이전·다음 달 / Shift+← →: 작년·내년 / T: 오늘 / D: 라이트·다크 / F: 검색
//   Ctrl+V: 하루 일정 창에서 붙여넣기 / ?: 안내 창
//   - 입력칸에 글자를 쓰는 중이면 동작하지 않아요. (연·월 입력칸의 ← → 도 그대로)
//   - 한글 입력 상태에서도 되도록 글자(e.key) 대신 키 위치(e.code)로 알아봐요.
//   - 하루 일정 창이 열려 있으면 N, Ctrl+V, ? 만 동작해요. (← →는 그 창에서 전날·다음날 이동)
//   - 다른 창이 열려 있으면 동작하지 않아요. (안내 창에서 ?를 누르면 닫혀요)
// ---------------------------------------------------------
function isTypingTarget(el) {
  return Boolean(el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)));
}

function toggleShortcutDialog() {
  if (els.shortcutDialog.open) els.shortcutDialog.close();
  else els.shortcutDialog.showModal();
}

function handleShortcutKey(e) {
  if (e.defaultPrevented || e.altKey || e.isComposing || isTypingTarget(e.target)) return;
  if (rangeDrag) return; // 달력에서 기간을 끌어서 고르는 중

  const openDialogs = [...document.querySelectorAll('dialog[open]')];
  const onlyDayDialog = openDialogs.length === 1 && openDialogs[0] === els.dayDialog;
  const noDialog = openDialogs.length === 0;
  const isQuestion = (e.code === 'Slash' && e.shiftKey) || e.key === '?';

  // Ctrl+V (Mac은 Cmd+V): 하루 일정 창에서 복사해 둔 일정 붙여넣기
  if (e.ctrlKey || e.metaKey) {
    if (e.code === 'KeyV' && !e.shiftKey && onlyDayDialog && copiedEvent) {
      e.preventDefault();
      pasteEvent();
    }
    return;
  }

  // ?: 안내 창 열기 / 닫기
  if (isQuestion && !e.repeat) {
    const onlyShortcut = openDialogs.length === 1 && openDialogs[0] === els.shortcutDialog;
    if (noDialog || onlyDayDialog || onlyShortcut) {
      e.preventDefault();
      toggleShortcutDialog();
    }
    return;
  }

  // N: 새 일정 (하루 일정 창이 열려 있으면 그 날짜, 아니면 오늘)
  if (e.code === 'KeyN' && !e.shiftKey && !e.repeat && (noDialog || onlyDayDialog)) {
    e.preventDefault();
    if (noDialog) openDayKey = getTodayKey();
    openEventForm(null);
    return;
  }

  if (!noDialog) return; // 나머지는 창이 하나도 없을 때만

  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    const step = e.code === 'ArrowLeft' ? -1 : 1;
    moveMonth(e.shiftKey ? step * 12 : step);
  } else if (e.code === 'KeyT' && !e.shiftKey && !e.repeat) {
    e.preventDefault();
    goToToday();
  } else if (e.code === 'KeyD' && !e.shiftKey && !e.repeat) {
    e.preventDefault();
    toggleTheme();
  } else if (e.code === 'KeyF' && !e.shiftKey && !e.repeat) {
    e.preventDefault(); // F가 검색 입력칸에 글자로 들어가지 않게
    openSearchDialog();
  }
}

function applySavedTheme() {
  const saved = loadSetting(STORAGE_KEYS.theme);
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.dataset.theme = saved;
  }
  updateThemeButton();
}

function toggleTheme() {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  saveSetting(STORAGE_KEYS.theme, next);
  updateThemeButton();
}

// ---------------------------------------------------------
// 11. 시작하기: 버튼 연결 후 첫 화면 그리기
// ---------------------------------------------------------
els.prev.addEventListener('click', () => moveMonth(-1));
els.next.addEventListener('click', () => moveMonth(1));
els.today.addEventListener('click', goToToday);
els.theme.addEventListener('click', toggleTheme);

// 일정 검색 창: 돋보기 버튼으로 열고, 닫기 버튼·바깥 클릭·Esc로 닫혀요.
// 검색어를 칠 때마다(한글은 조합 중에도) 결과가 바로 바뀌어요.
els.searchBtn.innerHTML = ICONS.search; // 고정된 아이콘 그림이라 innerHTML을 써도 안전해요
els.searchBtn.addEventListener('click', openSearchDialog);
els.searchClose.addEventListener('click', () => els.searchDialog.close());
els.searchDialog.addEventListener('click', (e) => {
  if (isOutsideDialog(els.searchDialog, e)) els.searchDialog.close();
});
els.searchInput.addEventListener('input', renderSearchResults);
// 입력칸에서 Enter를 누르면 첫 번째 결과로 이동해요.
els.searchInput.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const first = els.searchResults.querySelector('.search-item');
  if (first) {
    e.preventDefault();
    first.click();
  }
});

// 연도·월 입력칸: Enter를 누르거나 다른 곳을 클릭하면('change') 그 달로 이동
// 칸을 누르면 숫자 전체가 선택돼서 바로 새 숫자를 쳐 넣을 수 있어요.
[els.yearInput, els.monthInput].forEach((input) => {
  input.addEventListener('change', goToInputMonth);
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur(); // Enter 후 입력칸에서 빠져나오기
  });
});

// 날짜 칸 클릭 → 그날의 일정 목록 창 (일정 위를 눌러도 그 아래 날짜의 창이 열려요)
// (칸이 매번 새로 만들어지므로, 칸마다가 아니라 달력 전체에 한 번만 연결합니다)
els.grid.addEventListener('click', (e) => {
  if (rangeDragJustEnded) return; // 끌어서 기간을 고른 직후의 클릭은 무시
  const cell = e.target.closest('.day') || getDayCellAt(e.clientX, e.clientY);
  if (cell) openDayDialog(cell.dataset.date);
});

// 달력에서 끌어서 기간 고르기
els.grid.addEventListener('pointerdown', handleRangeDragStart);
// 휴대폰에서 길게 누른 뒤 끌 때는 화면이 스크롤되지 않게, 길게 누른 순간 메뉴가 뜨지 않게 막아요.
els.grid.addEventListener('touchmove', (e) => {
  if (rangeDrag && rangeDrag.active) e.preventDefault();
}, { passive: false });
els.grid.addEventListener('contextmenu', (e) => {
  if (rangeDrag && rangeDrag.isTouch) e.preventDefault();
});
els.grid.addEventListener('keydown', (e) => {
  const cell = e.target.closest('.day');
  if (cell && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openDayDialog(cell.dataset.date);
  }
});

// 일정 목록 창: 닫기 버튼, 바깥(어두운 부분) 클릭으로 닫기, 일정 추가 버튼
// (일정을 끌다가 창 바깥에서 손을 뗐을 때는 닫지 않아요)
els.dayClose.addEventListener('click', () => els.dayDialog.close());
els.dayDialog.addEventListener('click', (e) => {
  if (e.target === els.dayDialog && !dragJustEnded) els.dayDialog.close();
});
els.addEvent.addEventListener('click', () => openEventForm(null));
els.pasteEvent.addEventListener('click', pasteEvent);

// 키보드 단축키, 단축키 안내 창 (닫기 버튼, 바깥 클릭, Esc로 닫혀요)
document.addEventListener('keydown', handleShortcutKey);
els.shortcutClose.addEventListener('click', () => els.shortcutDialog.close());
els.shortcutDialog.addEventListener('click', (e) => {
  if (isOutsideDialog(els.shortcutDialog, e)) els.shortcutDialog.close();
});
els.dayDialog.addEventListener('close', () => {
  expandedMemoIds.clear(); // 창을 닫으면 메모를 다시 접어요
  placeUndoToast(); // 되돌리기 알림은 남은 시간 동안 본문에서 계속 보여요
});
els.undoBtn.addEventListener('click', undoDelete);
// 창 폭이 바뀌면 메모 줄 수도 달라지니 '더 보기' 버튼을 다시 맞춰요.
window.addEventListener('resize', updateMemoToggles);

// 일정 목록 창: 양옆 화살표 버튼, 키보드 ← → 로 전날/다음날 이동
els.dayPrev.addEventListener('click', () => moveDay(-1));
els.dayNext.addEventListener('click', () => moveDay(1));
els.dayDialog.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') moveDay(-1);
  if (e.key === 'ArrowRight') moveDay(1);
});

// 일정 추가/수정 창: 취소, Esc, 바깥 클릭으로 닫혀요. (바깥 클릭은 바뀐 내용이 있으면 먼저 물어봐요)
// 누르기 시작한 곳과 뗀 곳이 모두 창 바깥일 때만 바깥 클릭으로 봐요.
els.eventDialog.addEventListener('pointerdown', (e) => {
  eventDialogPressedOutside = isOutsideDialog(els.eventDialog, e);
});
els.eventDialog.addEventListener('click', handleEventDialogOutsideClick);
els.eventForm.addEventListener('submit', handleEventSubmit);
els.formCancel.addEventListener('click', () => els.eventDialog.close());
// 날짜를 바꾸면 그 요일에 맞게 교시 목록(6교시/7교시)을 다시 만들어요.
els.formDate.addEventListener('change', updateTypeFields);
els.formRangeToggle.addEventListener('change', handleRangeToggle);
els.formEndDate.addEventListener('change', updateTypeFields); // 시험 시간표의 날짜 줄을 다시 만들어요
// 과목이나 교시를 직접 고르면 기억해 두고, 나머지 칸을 시간표에서 자동으로 골라요.
els.formSubject.addEventListener('change', () => {
  formTouched.subject = true;
  applyTimetableAutoSelect();
});
els.formPeriod.addEventListener('change', () => {
  formTouched.period = true;
  applyTimetableAutoSelect();
});

// 시간표: 등록/수정/완료 버튼, 전체 비우기
els.timetableRegister.addEventListener('click', toggleTimetableEditing);
els.timetableEdit.addEventListener('click', toggleTimetableEditing);
els.timetableClear.addEventListener('click', clearTimetable);
// 시간표 칸 클릭 → 작은 선택 창 (수정 모드의 칸에만 data-cell이 있어요)
els.timetableTable.addEventListener('click', (e) => {
  const cell = e.target.closest('[data-cell]');
  if (cell) openTimetablePicker(cell.dataset.cell, cell);
});

// 시간표 선택 창: 바깥 클릭으로 닫기, 직접 추가, 비우기
els.ttPicker.addEventListener('click', (e) => {
  if (e.target === els.ttPicker) els.ttPicker.close();
});
els.ttPickerAddToggle.addEventListener('click', () => {
  els.ttPickerAddToggle.hidden = true;
  els.ttPickerAddForm.hidden = false;
  els.ttPickerAddName.focus();
  // 입력칸이 나타나 창이 길어졌으니 화면 안에 들어오도록 다시 맞춰요.
  const anchor = els.timetableTable.querySelector(`[data-cell="${pickerCellKey}"]`);
  if (anchor) positionTimetablePicker(anchor);
});
els.ttPickerAddForm.addEventListener('submit', handleTimetableCustomAdd);
els.ttPickerClear.addEventListener('click', () => setTimetableCell(pickerCellKey, null));

// 끌어서 순서 바꾸기: 하루 일정 목록, 과목 목록
makeSortable(els.dayList, reorderDayEvents);
makeSortable(els.legendSubjects, reorderSubjects);

// 과목 추가/수정 창
els.addSubject.addEventListener('click', () => openSubjectForm(null));
els.subjectForm.addEventListener('submit', handleSubjectSubmit);
els.subjectCancel.addEventListener('click', () => els.subjectDialog.close());
els.subjectDelete.addEventListener('click', deleteSubject);
els.subjectColor.addEventListener('input', updateColorSelection); // '직접 고르기'로 색을 바꿨을 때

// 직접 모드를 고르지 않은 상태에서 시스템 설정이 바뀌면 버튼 아이콘도 맞춰 줍니다.
systemDarkQuery.addEventListener('change', updateThemeButton);

// 달력을 켜 둔 채 자정이 지나면, 다시 볼 때 '오늘'과 '지난 날짜'를 새로 계산합니다.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && getTodayKey() !== renderedTodayKey) {
    holidayMap = buildHolidayMap(); // 해가 바뀌었으면 공휴일 표시 범위도 다시 계산
    renderCalendar();
    renderDdayList(); // D-day 숫자도 하루씩 바뀌어야 하니까
    renderTimetable(); // 시간표의 오늘 요일 강조도
  }
});

// 백업 코드: 복사 / 붙여넣기 창 (취소 버튼, 바깥 클릭, Esc로 닫혀요)
els.copyCodeBtn.addEventListener('click', copyBackupCode);
els.pasteCodeBtn.addEventListener('click', () => openCodeDialog('paste'));
els.codeForm.addEventListener('submit', handleCodeSubmit);
els.codeCancel.addEventListener('click', () => els.codeDialog.close());
els.codeDialog.addEventListener('click', (e) => {
  if (isOutsideDialog(els.codeDialog, e)) els.codeDialog.close();
});
// 다시 붙여 넣으면 지난 오류 문구는 지워요.
els.codeText.addEventListener('input', () => {
  els.codeError.textContent = '';
});

// 백업 파일: 내보내기 / 가져오기
els.exportBtn.addEventListener('click', exportEvents);
els.importBtn.addEventListener('click', () => els.importFile.click()); // 파일 고르는 창 열기
els.importFile.addEventListener('change', () => {
  const file = els.importFile.files[0];
  if (file) importEventsFromFile(file);
  els.importFile.value = ''; // 같은 파일을 다시 골라도 동작하도록 비워 둠
});

applySavedTheme();
buildTypeOptions();
buildColorOptions();
renderLegend();
renderCalendar();
renderDdayList();
renderTimetable();
startClock();
