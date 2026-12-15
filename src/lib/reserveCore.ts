// ═══════════════════════════════════════════════════════════════
// 홈페이지 직접 예약 — 화면과 서버가 함께 쓰는 순수 계산 모듈
//
// • 날짜는 'YYYY-MM-DD' 문자열(한국 시간 기준)로만 다룬다. 서버(Railway)는
//   UTC 로 돌기 때문에 Date 의 로컬 시간대에 의존하지 않도록 UTC 연산만 쓴다.
// • 요금은 서버에서 이 함수로 다시 계산한다 (화면이 보낸 금액은 믿지 않음).
// ═══════════════════════════════════════════════════════════════

import {
  RESERVE_ROOMS, DAESIL_START_TIMES, DAESIL_MIN_MINUTES, BOOKABLE_DAYS, MAX_STAY_NIGHTS, SAT_OPEN, type DaesilPlan,
  type ReserveRoom,
} from '@/data/reserveConfig';

export type Mode = 'stay' | 'daesil';
export type PayMethod = 'onsite' | 'transfer' | 'card';
export type ReservationStatus = 'awaiting_payment' | 'pending' | 'confirmed' | 'cancelled' | 'no_show';

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  awaiting_payment: '결제 중',
  pending: '확인 대기',
  confirmed: '확정',
  cancelled: '취소',
  no_show: '노쇼',
};
export const PAY_LABELS: Record<PayMethod, string> = { onsite: '현장 결제', transfer: '무통장 입금', card: '온라인 결제' };

// ── 날짜 ──
const pad = (n: number) => String(n).padStart(2, '0');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDateKey = (k: unknown): k is string =>
  typeof k === 'string' && DATE_RE.test(k) && !Number.isNaN(Date.parse(`${k}T00:00:00Z`));

const utc = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export const addDays = (k: string, n: number) => {
  const d = utc(k);
  d.setUTCDate(d.getUTCDate() + n);
  return keyOf(d);
};
export const nightsBetween = (a: string, b: string) =>
  Math.round((utc(b).getTime() - utc(a).getTime()) / 86400000);
export const dayOfWeek = (k: string) => utc(k).getUTCDay();
/** 대실 주말 = 토·일 (금요일은 평일 요금) */
export const isDaesilWeekend = (k: string) => [0, 6].includes(dayOfWeek(k));

const kstNow = () => new Date(Date.now() + 9 * 3600 * 1000);
/** 한국 시간 기준 오늘 */
export const todayKST = () => keyOf(kstNow());
/** 한국 시간 기준 지금 (자정부터 분) */
export const nowMinutesKST = () => {
  const d = kstNow();
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const toTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
/** 시(소수 가능) → 'HH:MM' */
export const fmtHour = (h: number) => toTime(Math.round(h * 60));
export const fmtDuration = (min: number) =>
  min % 60 === 0 ? `${min / 60}시간` : `${Math.floor(min / 60)}시간 ${min % 60}분`;

export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const fmtDay = (k: string) => {
  const d = utc(k);
  return `${d.getUTCMonth() + 1}.${pad(d.getUTCDate())} (${WEEK[d.getUTCDay()]})`;
};
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** 숙박이 차지하는 날짜(박) 목록. 대실은 이용일 하루. */
export const occupiedDates = (mode: Mode, checkIn: string, checkOut: string) =>
  mode === 'daesil'
    ? [checkIn]
    : Array.from({ length: nightsBetween(checkIn, checkOut) }, (_, i) => addDays(checkIn, i));

// ── 판매 캘린더에서 날짜별로 바꾼 값 ──
/** 비어 있는 항목은 기본값(reserveConfig·rooms.json)을 쓴다 */
export interface DayOverride {
  closed?: boolean;
  price?: number | null;
  timeIn?: string | null;   // 숙박 입실 / 대실 입실 가능 시작
  timeOut?: string | null;  // 숙박 퇴실 / 대실 퇴실 마감
  maxHours?: number | null; // 대실 최대 이용 시간
}
/** 날짜('YYYY-MM-DD') → 그날 바꾼 값 (한 객실 타입 기준) */
export type Overrides = Record<string, DayOverride | undefined>;

export const TIME_RE = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

// ── 요금 ──
export function stayNightPrice(room: ReserveRoom, k: string, ov?: DayOverride) {
  if (ov?.price != null) return ov.price;
  const day = dayOfWeek(k);
  if (day === 5) return room.stayPrice.fri;
  if (day === 6) return room.stayPrice.sat;
  if (day === 0) return room.stayPrice.sun;
  return room.stayPrice.weekday;
}

/** 숙박 기본 입실·퇴실 시각 (그 박의 입실일 기준). 당일특가는 늦게 들어오고 일찍 나간다 */
export function stayTimes(room: ReserveRoom, k: string, ov?: DayOverride) {
  const day = dayOfWeek(k);
  const weekendNight = day === 5 || day === 6;
  const base = room.todayOnly
    ? { in: day === 6 ? '21:00' : '18:00', out: weekendNight ? '11:00' : '12:00' }
    : { in: '15:00', out: weekendNight ? '12:00' : '13:00' };
  return { in: ov?.timeIn ?? base.in, out: ov?.timeOut ?? base.out };
}

/** 그날의 대실 조건 (요금·입실 가능 시간·최대 이용 시간). open/close 는 시(소수 가능) */
export function daesilPlan(room: ReserveRoom, k: string, ov?: DayOverride): DaesilPlan | null {
  if (!room.daesil) return null;
  const p = isDaesilWeekend(k) ? room.daesil.weekend : room.daesil.weekday;
  const satOpen = dayOfWeek(k) === 6 ? SAT_OPEN[room.key] : undefined;
  return {
    price: ov?.price ?? p.price,
    open: ov?.timeIn ? toMin(ov.timeIn) / 60 : satOpen ?? p.open,
    close: ov?.timeOut ? toMin(ov.timeOut) / 60 : p.close,
    hours: ov?.maxHours ?? p.hours,
  };
}

/** 이 시각에 입실하면 언제까지 쓸 수 있나. 입실 가능 시간 밖이면 null */
export function daesilSlot(room: ReserveRoom, k: string, time: string, ov?: DayOverride) {
  const p = daesilPlan(room, k, ov);
  return p ? slotOf(p, time) : null;
}

/** 대실 조건(plan)으로 이용 시간 계산 — 화면은 서버가 준 그날의 plan 으로 계산한다 */
export function slotOf(p: DaesilPlan, time: string) {
  const start = toMin(time);
  const close = p.close * 60;
  if (start < p.open * 60 || close - start < DAESIL_MIN_MINUTES) return null;
  const end = Math.min(start + p.hours * 60, close);
  return { end: toTime(end), minutes: end - start, plan: p };
}

export function priceOf(room: ReserveRoom, mode: Mode, checkIn: string, checkOut: string, ovs: Overrides = {}) {
  if (mode === 'daesil') return daesilPlan(room, checkIn, ovs[checkIn])?.price ?? 0;
  return occupiedDates('stay', checkIn, checkOut).reduce((sum, k) => sum + stayNightPrice(room, k, ovs[k]), 0);
}

/** 이 조건에서 노출(판매)되는 타입인가. 대실은 입실 시각(daesilTime)까지 본다 */
export function isSellable(
  room: ReserveRoom, mode: Mode, checkIn: string, checkOut: string, today: string, daesilTime?: string | null,
  ovs: Overrides = {},
) {
  if (room.todayOnly && checkIn !== today) return false;
  // 판매 캘린더에서 마감한 날이 하루라도 끼면 팔지 않는다
  if (occupiedDates(mode, checkIn, checkOut).some((k) => ovs[k]?.closed)) return false;
  if (mode === 'daesil') {
    return !!room.daesil && (!daesilTime || !!daesilSlot(room, checkIn, daesilTime, ovs[checkIn]));
  }
  const nights = nightsBetween(checkIn, checkOut);
  return nights >= room.minNights;
}

export const findRoom = (key: string) => RESERVE_ROOMS.find((r) => r.key === key) ?? null;

/** 날짜 조건 검증. 문제가 있으면 오류 문구, 없으면 null */
export function validateDates(mode: Mode, checkIn: string, checkOut: string, today: string) {
  if (!isDateKey(checkIn)) return '이용일이 올바르지 않습니다';
  if (checkIn < today) return '지난 날짜는 예약할 수 없습니다';
  if (checkIn > addDays(today, BOOKABLE_DAYS)) return `${BOOKABLE_DAYS}일 이내 날짜만 예약할 수 있습니다`;
  if (mode === 'stay') {
    if (!isDateKey(checkOut)) return '퇴실일이 올바르지 않습니다';
    const n = nightsBetween(checkIn, checkOut);
    if (n < 1) return '퇴실일은 입실일 다음 날 이후여야 합니다';
    if (n > MAX_STAY_NIGHTS) {
      return MAX_STAY_NIGHTS === 1
        ? '현재 1박만 예약할 수 있습니다. 2박 이상은 호텔(031-464-9661)로 문의해 주세요'
        : `${MAX_STAY_NIGHTS}박 이하로 예약해 주세요`;
    }
    // 서비스 제공기간(결제일 ~ 퇴실일)을 최대 BOOKABLE_DAYS 일로 맞춘다 (PG 심사 기재 항목)
    if (checkOut > addDays(today, BOOKABLE_DAYS)) return `퇴실일은 오늘부터 ${BOOKABLE_DAYS}일 이내여야 합니다`;
  }
  return null;
}

/** 대실 입실 시각 형식 (30분 단위). 실제로 가능한지는 타입별 plan(daesilSlot)이 판단한다 */
export const isDaesilTime = (t: unknown): t is string =>
  typeof t === 'string' && /^([01]\d|2[0-3]):(00|30)$/.test(t);

/** 입실 시각 선택지: 그날 판매하는 대실 조건들을 모두 덮는 30분 단위 목록 */
export function daesilTimeOptions(plans: DaesilPlan[]) {
  if (plans.length === 0) return DAESIL_START_TIMES;
  const first = Math.ceil((Math.min(...plans.map((p) => p.open)) * 60) / 30) * 30;
  const last = Math.max(...plans.map((p) => p.close * 60)) - DAESIL_MIN_MINUTES;
  const out: string[] = [];
  for (let m = first; m <= last && m < 24 * 60; m += 30) out.push(toTime(m));
  return out;
}

/** 오늘 대실이면 이미 지난 입실 시각은 고를 수 없다 */
export const isPastTime = (checkIn: string, time: string, today: string) =>
  checkIn === today && toMin(time) <= nowMinutesKST();

export const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/;
export const normalizePhone = (p: string) => p.replace(/\D/g, '');
export const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

export { RESERVE_ROOMS };
export type { ReserveRoom, DaesilPlan };

// ── API 주고받는 모양 ──
export interface AvailabilityItem {
  key: string;
  remaining: number;
  price: number;
  /** 대실: 그날의 조건 (판매 캘린더 반영) */
  daesil: DaesilPlan | null;
  /** 숙박: 입실일 기준 입실·퇴실 시각, 기본값과 다르면 changed */
  stayTimes: { in: string; out: string; changed: boolean } | null;
}

export interface ReservationRequest {
  mode: Mode;
  roomKey: string;
  checkIn: string;
  checkOut: string;
  daesilTime: string | null;
  guestName: string;
  phone: string;
  visit: 'walk' | 'car';
  carNo: string;
  request: string;
  payMethod: PayMethod;
  agree: boolean;
  /** 봇 차단용 빈 칸 (사람은 비워 둔다) */
  website?: string;
}

// ── 손님 직접 취소 ──
// 환불 규정(refundPolicy.ts)이 "전액 환불 / 취소 불가" 두 가지뿐이라, 전액 환불되는 경우에만 직접 취소를 연다.
//  ① 입실 전날까지  ② 입실 시간 전이고 예약 후 60분 이내  ③ 입실 시간 뒤에 예약했으면 예약 후 15분 이내
//  입실 처리된 예약, 입실 시간이 지난 예약(③ 제외)은 불가 → 호텔로 연락
export interface GuestCancelTarget {
  status: ReservationStatus;
  mode: Mode;
  check_in: string;
  stay_in: string | null;
  daesil_time: string | null;
  room_key: string;
  /** 예약일시 (한국 시간 'YYYY-MM-DD HH:MM:SS') */
  created_kst: string;
  checked_in: boolean;
}

/** 'YYYY-MM-DD HH:MM[:SS]' (한국 시간) → 시각(ms) */
const kstMs = (s: string) => Date.parse(`${s.replace(' ', 'T').slice(0, 19)}${s.length <= 16 ? ':00' : ''}+09:00`);

export function guestCancelCheck(r: GuestCancelTarget, nowMs = Date.now()): { ok: boolean; reason: string } {
  if (r.status === 'cancelled') return { ok: false, reason: '이미 취소된 예약입니다.' };
  if (r.status === 'no_show') return { ok: false, reason: '노쇼 처리된 예약은 취소할 수 없습니다.' };
  if (r.status === 'awaiting_payment') return { ok: false, reason: '결제가 진행 중인 예약입니다. 잠시 후 다시 확인해 주세요.' };
  if (r.checked_in) return { ok: false, reason: '이미 입실하신 예약은 취소할 수 없습니다.' };

  const room = findRoom(r.room_key);
  const time = r.mode === 'daesil' ? r.daesil_time ?? '00:00' : r.stay_in ?? (room ? stayTimes(room, r.check_in).in : '15:00');
  const checkInMs = kstMs(`${r.check_in} ${time}`);
  const createdMs = kstMs(r.created_kst);
  const sinceBooking = (nowMs - createdMs) / 60_000;
  const todayKst = new Date(nowMs + 9 * 3600_000).toISOString().slice(0, 10);

  if (nowMs >= checkInMs) {
    if (createdMs >= checkInMs && sinceBooking <= 15) return { ok: true, reason: '입실 시간 이후 예약 · 예약 후 15분 이내' };
    return { ok: false, reason: '입실 시간이 지나 취소할 수 없습니다. 문제가 있으면 호텔로 연락해 주세요.' };
  }
  if (todayKst < r.check_in) return { ok: true, reason: '입실 전날까지 취소 · 전액 환불' };
  if (sinceBooking <= 60) return { ok: true, reason: '예약 후 60분 이내 취소 · 전액 환불' };
  return { ok: false, reason: '입실 당일에는 직접 취소할 수 없습니다 (예약 후 60분 이내 제외). 호텔로 연락해 주세요.' };
}
