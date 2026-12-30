// =========================================================
// backup-code.js — 백업 내용을 아주 짧은 글자 한 줄(백업 코드)로 줄이고, 다시 푸는 파일
//
// app.js가 쓰는 것은 두 개뿐이에요.
//   packBackup(백업 내용)  → 짧은 글자
//   unpackBackup(짧은 글자) → 백업 내용 (잘렸거나 한 글자라도 바뀌었으면 null)
//
// 줄이는 방법 (위에서부터 차례로)
//   1. 필요한 것만 담기: 'title' 같은 이름표, 길고 뜻 없는 id, 화면에 안 나오는 시각은 빼요. (순서는 그대로 담아요)
//   2. 다음에 올 글자를 짐작하기: 잘 맞히는 글자일수록 자리를 적게 써요. (흔한 학교 낱말을 미리 익혀 둬요)
//   3. 한글·한자로 적기: 영어 글자 하나에는 6비트, 한글·한자 하나에는 15비트를 담을 수 있어요.
//
// ⚠️ 이 파일의 숫자, 낱말, 색, 순서를 하나라도 바꾸면 전에 복사해 둔 코드를 못 읽어요.
//    바꿔야 하면 지금 것을 남겨 두고 새 방식을 따로 만들어야 해요. (app.js의 방식 글자 'k'도 새로)
// ⚠️ 기기마다 결과가 똑같아야 해서 Math.exp, Math.log는 쓰지 않아요. (브라우저마다 끝자리가 달라요)
// 스터디 플래너에도 같은 방식의 파일이 있지만, 담는 내용과 익혀 둔 낱말이 달라서 서로 바꿔 쓸 수 없어요.
// =========================================================

const PACK_VERSION = 1;
// 자주 쓰는 색 12개와 일정 종류는 번호로 적어요. (config.js를 바꿔도 예전 코드를 읽을 수 있게 따로 적어 둬요)
const PACK_COLORS = ['#fab005', '#f76707', '#fa5252', '#e64980', '#ae3ec9', '#7048e8', '#1c7ed6', '#15aabf', '#37b24d', '#82c91e', '#8d6e63', '#868e96'];
const PACK_TYPES = ['assessment', 'school', 'etc', 'exam', 'regularExam'];
// 미리 익혀 두는 낱말
const PACK_WORDS = [
  '국어', '문학', '독서와 작문', '화법과 언어', '수학', '공통수학', '대수', '미적분Ⅰ', '확률과 통계', '기하', '영어Ⅰ', '영어Ⅱ', '영어 독해와 작문',
  '한국사', '통합사회', '통합과학', '과학탐구', '물리학', '화학', '생명과학', '지구과학', '사회', '세계사', '한국지리', '생활과 윤리', '정보', '기술·가정', '한문', '일본어', '중국어', '음악', '미술', '체육',
  '동아리', '자율', '진로', '창체', '자습', '공강', '스포츠클럽',
  '수행평가 준비', '보고서 제출', '탐구 보고서 쓰기', '실험 보고서', '발표', '발표 자료 만들기', '조별 과제', '과제 제출', '숙제', '프린트 가져오기', '노트 검사', '포트폴리오 제출', '서술형 평가', '논술', '에세이 쓰기', '독후감',
  '단어 시험', '듣기 평가', '말하기 평가', '쪽지 시험', '실기 평가', '1회고사', '2회고사', '중간고사', '기말고사', '3월 모의고사', '전국연합학력평가', '수능 모의평가', '대학수학능력시험',
  '개학식', '입학식', '졸업식', '종업식', '여름방학식', '겨울방학', '체육대회', '축제', '수학여행', '현장체험학습', '재량휴업일', '학부모 상담', '진로 특강', '봉사활동', '동아리 발표회', '상담', '학원', '생일', '약속', '병원 예약', '신청 마감',
  '교과서 10~15쪽', '1단원', '2단원까지', '3과 본문', '1~3번 문제', 'p.10~15', '준비물: ', '범위: ', '파일로 제출', '까지 제출하기',
];

// ---------------------------------------------------------
// 1. 0과 1을 아주 촘촘하게 적기 (산술 부호화)
//    '1이 나올 짐작'이 잘 맞을수록 거의 자리를 쓰지 않아요.
//    encode와 decode가 똑같은 순서로 똑같이 짐작해야 해서, 두 일을 한 함수(bit)가 같이 해요.
// ---------------------------------------------------------
// bytes가 없으면 적기, 있으면 읽기
function createBitCoder(bytes) {
  const out = [];
  let low = 0;
  let high = 0xffffffff;
  let pos = 0;
  let value = 0;
  const readByte = () => (pos < bytes.length ? bytes[pos] : 0) + 0 * pos++;
  if (bytes) for (let i = 0; i < 4; i++) value = value * 256 + readByte();

  return {
    isReading: Boolean(bytes),
    // p: 1이 나올 짐작 (0~1). 적을 때는 b를 적고, 읽을 때는 읽은 값을 돌려줘요.
    bit(b, p) {
      const share = Math.min(65535, Math.max(1, Math.floor(p * 65536)));
      const mid = low + Math.floor(((high - low) * share) / 65536);
      const result = bytes ? (value <= mid ? 1 : 0) : b;
      if (result) high = mid;
      else low = mid + 1;
      while (Math.floor(low / 0x1000000) === Math.floor(high / 0x1000000)) {
        const top = Math.floor(low / 0x1000000) * 0x1000000;
        if (!bytes) out.push(top / 0x1000000);
        else value = (value - top) * 256 + readByte();
        low = (low - top) * 256;
        high = (high - top) * 256 + 255;
      }
      return result;
    },
    // 다 적은 뒤: 마지막 자리를 채워서 바이트 목록으로
    finish() {
      if (low > 0) out.push(Math.floor(low / 0x1000000) + 1);
      while (out[out.length - 1] === 0) out.pop(); // 끝의 0은 읽을 때 저절로 채워져요
      return out;
    },
  };
}

// ---------------------------------------------------------
// 2. 숫자와 글 적기
// ---------------------------------------------------------
// 0~1의 짐작 ↔ 더하기 좋은 점수 (로지스틱 함수. 곱하기와 나누기만 써서 모든 기기에서 똑같아요)
function squash(x) {
  let e = 1 - Math.min(12, Math.max(-12, x)) / 1024;
  for (let i = 0; i < 10; i++) e *= e;
  return 1 / (1 + e);
}

const STRETCH_TABLE = (() => {
  const table = new Float64Array(4096);
  let next = 0;
  for (let i = -3072; i <= 3072; i++) {
    const end = Math.floor(squash(i / 256) * 4096);
    while (next <= end && next < 4096) table[next++] = i / 256;
  }
  while (next < 4096) table[next++] = 12;
  return table;
})();

const TEXT_MODELS = 9; // 짐작하는 방법의 수
const TEXT_SLOT_BITS = 22;

function createPacker(bytes) {
  const coder = createBitCoder(bytes);
  const counts = new Map(); // 숫자용 짐작: 이름 → [1이 나온 짐작, 본 횟수]

  // 이름(key)이 같은 자리끼리 지금까지 나온 0과 1을 세어 짐작해요.
  function smartBit(key, b) {
    let c = counts.get(key);
    if (!c) counts.set(key, (c = [0.5, 0]));
    const result = coder.bit(b, c[0]);
    c[1] = Math.min(c[1] + 1, 30);
    c[0] += ((result ? 1 : 0) - c[0]) / (c[1] + 1);
    return result;
  }

  const flag = (key, value) => smartBit(key, value ? 1 : 0) === 1;

  // 0 ~ count-1 중 하나
  function pick(key, value, count) {
    let node = 1;
    let result = 0;
    for (let size = 1; size < count; size *= 2) {
      const b = smartBit(`${key}/${node}`, Math.floor(value / size) % 2);
      result += b * size;
      node = node * 2 + b;
    }
    return result;
  }

  // 0 이상의 정수 (작을수록 짧아요): 자릿수를 먼저 적고 나머지 자리를 적어요.
  function number(key, value) {
    let digits = 0;
    if (!coder.isReading) while (2 ** (digits + 1) <= value + 1) digits++;
    let n = 0;
    while (smartBit(`${key}#${n}`, n < digits ? 1 : 0)) n++;
    let result = 1;
    for (let i = n - 1; i >= 0; i--) {
      const b = Math.floor((value + 1) / 2 ** i) % 2;
      result = result * 2 + (result < 512 ? smartBit(`${key}=${result}`, b) : coder.bit(b, 0.5));
    }
    return result - 1;
  }

  // 음수도 되는 정수
  function signed(key, value) {
    const isMinus = flag(`${key}-`, value < 0);
    const size = number(key, isMinus ? -value - 1 : value);
    return isMinus ? -size - 1 : size;
  }

  // 글: 앞에 나온 글자들을 여러 방법으로 보고 다음 글자를 짐작한 뒤, 잘 맞히는 방법의 말을 더 많이 들어요.
  const slotP = new Float32Array(2 ** TEXT_SLOT_BITS).fill(0.5);
  const slotN = new Uint8Array(2 ** TEXT_SLOT_BITS);
  const weights = new Map();
  const slots = new Int32Array(TEXT_MODELS);
  const inputs = new Float64Array(TEXT_MODELS);
  const hashes = new Int32Array(TEXT_MODELS);
  let isTraining = false; // 낱말을 미리 익히는 중 (적거나 읽지 않고 짐작만 고쳐요)

  function textBit(b, node, weightKey) {
    let w = weights.get(weightKey);
    if (!w) weights.set(weightKey, (w = new Float64Array(TEXT_MODELS).fill(0.3)));
    let sum = 0;
    for (let i = 0; i < TEXT_MODELS; i++) {
      let h = Math.imul(hashes[i] ^ Math.imul(node, 0x2f0b4c47), 0x5bd1e995);
      h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d);
      const slot = (h ^ (h >>> 13)) >>> (32 - TEXT_SLOT_BITS);
      slots[i] = slot;
      const n = slotN[slot];
      inputs[i] = n === 0 ? 0 : STRETCH_TABLE[Math.floor(slotP[slot] * 4095.99)] * (n / (n + 0.1));
      sum += inputs[i] * w[i];
    }
    const p = Math.min(0.9998, Math.max(0.0002, squash(sum)));
    const result = isTraining ? b : coder.bit(b, p);
    const miss = (result - p) * 0.01;
    for (let i = 0; i < TEXT_MODELS; i++) {
      w[i] += miss * inputs[i];
      const slot = slots[i];
      if (slotN[slot] < 30) slotN[slot]++;
      slotP[slot] += (result - slotP[slot]) / (slotN[slot] + 0.4);
    }
    return result;
  }

  // 글 하나. topic: 과목 번호처럼 글의 내용과 관계있는 숫자
  function text(value, kind, topic) {
    const symbols = coder.isReading && !isTraining ? null : textToSymbols(value);
    const read = [];
    let start = Math.imul(kind + 1, 0x3c6ef372);
    let whole = start;
    let word = start;
    let c1 = 0, c2 = 0, c3 = 0, c4 = 0, c5 = 0, c6 = 0;
    let raw = 0; // 특수한 글자의 남은 바이트 수
    for (;;) {
      // 지금 자리의 종류: 첫소리(또는 다른 글자) / 가운뎃소리 / 끝소리 / 특수 글자
      const place = raw ? 3 : c1 >= 128 && c1 < 160 ? 1 : c1 >= 160 && c1 < 192 ? 2 : 0;
      const mix = (n, a, b, c) => Math.imul(Math.imul(Math.imul(n * 8 + place + 1, 0x9e3779b1) ^ a, 0x85ebca6b) ^ b, 0xc2b2ae35) ^ c;
      hashes[0] = mix(0, 0, 0, 0);
      hashes[1] = mix(1, c1, 0, 0);
      hashes[2] = mix(2, c1 | (c2 << 8), 0, 0);
      hashes[3] = mix(3, c1 | (c2 << 8) | (c3 << 16), 0, 0);
      hashes[4] = mix(4, c1 | (c2 << 8) | (c3 << 16), c4, 0);
      hashes[5] = mix(5, c1 | (c2 << 8) | (c3 << 16), c4 | (c5 << 8) | (c6 << 16), 0);
      hashes[6] = mix(6, word, 0, 0);
      hashes[7] = mix(7, whole, 0, 0);
      hashes[8] = mix(8, topic, word, 0);

      const symbol = symbols ? symbols[read.length] : 0;
      let node = 1;
      for (let i = 7; i >= 0; i--) node = node * 2 + textBit((symbol >> i) & 1, node, place);
      const c = node - 256;
      if (c === 0 && !raw) break; // 글의 끝
      read.push(c);
      raw = raw ? raw - 1 : c === 255 ? 2 : 0;
      c6 = c5; c5 = c4; c4 = c3; c3 = c2; c2 = c1; c1 = c;
      whole = Math.imul(whole ^ c, 0x01000193) + 0x1b;
      word = c === 32 || c === 10 ? 0x55 : Math.imul(word ^ c, 0x01000193) + 0x1b;
    }
    return symbols ? value : symbolsToText(read);
  }

  isTraining = true;
  PACK_WORDS.forEach((wordText) => text(wordText, 0, 0));
  isTraining = false;

  return { isReading: coder.isReading, flag, pick, number, signed, text, finish: coder.finish };
}

// 글자를 0~255의 숫자로: 한글은 첫소리·가운뎃소리·끝소리로 나누면 다음을 짐작하기 쉬워요.
//   1~127 영어·숫자·기호 / 128~ 첫소리 / 160~ 가운뎃소리 / 192~ 끝소리 / 255 + 숫자 2개는 그 밖의 글자 / 0은 글의 끝
function textToSymbols(value) {
  const list = [];
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const hangul = code - 0xac00;
    if (code > 0 && code < 128) list.push(code);
    else if (hangul >= 0 && hangul < 11172) list.push(128 + Math.floor(hangul / 588), 160 + (Math.floor(hangul / 28) % 21), 192 + (hangul % 28));
    else list.push(255, code >> 8, code & 255);
  }
  list.push(0);
  return list;
}

function symbolsToText(list) {
  let value = '';
  for (let i = 0; i < list.length; i++) {
    if (list[i] < 128) value += String.fromCharCode(list[i]);
    else if (list[i] === 255) value += String.fromCharCode(list[i + 1] * 256 + list[i + 2]);
    else value += String.fromCharCode(0xac00 + (list[i] - 128) * 588 + (list[i + 1] - 160) * 28 + list[i + 2] - 192);
    if (list[i] >= 128) i += 2;
  }
  return value;
}

// ---------------------------------------------------------
// 3. 백업 내용에서 필요한 것만 차례로 적기 / 읽기
//    적을 때와 읽을 때 같은 함수를 지나가요. 적을 때는 준 값이 그대로 돌아오고, 읽을 때는 읽은 값이 나와요.
// ---------------------------------------------------------
const PACK_START_MINUTE = Date.UTC(2026, 0, 1) / 60000;

const dateToDay = (key) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8))) / 86400000;
const dayToDate = (day) => new Date(day * 86400000).toISOString().slice(0, 10);
const getDayOfWeek = (day) => (((day + 4) % 7) + 7) % 7; // 0 = 일요일

function walkBackup(io, src) {
  // 목록: 개수를 적고 하나씩
  const list = (key, items, each) => {
    const result = [];
    const count = io.number(key, items && items.length);
    for (let i = 0; i < count; i++) result.push(each(items ? items[i] : null, i, result));
    return result;
  };

  // 이름표에 있는 것은 번호로, 처음 나온 이름은 글로 적고 이름표에 더해요.
  const nameFrom = (key, names, value) => {
    let size = 1;
    while (size < names.length + 1) size *= 2;
    const found = value === null ? 0 : names.indexOf(value);
    const index = io.pick(`${key}${size}`, found < 0 ? names.length : found, size);
    if (index >= names.length) names.push(io.text(value, 0, 0));
    return names[Math.min(index, names.length - 1)];
  };

  // 순서: 값이 작은 것부터 몇 번째인지 (0, 1, 2…). 대부분은 앞에서부터 차례대로라 아주 짧아요.
  // values: [값, 저장된 차례] 목록 (값이 같으면 먼저 저장된 것이 앞이에요)
  const ranks = (key, values, count) => {
    const sorted = [];
    for (let i = 0; i < count; i++) {
      const place = values ? sorted.filter((j) => values[j][0] - values[i][0] < 0 || (values[j][0] === values[i][0] && values[j][1] < values[i][1])).length : 0;
      const at = i === 0 || io.flag(`${key}Last`, place === i) ? i : io.pick(`${key}${i}`, place, i);
      sorted.splice(at, 0, i);
    }
    const result = [];
    sorted.forEach((i, rank) => { result[i] = rank; });
    return result;
  };

  const minute = PACK_START_MINUTE + io.signed('made', src && Math.floor(Date.parse(src.exportedAt) / 60000) - PACK_START_MINUTE);
  const madeAt = minute * 60000;
  const today = Math.floor(minute / 1440);

  const subjects = list('subjects', src && src.subjects, (s) => {
    const name = io.text(s && s.name, 0, 0);
    const index = io.pick('color', s && PACK_COLORS.indexOf(s.color) + 1, PACK_COLORS.length + 1);
    if (index > 0) return { name, color: PACK_COLORS[index - 1] };
    let hex = '#';
    for (let i = 1; i < 7; i++) hex += io.pick(`hex${i}`, s && parseInt(s.color[i], 16), 16).toString(16);
    return { name, color: hex };
  });
  const names = subjects.map((s) => s.name); // 삭제한 과목의 이름도 나올 때마다 뒤에 더해요
  const customs = []; // 시간표에 직접 적은 이름

  // 시간표: 요일마다 마지막 교시를 적고, 1교시부터 차례로 (0 빈칸, 1 과목, 2 직접 적은 이름)
  const cells = {};
  for (let weekday = 0; weekday < 7; weekday++) {
    const periods = src ? Object.keys(src.timetable.cells).filter((key) => key.startsWith(`${weekday}-`)).map((key) => Number(key.slice(2))) : [];
    const count = io.number(`periods${weekday % 6 === 0}`, Math.max(0, ...periods));
    for (let period = 1; period <= count; period++) {
      const cell = src ? src.timetable.cells[`${weekday}-${period}`] : null;
      const kind = io.pick('cell', !cell ? 0 : cell.kind === 'subject' ? 1 : 2, 3);
      if (kind === 1) cells[`${weekday}-${period}`] = { kind: 'subject', name: nameFrom('cellName', names, cell && cell.name) };
      if (kind === 2) cells[`${weekday}-${period}`] = { kind: 'custom', name: nameFrom('custom', customs, cell && cell.name) };
    }
  }
  // 그 요일에 그 과목이 처음 있는 교시 (새 수행평가를 만들면 이 교시가 골라져 있어서 잘 맞아요)
  const guessPeriod = (weekday, name) => {
    for (let period = 1; period <= 10; period++) {
      const cell = cells[`${weekday}-${period}`];
      if (cell && cell.kind === 'subject' && cell.name === name) return period;
    }
    return 0;
  };

  // 일정: 날짜 순서로, 같은 날은 먼저 만든 순서로
  const sorted = src && [...src.events].sort((a, b) => dateToDay(a.date) - dateToDay(b.date) || a.createdAt - b.createdAt);
  let day = today;
  const events = list('events', sorted, (ev, i) => {
    day += i === 0 ? io.signed('firstDay', ev && dateToDay(ev.date) - day) : io.number('day', ev && dateToDay(ev.date) - day);
    const found = ev ? PACK_TYPES.indexOf(ev.type) : 0;
    const typeIndex = io.pick('type', found < 0 ? 7 : found, 8);
    const type = typeIndex < PACK_TYPES.length ? PACK_TYPES[typeIndex] : io.text(ev && ev.type, 0, 0); // config.js에 새로 만든 종류
    const subject = io.flag(`subject${typeIndex}`, ev && ev.subject !== null) ? nameFrom('eventName', names, ev && ev.subject) : null;
    const topic = subject === null ? -typeIndex : names.indexOf(subject) + 1;
    const event = { id: createId(), date: dayToDate(day), type, subject, title: io.text(ev && ev.title, 0, topic), createdAt: madeAt };

    const weekday = getDayOfWeek(day);
    if (io.flag(`range${typeIndex}`, ev && Boolean(ev.endDate))) {
      const length = 1 + io.number('length', ev && dateToDay(ev.endDate) - day - 1);
      event.endDate = dayToDate(day + length);
      // 정기고사의 시험 시간표
      if (io.flag(`slots${typeIndex}`, ev && Boolean(ev.examSlots))) {
        event.examSlots = {};
        for (let d = day; d <= day + length; d++) {
          const date = dayToDate(d);
          const slots = ev ? ev.examSlots[date] || {} : {};
          for (let period = 1; period <= 3; period++) {
            if (!io.flag(`slot${period}${getDayOfWeek(d) % 6 === 0}`, Boolean(slots[period]))) continue;
            if (!event.examSlots[date]) event.examSlots[date] = {};
            event.examSlots[date][period] = nameFrom('slotName', names, slots[period] || null);
          }
        }
      }
    }
    if (io.flag(`period${typeIndex}${Boolean(event.endDate)}`, ev && Boolean(ev.period))) {
      const guess = guessPeriod(weekday, subject);
      event.period = guess && io.flag('guess', ev && ev.period === guess) ? guess : 1 + io.pick('periodNo', ev && ev.period - 1, 16);
    }
    if (io.flag('memo', ev && Boolean(ev.memo))) event.memo = io.text(ev && ev.memo, 0, topic);
    if (!event.endDate && io.flag('ordered', ev && typeof ev.dayOrder === 'number')) event.dayOrder = 0;
    if (io.flag('dday', ev && ev.dday === true)) {
      event.dday = true;
      if (io.flag('pin', ev && typeof ev.ddayPinned === 'number')) event.ddayPinned = 0;
    }
    return event;
  });

  // 시각 대신 순서만 담아요: 만든 순서, D-day로 정한 순서, 고정한 순서, 하루 안에서 직접 바꾼 순서
  // stored: 값이 같을 때 따를 차례 (보통은 저장된 차례)
  const setRanks = (key, indexes, field, start, stored = src && src.events) => {
    const order = ranks(key, sorted && indexes.map((i) => [sorted[i][field], stored.indexOf(sorted[i])]), indexes.length);
    indexes.forEach((i, n) => { events[i][field] = start + order[n]; });
  };
  const allIndexes = events.map((event, i) => i);
  const before = madeAt - events.length; // 앞으로 새로 만드는 일정보다 늘 먼저가 되게
  events.forEach((event, i) => { event.createdAt = before + i; });
  setRanks('dday', allIndexes.filter((i) => events[i].dday), 'ddayOrder', before);
  // 고정한 시각이 같으면 달력처럼 D-day로 정한 순서를 따라요.
  const byDday = src && [...src.events].sort((a, b) => (a.ddayOrder || 0) - (b.ddayOrder || 0));
  setRanks('pinned', allIndexes.filter((i) => 'ddayPinned' in events[i]), 'ddayPinned', before, byDday);
  const byDate = new Map();
  allIndexes.filter((i) => 'dayOrder' in events[i]).forEach((i) => byDate.set(events[i].date, [...(byDate.get(events[i].date) || []), i]));
  byDate.forEach((indexes) => setRanks('dayOrder', indexes, 'dayOrder', 0));

  return { exportedAt: new Date(madeAt).toISOString(), subjects, timetable: { cells }, events };
}

// ---------------------------------------------------------
// 4. 바이트 ↔ 한글·한자 (한 글자에 15비트)
//    한글 11172자 + 한자 20992자 + 드문 한자 604자 = 32768자
// ---------------------------------------------------------
const CODE_RANGES = [[0xac00, 11172], [0x4e00, 20992], [0x3400, 604]];

function valueToChar(value) {
  for (const [first, size] of CODE_RANGES) {
    if (value < size) return String.fromCharCode(first + value);
    value -= size;
  }
  return '';
}

// 코드에 쓰지 않는 글자면 -1
function charToValue(ch) {
  let before = 0;
  for (const [first, size] of CODE_RANGES) {
    const value = ch.charCodeAt(0) - first;
    if (value >= 0 && value < size) return before + value;
    before += size;
  }
  return -1;
}

// 검사 숫자 (30비트): 한 글자라도 바뀌거나 잘리면 달라져요.
function getCheckValue(values) {
  let h = 0x811c9dc5;
  values.forEach((value) => {
    h = Math.imul(h ^ value, 0x01000193);
    h = Math.imul(h ^ (h >>> 15), 0x5bd1e995);
  });
  h = Math.imul(h ^ (h >>> 13) ^ values.length, 0xc2b2ae35);
  return (h ^ (h >>> 16)) & 0x3fffffff;
}

function packBackup(data) {
  const io = createPacker(null);
  io.number('version', PACK_VERSION);
  walkBackup(io, data);

  const values = [];
  let buffer = 0;
  let size = 0;
  io.finish().forEach((byte) => {
    buffer = buffer * 256 + byte;
    size += 8;
    if (size >= 15) {
      size -= 15;
      values.push(Math.floor(buffer / 2 ** size));
      buffer %= 2 ** size;
    }
  });
  if (size > 0) values.push(buffer * 2 ** (15 - size));
  const check = getCheckValue(values);
  return [check >> 15, check & 0x7fff, ...values].map(valueToChar).join('');
}

function unpackBackup(code) {
  const all = Array.from(code, charToValue);
  const values = all.slice(2);
  if (all.length < 3 || all.includes(-1) || getCheckValue(values) !== all[0] * 32768 + all[1]) return null;

  const bytes = [];
  let buffer = 0;
  let size = 0;
  values.forEach((value) => {
    buffer = buffer * 32768 + value;
    size += 15;
    while (size >= 8) {
      size -= 8;
      bytes.push(Math.floor(buffer / 2 ** size));
      buffer %= 2 ** size;
    }
  });
  const io = createPacker(bytes);
  if (io.number('version', 0) !== PACK_VERSION) return null;
  return walkBackup(io, null);
}
