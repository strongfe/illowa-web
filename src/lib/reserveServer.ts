import crypto from 'node:crypto';
import type postgres from 'postgres';
import { db } from '@/lib/db';
import { sendSms, hotelNotifyPhones } from '@/lib/sms';
import { cancelPayment, confirmPayment, tossEnabled, tossTestMode } from '@/lib/toss';
import { CARD_HOLD_MINUTES, DAESIL_MIN_MINUTES, TRANSFER_DEADLINE_MINUTES } from '@/data/reserveConfig';
import {
  RESERVE_ROOMS, PAY_LABELS, addDays, daesilPlan, daesilSlot, findRoom, fmtDay, fmtDuration, guestCancelCheck, isDaesilTime,
  fmtHour, isPastTime, isSellable, nightsBetween, normalizePhone, occupiedDates, priceOf, stayTimes, todayKST,
  validateDates, won, PHONE_RE,
  type AvailabilityItem, type DayOverride, type Mode, type Overrides, type ReservationRequest, type ReservationStatus,
} from '@/lib/reserveCore';

// 객실을 차지하는 상태 (취소·노쇼는 객실을 돌려준다). 결제 중인 건도 잠시 잡아 둔다.
const HOLDING: ReservationStatus[] = ['awaiting_payment', 'pending', 'confirmed'];
const HOTEL_TEL = '031-464-9661';
/** 손님 예약 확인·직접 취소 링크 (문자에 넣는다) */
const checkUrl = (code: string) => `https://www.illowa-hotel.com/ko/reserve/check?code=${encodeURIComponent(code)}`;

type Sql = postgres.Sql | postgres.TransactionSql;

export interface ReservationRow {
  id: number;
  code: string;
  mode: Mode;
  room_key: string;
  room_name: string;
  check_in: string;
  check_out: string;
  daesil_time: string | null;
  daesil_hours: number | null;
  daesil_end: string | null;
  guest_name: string;
  phone: string;
  visit: 'walk' | 'car';
  car_no: string;
  request: string;
  pay_method: 'onsite' | 'transfer' | 'card';
  amount: number;
  status: ReservationStatus;
  admin_memo: string;
  created_at: string;
  payment_key: string | null;
  toss_order_id: string | null;
  payment_method: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  stay_in: string | null;
  stay_out: string | null;
  checked_in_at: string | null;
  room_no: string;
  guest_count: number | null;
  /** 무통장 입금 기한 (한국 시간 'MM/DD HH:MM') */
  pay_deadline: string;
}

interface AllotRow {
  stay_date: string;
  room_key: string;
  qty: number | null;
  closed: boolean;
  price: number | null;
  time_in: string | null;
  time_out: string | null;
  max_hours: number | null;
}

const toOverride = (r: AllotRow): DayOverride => ({
  closed: r.closed, price: r.price, timeIn: r.time_in, timeOut: r.time_out, maxHours: r.max_hours,
});

/** 판매 캘린더에서 바꾼 값. 결과: 타입 → (날짜 → 바꾼 값) */
async function loadOverrides(sql: Sql, mode: Mode, from: string, to: string) {
  const rows = await sql<AllotRow[]>`
    SELECT stay_date, room_key, qty, closed, price, time_in, time_out, max_hours FROM web_allotments
    WHERE mode = ${mode} AND stay_date BETWEEN ${from} AND ${to}
  `;
  const byRoom = new Map<string, Overrides>();
  for (const r of rows) {
    const m = byRoom.get(r.room_key) ?? {};
    m[r.stay_date] = toOverride(r);
    byRoom.set(r.room_key, m);
  }
  return { rows, byRoom };
}

/** 날짜별·타입별 남은 객실 = 배정량 − 점유 중인 예약 수 (여러 박이면 가장 적은 날 기준) */
async function remainingMap(sql: Sql, mode: Mode, dates: string[], roomKeys: string[]) {
  const first = dates[0];
  const last = dates[dates.length - 1];

  const allotRows = await sql<{ stay_date: string; room_key: string; qty: number | null }[]>`
    SELECT stay_date, room_key, qty FROM web_allotments
    WHERE mode = ${mode} AND stay_date BETWEEN ${first} AND ${last} AND room_key IN ${sql(roomKeys)}
  `;
  const usedRows = await sql<{ day: string; room_key: string; n: number }[]>`
    SELECT d::date::text AS day, r.room_key, count(*)::int AS n
    FROM generate_series(${first}::date, ${last}::date, interval '1 day') AS d
    JOIN web_reservations r
      ON r.check_in <= d::date AND d::date < r.check_out
    WHERE r.mode = ${mode} AND r.status IN ${sql(HOLDING)} AND r.room_key IN ${sql(roomKeys)}
    GROUP BY 1, 2
  `;

  const allot = new Map(allotRows.map((r) => [`${r.stay_date}|${r.room_key}`, r.qty]));
  const used = new Map(usedRows.map((r) => [`${r.day}|${r.room_key}`, r.n]));

  const result = new Map<string, number>();
  for (const key of roomKeys) {
    const base = findRoom(key)?.allotment ?? 0;
    const perDay = dates.map((d) => (allot.get(`${d}|${key}`) ?? base) - (used.get(`${d}|${key}`) ?? 0));
    result.set(key, Math.max(0, Math.min(...perDay)));
  }
  return result;
}

export async function getAvailability(mode: Mode, checkIn: string, checkOut: string): Promise<AvailabilityItem[]> {
  await expireUnpaid();
  const today = todayKST();
  const dates = occupiedDates(mode, checkIn, checkOut);
  const { rows, byRoom } = await loadOverrides(db(), mode, dates[0], dates[dates.length - 1]);
  const ovsOf = (key: string) => byRoom.get(key) ?? {};
  // 배정량이 0인 날이 끼면 "판매하지 않는 타입"이라 목록에서 아예 뺀다 (매진 표시와 구별).
  // 기본 배정량 0(당일특가·연박)도 판매 캘린더에서 그날 재고를 넣으면 보인다.
  const qty = new Map(rows.map((r) => [`${r.stay_date}|${r.room_key}`, r.qty]));
  const offered = (r: (typeof RESERVE_ROOMS)[number]) =>
    dates.every((d) => (qty.get(`${d}|${r.key}`) ?? r.allotment) > 0);
  // 대실은 시각과 무관하게 그날 대실 판매 타입 전부의 잔여를 돌려준다 (시각 필터는 화면에서, 서버가 준 plan 으로)
  const rooms = RESERVE_ROOMS.filter((r) => offered(r) && isSellable(r, mode, checkIn, checkOut, today, null, ovsOf(r.key)));
  if (rooms.length === 0) return [];
  const remaining = await remainingMap(db(), mode, dates, rooms.map((r) => r.key));
  return rooms.map((r) => {
    const ov = ovsOf(r.key)[checkIn];
    // 입실 시각은 첫 박, 퇴실 시각은 마지막 박 기준
    const lastOv = ovsOf(r.key)[addDays(checkOut, -1)];
    const times = mode === 'stay'
      ? { in: stayTimes(r, checkIn, ov).in, out: stayTimes(r, addDays(checkOut, -1), lastOv).out }
      : null;
    return {
      key: r.key,
      remaining: remaining.get(r.key) ?? 0,
      price: priceOf(r, mode, checkIn, checkOut, ovsOf(r.key)),
      daesil: mode === 'daesil' ? daesilPlan(r, checkIn, ov) : null,
      stayTimes: times && { ...times, changed: !!(ov?.timeIn || lastOv?.timeOut) },
    };
  });
}

export class ReserveError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function createReservation(input: Partial<ReservationRequest>, ip: string) {
  const today = todayKST();
  const mode: Mode = input.mode === 'daesil' ? 'daesil' : 'stay';
  const room = findRoom(clean(input.roomKey, 20));
  const checkIn = clean(input.checkIn, 10);
  const checkOut = mode === 'daesil' ? addDays(checkIn, 1) : clean(input.checkOut, 10);
  const guestName = clean(input.guestName, 30);
  const phoneRaw = clean(input.phone, 20);
  const visit = input.visit === 'car' ? 'car' : 'walk';
  const carNo = visit === 'car' ? clean(input.carNo, 20) : '';
  const request = clean(input.request, 300);
  // 현장 결제는 2026-10-30 폐지. 온라인 결제(card)는 토스 키가 있을 때만.
  const payMethod =
    input.payMethod === 'transfer' ? 'transfer' : input.payMethod === 'card' && tossEnabled() ? 'card' : null;
  if (!payMethod) throw new ReserveError('결제 방법을 다시 선택해 주세요');
  // 온라인 결제는 결제를 마칠 때까지 'awaiting_payment' (객실만 잡아 둠, 문자 없음)
  const status: ReservationStatus = payMethod === 'card' ? 'awaiting_payment' : 'pending';

  if (!room) throw new ReserveError('객실을 다시 선택해 주세요');
  const dateErr = validateDates(mode, checkIn, checkOut, today);
  if (dateErr) throw new ReserveError(dateErr);
  if (mode === 'daesil') {
    if (!isDaesilTime(input.daesilTime)) throw new ReserveError('대실 입실 시간을 선택해 주세요');
    if (isPastTime(checkIn, input.daesilTime, today)) throw new ReserveError('이미 지난 입실 시간입니다. 다른 시간을 선택해 주세요');
  }
  const dates = occupiedDates(mode, checkIn, checkOut);
  const ovs = (await loadOverrides(db(), mode, dates[0], dates[dates.length - 1])).byRoom.get(room.key) ?? {};
  if (!isSellable(room, mode, checkIn, checkOut, today, input.daesilTime, ovs)) {
    throw new ReserveError('선택하신 날짜·시간에는 판매하지 않는 객실입니다');
  }
  if (!guestName) throw new ReserveError('예약자 이름을 입력해 주세요');
  if (!PHONE_RE.test(phoneRaw)) throw new ReserveError('휴대폰 번호를 정확히 입력해 주세요');
  if (visit === 'car' && room.walkOnly) throw new ReserveError('이 객실은 도보 방문 전용입니다');
  if (visit === 'car' && !carNo) throw new ReserveError('차량번호를 입력해 주세요');
  if (!input.agree) throw new ReserveError('필수 약관에 동의해 주세요');

  const phone = normalizePhone(phoneRaw);
  const amount = priceOf(room, mode, checkIn, checkOut, ovs);
  const daesilTime = mode === 'daesil' ? (input.daesilTime as string) : null;
  const slot = daesilTime ? daesilSlot(room, checkIn, daesilTime, ovs[checkIn]) : null;
  const daesilHours = slot ? slot.plan.hours : null;
  const daesilEnd = slot ? slot.end : null;
  // 숙박은 예약 당시 입실(첫 박)·퇴실(마지막 박) 시각을 남긴다
  const lastNight = addDays(checkOut, -1);
  const stayIn = mode === 'stay' ? stayTimes(room, checkIn, ovs[checkIn]).in : null;
  const stayOut = mode === 'stay' ? stayTimes(room, lastNight, ovs[lastNight]).out : null;

  await expireUnpaid();
  const row = await db().begin(async (tx) => {
    // 같은 타입 예약끼리는 한 줄로 세워서 마지막 1실을 두 명이 동시에 잡지 못하게 한다.
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`${mode}:${room.key}`}))`;
    // 판매 캘린더 저장과 같은 잠금 안에서 마감·요금을 다시 확인한다
    const fresh = (await loadOverrides(tx, mode, dates[0], dates[dates.length - 1])).byRoom.get(room.key) ?? {};
    if (!isSellable(room, mode, checkIn, checkOut, today, input.daesilTime, fresh)) {
      throw new ReserveError('방금 판매가 마감되었습니다. 다른 객실이나 날짜를 선택해 주세요', 409);
    }
    if (priceOf(room, mode, checkIn, checkOut, fresh) !== amount) {
      throw new ReserveError('요금이 방금 변경되었습니다. 객실 목록에서 다시 확인해 주세요', 409);
    }
    const remaining = await remainingMap(tx, mode, occupiedDates(mode, checkIn, checkOut), [room.key]);
    if ((remaining.get(room.key) ?? 0) < 1) {
      throw new ReserveError('방금 예약이 마감되었습니다. 다른 객실이나 날짜를 선택해 주세요', 409);
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = `IW${checkIn.replace(/-/g, '').slice(2)}-${crypto.randomInt(1000, 10000)}`;
      const tossOrderId = payMethod === 'card' ? `${code}-${crypto.randomBytes(8).toString('hex')}` : null;
      const [r] = await tx<ReservationRow[]>`
        INSERT INTO web_reservations
          (code, mode, room_key, room_name, check_in, check_out, daesil_time, daesil_hours, daesil_end, stay_in, stay_out,
           guest_name, phone, visit, car_no, request, pay_method, amount, status, toss_order_id, ip)
        VALUES
          (${code}, ${mode}, ${room.key}, ${room.name}, ${checkIn}, ${checkOut}, ${daesilTime}, ${daesilHours}, ${daesilEnd},
           ${stayIn}, ${stayOut},
           ${guestName}, ${phone}, ${visit}, ${carNo}, ${request}, ${payMethod}, ${amount}, ${status}, ${tossOrderId}, ${ip})
        ON CONFLICT (code) DO NOTHING
        RETURNING *, to_char((created_at + make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})) AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS pay_deadline
      `;
      if (r) return r;
    }
    throw new ReserveError('잠시 후 다시 시도해 주세요', 500);
  });

  // 온라인 결제는 결제 승인(confirmCardPayment) 때 문자를 보낸다.
  if (row.pay_method === 'card') return row;

  // 문자는 예약 저장 뒤에 보낸다. 실패해도 예약은 유지된다.
  const usage = usageText(row);
  await Promise.all([
    sendSms(
      row.phone,
      `[일로와호텔] 예약 신청이 접수되었습니다.\n예약번호 ${row.code}\n${usage}\n입금하실 금액 ${won(row.amount)}\n입금 계좌: ${bankAccount()}\n입금 기한: ${row.pay_deadline}까지 (지나면 자동 취소)\n입금자명은 예약자 이름으로 부탁드립니다.\n입금이 확인되면 확정 문자를 보내드립니다.\n예약 확인·취소: ${checkUrl(row.code)}\n문의 ${HOTEL_TEL}`,
      'request_guest',
      row.id,
    ),
    ...hotelNotifyPhones().map((p) =>
      sendSms(
        p,
        `[홈페이지 예약신청] ${row.guest_name} ${formatPhoneForText(row.phone)}\n${usage}\n${won(row.amount)} ${PAY_LABELS[row.pay_method]}${row.visit === 'car' ? ` / 차량 ${row.car_no}` : ''}\n입금 확인 후 관리자 화면에서 확정해 주세요.`,
        'request_hotel',
        row.id,
      ),
    ),
  ]);

  return row;
}

/** 무통장 입금 계좌 (Railway 환경변수 RESERVE_BANK_ACCOUNT) */
export const bankAccount = () => process.env.RESERVE_BANK_ACCOUNT || '호텔(031-464-9661)로 문의해 주세요';

const minutesBetween = (a: string | null, b: string | null) => {
  if (!a || !b) return 0;
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(b) - m(a);
};

const formatPhoneForText = (p: string) => p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');

export function usageText(r: Pick<ReservationRow, 'mode' | 'room_name' | 'check_in' | 'check_out' | 'daesil_time' | 'daesil_end'>) {
  return r.mode === 'daesil'
    ? `${r.room_name} 대실 ${fmtDay(r.check_in)} ${r.daesil_time}~${r.daesil_end} (${fmtDuration(minutesBetween(r.daesil_time, r.daesil_end))})`
    : `${r.room_name} 숙박 ${fmtDay(r.check_in)}~${fmtDay(r.check_out)} ${nightsBetween(r.check_in, r.check_out)}박`;
}

// ─────────────────────────────────────────────────────────────
// 관리자
// ─────────────────────────────────────────────────────────────

export interface ReservationSearch {
  /** checkin = 입실일, created = 예약일, stay = 그 기간에 객실을 쓰는 예약(투숙일) */
  basis: 'checkin' | 'created' | 'stay';
  from: string;
  to: string;
  room?: string | null;
  status?: ReservationStatus | null;
  pay?: 'transfer' | 'card' | null;
  /** 검색어와 검색 대상 */
  q?: string;
  qField?: 'name' | 'phone' | 'code';
}

export interface SearchRow extends ReservationRow {
  /** 예약일시 (한국 시간 'YYYY-MM-DD HH:MM:SS') */
  created_kst: string;
  /** 입실 완료 처리 시각 (한국 시간 'MM/DD HH:MM') */
  checked_in_kst: string | null;
}

/** 예약내역 검색. 숙박/대실 탭·입실 상태·정렬·쪽 나누기는 화면에서 한다 (호텔 직접 예약은 건수가 많지 않다) */
export async function searchReservations(p: ReservationSearch) {
  await expireUnpaid();
  const sql = db();
  const q = (p.q ?? '').trim();
  const digits = q.replace(/\D/g, '');
  const keyword = !q
    ? sql``
    : p.qField === 'phone'
      ? digits ? sql`AND phone LIKE ${`%${digits}%`}` : sql`AND false`
      : p.qField === 'code'
        ? sql`AND code ILIKE ${`%${q}%`}`
        : sql`AND guest_name ILIKE ${`%${q}%`}`;
  const range =
    p.basis === 'created'
      ? sql`(created_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN ${p.from} AND ${p.to}`
      : p.basis === 'stay'
        ? sql`check_in <= ${p.to} AND check_out > ${p.from}`
        : sql`check_in BETWEEN ${p.from} AND ${p.to}`;
  return sql<SearchRow[]>`
    SELECT *,
      to_char((created_at + make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})) AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS pay_deadline,
      to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') AS created_kst,
      to_char(checked_in_at AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS checked_in_kst
    FROM web_reservations
    WHERE ${range}
      ${p.room ? sql`AND room_key = ${p.room}` : sql``}
      ${p.status ? sql`AND status = ${p.status}` : sql``}
      ${p.pay ? sql`AND pay_method = ${p.pay}` : sql``}
      ${keyword}
    ORDER BY check_in DESC, created_at DESC
    LIMIT 3000
  `;
}

/**
 * 새 예약 알림용: 최근 48시간 안에 들어온 "살아 있는" 예약 (입금 대기·확정).
 * 결제 중(awaiting_payment)은 결제가 끝나 확정될 때 잡히고, 취소·테스트 결제는 빠진다.
 * 관리자 화면이 본 예약 id 를 기억해 두고, 처음 보는 id 만 팝업한다.
 */
export async function recentReservations() {
  await expireUnpaid();
  return db()<SearchRow[]>`
    SELECT *,
      to_char((created_at + make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})) AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS pay_deadline,
      to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') AS created_kst,
      NULL AS checked_in_kst
    FROM web_reservations
    WHERE status IN ('pending', 'confirmed') AND created_at > now() - interval '48 hours'
    ORDER BY created_at DESC
    LIMIT 50
  `;
}

export interface WeekDay {
  day: string;
  daesil: number;   // 그날 대실 입실
  stay: number;     // 그날 숙박 입실
  cont: number;     // 연박으로 투숙 중 (그 전에 입실)
}

/** 7일 간의 입실 현황 + 확인 대기(입금 확인 필요) 건수. 취소·결제 중은 세지 않는다 */
export async function weekSummary(from: string) {
  await expireUnpaid();
  const sql = db();
  const [days, [pending]] = await Promise.all([
    sql<WeekDay[]>`
      SELECT d::date::text AS day,
        count(r.id) FILTER (WHERE r.mode = 'daesil' AND r.check_in = d::date)::int AS daesil,
        count(r.id) FILTER (WHERE r.mode = 'stay' AND r.check_in = d::date)::int AS stay,
        count(r.id) FILTER (WHERE r.mode = 'stay' AND r.check_in < d::date)::int AS cont
      FROM generate_series(${from}::date, ${addDays(from, 6)}::date, interval '1 day') AS d
      LEFT JOIN web_reservations r
        ON r.check_in <= d::date AND d::date < r.check_out AND r.status IN ('pending', 'confirmed', 'no_show')
      GROUP BY 1 ORDER BY 1
    `,
    sql<{ n: number }[]>`SELECT count(*)::int AS n FROM web_reservations WHERE status = 'pending'`,
  ]);
  return { days, pending: pending.n };
}

export interface ReservationUpdate {
  status?: ReservationStatus;
  adminMemo?: string;
  /** 입실 완료 처리 / 해제 */
  checkedIn?: boolean;
  roomNo?: string;
  guestCount?: number | null;
  /** 토스 환불 사유 (기본: 호텔 사정) */
  cancelReason?: string;
}

export async function updateReservation(id: number, next: ReservationUpdate) {
  const sql = db();
  const [before] = await sql<ReservationRow[]>`SELECT * FROM web_reservations WHERE id = ${id}`;
  if (!before) throw new ReserveError('예약을 찾을 수 없습니다', 404);

  const isCard = before.pay_method === 'card';
  if (isCard && next.status && next.status !== before.status) {
    if (before.status === 'awaiting_payment') throw new ReserveError('결제가 진행 중인 예약입니다. 잠시 후 다시 확인해 주세요', 409);
    if (before.status === 'cancelled') throw new ReserveError('환불된 온라인 결제 예약은 되살릴 수 없습니다. 새로 예약해 주세요', 409);
    if (next.status === 'pending') throw new ReserveError('온라인 결제 예약은 확인 대기로 돌릴 수 없습니다', 409);
  }

  // 온라인 결제 예약을 취소하면 먼저 토스에서 전액 환불한다. 환불이 실패하면 취소하지 않는다.
  let refunded = false;
  if (isCard && next.status === 'cancelled' && before.payment_key && !before.refunded_at) {
    const r = await cancelPayment(before.payment_key, next.cancelReason ?? '호텔 사정에 의한 예약 취소');
    if (!r.ok && r.data.code !== 'ALREADY_CANCELED_PAYMENT') {
      console.error('[updateReservation] 토스 환불 실패', before.code, r.status, r.data.code, r.data.message);
      throw new ReserveError(`환불에 실패했습니다: ${r.data.message ?? r.status}. 토스페이먼츠 상점관리자에서 확인해 주세요`, 502);
    }
    await sql`UPDATE web_reservations SET refunded_at = now() WHERE id = ${id}`;
    refunded = true;
  }

  // 취소했던 예약을 되살릴 때는 객실이 남아 있는지 다시 확인한다.
  if (next.status && HOLDING.includes(next.status) && !HOLDING.includes(before.status)) {
    const remaining = await remainingMap(sql, before.mode, occupiedDates(before.mode, before.check_in, before.check_out), [before.room_key]);
    if ((remaining.get(before.room_key) ?? 0) < 1) throw new ReserveError('배정량이 남아 있지 않아 되살릴 수 없습니다', 409);
  }

  const [after] = await sql<ReservationRow[]>`
    UPDATE web_reservations SET
      status = ${next.status ?? before.status},
      admin_memo = ${next.adminMemo ?? before.admin_memo},
      checked_in_at = CASE ${next.checkedIn ?? null}::boolean
                        WHEN true THEN COALESCE(checked_in_at, now()) WHEN false THEN NULL ELSE checked_in_at END,
      room_no = ${next.roomNo ?? before.room_no},
      guest_count = ${next.guestCount === undefined ? before.guest_count : next.guestCount},
      updated_at = now()
    WHERE id = ${id}
    RETURNING *, to_char((created_at + make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})) AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS pay_deadline
  `;

  if (next.status && next.status !== before.status) {
    const usage = usageText(after);
    if (next.status === 'confirmed') {
      const payLine =
        after.pay_method === 'transfer'
          ? '입금이 확인되었습니다. 감사합니다.'
          : '결제는 입실 시 프런트에서 해 주세요.';
      await sendSms(
        after.phone,
        `[일로와호텔] 예약이 확정되었습니다.\n예약번호 ${after.code}\n${usage}\n금액 ${won(after.amount)}\n${payLine}\n예약 확인·취소: ${checkUrl(after.code)}\n문의 ${HOTEL_TEL}`,
        'confirmed',
        after.id,
      );
    } else if (next.status === 'cancelled') {
      const refundLine = refunded ? `\n결제하신 ${won(after.amount)}은 전액 환불됩니다 (카드사에 따라 3~7일).` : '';
      await sendSms(
        after.phone,
        `[일로와호텔] 예약이 취소되었습니다.\n예약번호 ${after.code}\n${usage}${refundLine}\n문의 ${HOTEL_TEL}`,
        'cancelled',
        after.id,
      );
    }
  }
  return after;
}

// ─────────────────────────────────────────────────────────────
// 판매 캘린더 (야놀자 파트너센터식) — 날짜 × 타입별 상태·재고·요금·시간
//
// • 바꾼 값만 web_allotments 에 저장하고, 비어 있으면 기본값을 쓴다.
// • 재고는 "남은 판매 수"로 보이고 받는다. 저장은 배정량(= 재고 + 예약 수)으로 해서
//   이후 예약이 들어오면 재고가 저절로 줄어든다.
// ─────────────────────────────────────────────────────────────

export interface CalendarCell {
  date: string;
  roomKey: string;
  closed: boolean;
  qty: number;          // 배정량 (총 판매 수)
  used: number;         // 점유 중인 예약 수
  stock: number;        // 남은 판매 수
  price: number;
  timeIn: string;       // 숙박 입실 / 대실 입실 가능 시작
  timeOut: string;      // 숙박 퇴실 / 대실 퇴실 마감
  maxHours: number | null;
  changed: { qty: boolean; price: boolean; time: boolean };
}

export interface CalendarChanges {
  closed?: boolean;
  stock?: number;
  price?: number | null;      // null = 기본 요금으로
  timeIn?: string | null;     // null = 기본 시간으로
  timeOut?: string | null;
  maxHours?: number | null;
  reset?: boolean;            // 그 칸을 모두 기본값으로
}

export const calendarRooms = (mode: Mode) => RESERVE_ROOMS.filter((r) => (mode === 'daesil' ? !!r.daesil : true));

async function usedMap(sql: Sql, mode: Mode, from: string, to: string) {
  const rows = await sql<{ day: string; room_key: string; n: number }[]>`
    SELECT d::date::text AS day, r.room_key, count(*)::int AS n
    FROM generate_series(${from}::date, ${to}::date, interval '1 day') AS d
    JOIN web_reservations r ON r.check_in <= d::date AND d::date < r.check_out
    WHERE r.mode = ${mode} AND r.status IN ${sql(HOLDING)}
    GROUP BY 1, 2
  `;
  return new Map(rows.map((r) => [`${r.day}|${r.room_key}`, r.n]));
}

export async function getSalesCalendar(mode: Mode, from: string, to: string): Promise<CalendarCell[]> {
  await expireUnpaid();
  const sql = db();
  const [{ rows }, used] = await Promise.all([loadOverrides(sql, mode, from, to), usedMap(sql, mode, from, to)]);
  const byCell = new Map(rows.map((r) => [`${r.stay_date}|${r.room_key}`, r]));

  const cells: CalendarCell[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const room of calendarRooms(mode)) {
      const row = byCell.get(`${date}|${room.key}`);
      const ov = row ? toOverride(row) : undefined;
      const qty = row?.qty ?? room.allotment;
      const n = used.get(`${date}|${room.key}`) ?? 0;
      const plan = mode === 'daesil' ? daesilPlan(room, date, ov)! : null;
      const times = plan ? { in: fmtHour(plan.open), out: fmtHour(plan.close) } : stayTimes(room, date, ov);
      cells.push({
        date,
        roomKey: room.key,
        closed: !!row?.closed,
        qty,
        used: n,
        stock: Math.max(0, qty - n),
        price: priceOf(room, mode, date, addDays(date, 1), ov ? { [date]: ov } : {}),
        timeIn: times.in,
        timeOut: times.out,
        maxHours: plan?.hours ?? null,
        changed: {
          qty: row?.qty != null,
          price: row?.price != null,
          time: !!(row?.time_in || row?.time_out || row?.max_hours != null),
        },
      });
    }
  }
  return cells;
}

export interface CalendarEdit {
  roomKeys: string[];
  changes: CalendarChanges;
}

/**
 * 고른 날짜에 타입별 변경을 한 트랜잭션으로 적용한다 (하나라도 실패하면 아무것도 안 바뀜).
 * 넘긴 항목만 바뀐다 (undefined = 그대로, null = 기본값).
 */
export async function applyCalendarChanges(mode: Mode, dates: string[], edits: CalendarEdit[]) {
  const sorted = [...dates].sort();
  const from = sorted[0];
  const to = sorted[sorted.length - 1];
  const allKeys = [...new Set(edits.flatMap((e) => e.roomKeys))].sort();
  // 기한 지난 결제 대기를 먼저 정리해야 재고(= 배정량 − 예약 수)가 정확하다
  await expireUnpaid();
  await db().begin(async (tx) => {
    // 예약 생성과 같은 잠금 → 재고 계산 중에 예약이 끼어들지 않는다 (정렬 순서라 교착 없음)
    for (const key of allKeys) await tx`SELECT pg_advisory_xact_lock(hashtext(${`${mode}:${key}`}))`;
    const used = edits.some((e) => e.changes.stock !== undefined)
      ? await usedMap(tx, mode, from, to)
      : new Map<string, number>();

    for (const { roomKeys, changes: ch } of edits) {
      for (const date of sorted) {
        for (const key of roomKeys) {
          if (ch.reset) {
            await tx`DELETE FROM web_allotments WHERE stay_date = ${date} AND room_key = ${key} AND mode = ${mode}`;
            continue;
          }
          const set: Record<string, unknown> = {};
          if (ch.closed !== undefined) set.closed = ch.closed;
          if (ch.stock !== undefined) set.qty = ch.stock + (used.get(`${date}|${key}`) ?? 0);
          if (ch.price !== undefined) set.price = ch.price;
          if (ch.timeIn !== undefined) set.time_in = ch.timeIn;
          if (ch.timeOut !== undefined) set.time_out = ch.timeOut;
          if (ch.maxHours !== undefined) set.max_hours = ch.maxHours;
          if (Object.keys(set).length === 0) continue;
          const row = { stay_date: date, room_key: key, mode, ...set };
          await tx`
            INSERT INTO web_allotments ${tx(row)}
            ON CONFLICT (stay_date, room_key, mode) DO UPDATE SET ${tx(set)}, updated_at = now()
          `;
        }
      }
    }

    // 대실: 바꾼 뒤 입실 가능 시작 ~ 퇴실 마감이 최소 이용 시간도 안 되면 저장하지 않는다
    // (그대로 두면 캘린더엔 '판매'인데 손님 화면에선 아무 시각에도 안 보인다)
    if (mode === 'daesil') {
      const { byRoom } = await loadOverrides(tx, mode, from, to);
      for (const key of allKeys) {
        const room = findRoom(key)!;
        for (const date of sorted) {
          const p = daesilPlan(room, date, byRoom.get(key)?.[date]);
          if (p && (p.close > 24 || (p.close - p.open) * 60 < DAESIL_MIN_MINUTES)) {
            throw new ReserveError(
              `${room.name} ${fmtDay(date)}: 대실 입실 가능 시작(${fmtHour(p.open)})과 퇴실 마감(${fmtHour(p.close)}) 사이가 ${DAESIL_MIN_MINUTES / 60}시간 이상이어야 합니다`,
            );
          }
        }
      }
    }

    // 모두 기본값으로 돌아간 칸은 지운다
    await tx`
      DELETE FROM web_allotments
      WHERE mode = ${mode} AND stay_date BETWEEN ${from} AND ${to}
        AND qty IS NULL AND closed = false AND price IS NULL
        AND time_in IS NULL AND time_out IS NULL AND max_hours IS NULL
    `;
    await tx`
      INSERT INTO web_allotment_log (mode, dates, room_keys, changes)
      VALUES (${mode}, ${sorted}, ${allKeys}, ${tx.json(edits as unknown as postgres.JSONValue)})
    `;
  });
}

// ─────────────────────────────────────────────────────────────
// 무통장 입금 기한 초과 자동 취소
//
// 신청 후 TRANSFER_DEADLINE_MINUTES 안에 직원이 입금 확인(확정)을 하지 않으면
// 취소하고 객실을 돌려준다. 서버 시작 시 5분 간격 타이머(instrumentation.ts)와
// 조회·예약 직전에 함께 돈다. UPDATE … RETURNING 이라 같은 건이 두 번 처리되지 않는다.
// ─────────────────────────────────────────────────────────────

export async function expireUnpaid() {
  const expired = await db()<ReservationRow[]>`
    UPDATE web_reservations SET
      status = 'cancelled',
      admin_memo = CASE WHEN admin_memo = '' THEN '입금 기한 초과 자동 취소'
                        ELSE admin_memo || ' / 입금 기한 초과 자동 취소' END,
      updated_at = now()
    WHERE status = 'pending' AND pay_method = 'transfer'
      AND created_at < now() - make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})
    RETURNING *
  `;
  for (const r of expired) {
    void sendSms(
      r.phone,
      `[일로와호텔] 입금 기한이 지나 예약이 자동 취소되었습니다.\n예약번호 ${r.code}\n${usageText(r)}\n이미 입금하셨다면 호텔로 연락 주세요. ${HOTEL_TEL}`,
      'expired',
      r.id,
    );
  }

  // 온라인 결제창을 열고 끝내지 않은 건: 객실만 풀어 준다 (결제 전이라 문자 없음)
  await db()`
    UPDATE web_reservations SET status = 'cancelled', admin_memo = '결제 미완료', updated_at = now()
    WHERE status = 'awaiting_payment'
      AND created_at < now() - make_interval(mins => ${CARD_HOLD_MINUTES})
  `;
  return expired.length;
}

// ─────────────────────────────────────────────────────────────
// 온라인 결제 (토스페이먼츠 결제위젯)
//
// 1. 예약 신청(card) → 'awaiting_payment' 로 객실을 CARD_HOLD_MINUTES 동안 잡는다.
// 2. 손님이 결제창에서 인증 → successUrl 로 돌아옴 → confirmCardPayment()
// 3. 서버에 저장된 금액과 같을 때만 토스 승인 API 호출 → 'confirmed' + 확정 문자
// 행 잠금(FOR UPDATE) 안에서 승인하므로, 그 사이 만료 처리가 끼어들지 못한다.
// ─────────────────────────────────────────────────────────────

type ConfirmOutcome = { row: ReservationRow; fresh: boolean; test?: boolean } | { error: string; status: number };

export async function confirmCardPayment(orderId: string, paymentKey: string, amount: number) {
  // 취소로 바꾸는 UPDATE 가 롤백되지 않도록 트랜잭션 안에서는 throw 하지 않고 결과로 돌려준다.
  const result = await db().begin(async (tx): Promise<ConfirmOutcome> => {
    const [r] = await tx<ReservationRow[]>`
      SELECT * FROM web_reservations WHERE toss_order_id = ${orderId} AND pay_method = 'card' FOR UPDATE
    `;
    if (!r) return { error: '예약을 찾을 수 없습니다', status: 404 };
    if (r.status === 'confirmed' && r.payment_key === paymentKey) return { row: r, fresh: false }; // 새로고침
    if (r.status !== 'awaiting_payment') {
      return { error: '결제 가능 시간이 지나 예약이 취소되었습니다. 결제는 진행되지 않았으니 다시 예약해 주세요', status: 409 };
    }
    if (r.amount !== amount) {
      await tx`UPDATE web_reservations SET status = 'cancelled', admin_memo = '결제 금액 불일치', updated_at = now() WHERE id = ${r.id}`;
      return { error: '결제 금액이 예약 금액과 달라 결제를 진행하지 않았습니다. 다시 예약해 주세요', status: 400 };
    }

    const toss = await confirmPayment(paymentKey, orderId, r.amount);
    if (!toss.ok) {
      // 원인 추적용 (예: NOT_AVAILABLE_PAYMENT_BY_MERCHANT = 결제 UI 가 계약 안 된 상점아이디에 연결됨)
      console.error('[confirmCardPayment] 토스 승인 실패', orderId, toss.status, toss.data.code, toss.data.message);
      await tx`
        UPDATE web_reservations SET status = 'cancelled', admin_memo = ${`결제 승인 실패: ${toss.data.code ?? toss.status}`}, updated_at = now()
        WHERE id = ${r.id}
      `;
      return { error: toss.data.message ?? '결제 승인에 실패했습니다', status: 402 };
    }
    // 가상계좌처럼 승인 뒤에도 입금 전(WAITING_FOR_DEPOSIT)인 결제는 받지 않는다.
    // 지원하지 않는 결제수단이 켜져 있어도 입금 전 예약이 확정되지 않게 하는 안전장치.
    if (toss.data.status !== 'DONE') {
      await cancelPayment(paymentKey, '지원하지 않는 결제 방식').catch((e) => console.error('[confirmCardPayment] 취소 실패', orderId, e));
      await tx`
        UPDATE web_reservations SET status = 'cancelled', admin_memo = ${`지원하지 않는 결제 상태: ${toss.data.status ?? '?'}`}, updated_at = now()
        WHERE id = ${r.id}
      `;
      return { error: '이 결제 방식은 지원하지 않습니다. 카드나 간편결제로 다시 예약해 주세요', status: 400 };
    }
    // 테스트 모드(PG 심사 캡처용): 결제는 바로 취소하고 예약도 남기지 않는다. 문자도 보내지 않는다.
    if (tossTestMode()) {
      await cancelPayment(paymentKey, '심사용 테스트 결제').catch((e) => console.error('[confirmCardPayment] 테스트 취소 실패', orderId, e));
      const [row] = await tx<ReservationRow[]>`
        UPDATE web_reservations SET status = 'cancelled', payment_key = ${paymentKey}, refunded_at = now(),
          admin_memo = '심사용 테스트 결제 (자동 취소)', updated_at = now()
        WHERE id = ${r.id}
        RETURNING *
      `;
      return { row, fresh: false, test: true };
    }

    try {
      const [row] = await tx<ReservationRow[]>`
        UPDATE web_reservations SET
          status = 'confirmed', payment_key = ${paymentKey}, payment_method = ${toss.data.method ?? null},
          paid_at = now(), updated_at = now()
        WHERE id = ${r.id}
        RETURNING *
      `;
      return { row, fresh: true };
    } catch (e) {
      // 돈은 빠져나갔는데 예약 저장이 실패한 경우 — 바로 환불한다.
      console.error('[confirmCardPayment] 승인 후 저장 실패, 환불 시도', orderId, e);
      await cancelPayment(paymentKey, '시스템 오류로 예약 저장 실패').catch((err) => console.error('[confirmCardPayment] 환불 실패', orderId, err));
      throw e;
    }
  });

  if ('error' in result) throw new ReserveError(result.error, result.status);
  if (result.fresh) {
    const row = result.row;
    const usage = usageText(row);
    await Promise.all([
      sendSms(
        row.phone,
        `[일로와호텔] 결제가 완료되어 예약이 확정되었습니다.\n예약번호 ${row.code}\n${usage}\n결제 ${won(row.amount)} (${row.payment_method ?? '온라인 결제'})\n예약 확인·취소: ${checkUrl(row.code)}\n문의 ${HOTEL_TEL}`,
        'confirmed',
        row.id,
      ),
      ...hotelNotifyPhones().map((p) =>
        sendSms(
          p,
          `[홈페이지 예약·결제완료] ${row.guest_name} ${formatPhoneForText(row.phone)}\n${usage}\n${won(row.amount)} ${row.payment_method ?? '온라인 결제'}${row.visit === 'car' ? ` / 차량 ${row.car_no}` : ''}\n자동 확정되었습니다.`,
          'request_hotel',
          row.id,
        ),
      ),
    ]);
  }
  return Object.assign(result.row, { isTest: !!result.test });
}

/** 손님이 결제창을 닫거나 실패했을 때: 잡아 둔 객실을 바로 풀어 준다 */
export async function abandonCardPayment(orderId: string) {
  await db()`
    UPDATE web_reservations SET status = 'cancelled', admin_memo = '결제 취소·실패', updated_at = now()
    WHERE toss_order_id = ${orderId} AND pay_method = 'card' AND status = 'awaiting_payment'
  `;
}

// ─────────────────────────────────────────────────────────────
// 손님 예약 확인·직접 취소 — 예약번호 + 휴대폰 번호가 모두 맞아야 한다
// ─────────────────────────────────────────────────────────────

async function findGuestReservation(code: string, phone: string) {
  const digits = normalizePhone(phone);
  const [r] = await db()<SearchRow[]>`
    SELECT *,
      to_char((created_at + make_interval(mins => ${TRANSFER_DEADLINE_MINUTES})) AT TIME ZONE 'Asia/Seoul', 'MM/DD HH24:MI') AS pay_deadline,
      to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') AS created_kst,
      NULL AS checked_in_kst
    FROM web_reservations WHERE code = ${code.trim().toUpperCase()} AND phone = ${digits}
  `;
  if (!r) throw new ReserveError('예약번호와 휴대폰 번호가 맞는 예약이 없습니다', 404);
  return r;
}

const cancelTarget = (r: SearchRow) => ({ ...r, checked_in: !!r.checked_in_at });

/** 손님에게 보여 줄 예약 요약 + 직접 취소 가능 여부 */
export async function lookupGuestReservation(code: string, phone: string) {
  await expireUnpaid();
  const r = await findGuestReservation(code, phone);
  const check = guestCancelCheck(cancelTarget(r));
  return {
    code: r.code,
    status: r.status,
    roomName: r.room_name,
    usage: usageText(r),
    amount: r.amount,
    payMethod: r.pay_method,
    paymentMethod: r.payment_method,
    paid: r.pay_method === 'card' ? !!r.paid_at && !r.refunded_at : r.status === 'confirmed',
    refunded: !!r.refunded_at,
    payDeadline: r.status === 'pending' && r.pay_method === 'transfer' ? r.pay_deadline : null,
    canCancel: check.ok,
    cancelNote: check.reason,
  };
}

/** 손님 직접 취소: 규정상 전액 환불되는 경우만. 카드는 토스 전액 환불, 입금 확인된 무통장은 호텔이 계좌 환불 */
export async function guestCancelReservation(code: string, phone: string) {
  await expireUnpaid();
  const r = await findGuestReservation(code, phone);
  const check = guestCancelCheck(cancelTarget(r));
  if (!check.ok) throw new ReserveError(check.reason, 409);

  const memo = r.admin_memo ? `${r.admin_memo} / 손님 직접 취소` : '손님 직접 취소';
  await updateReservation(r.id, { status: 'cancelled', adminMemo: memo, cancelReason: '고객 요청 취소' });

  const usage = usageText(r);
  const bankRefund = r.pay_method === 'transfer' && r.status === 'confirmed'; // 입금 확인된 무통장
  if (bankRefund) {
    await sendSms(
      r.phone,
      `[일로와호텔] 입금하신 ${won(r.amount)}은 호텔에서 확인 후 환불해 드립니다. 환불받으실 계좌를 문자나 전화(${HOTEL_TEL})로 알려 주세요.\n예약번호 ${r.code}`,
      'cancelled',
      r.id,
    );
  }
  await Promise.all(
    hotelNotifyPhones().map((p) =>
      sendSms(
        p,
        `[홈페이지 예약취소-손님] ${r.guest_name} ${formatPhoneForText(r.phone)}\n${usage}\n${won(r.amount)} ${PAY_LABELS[r.pay_method]}\n${
          r.pay_method === 'card' ? '카드 전액 환불 완료' : bankRefund ? '무통장 입금분 계좌 환불 필요' : '입금 전 취소'
        }\n다른 채널 재고를 다시 열어 주세요.`,
        'request_hotel',
        r.id,
      ),
    ),
  );
  return { code: r.code, refunded: r.pay_method === 'card' && !!r.paid_at, bankRefund };
}
