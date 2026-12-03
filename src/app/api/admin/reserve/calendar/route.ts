import { NextRequest, NextResponse } from 'next/server';
import {
  ReserveError, applyCalendarChanges, calendarRooms, getSalesCalendar, type CalendarChanges, type CalendarEdit,
} from '@/lib/reserveServer';
import { TIME_RE, addDays, isDateKey, nightsBetween, todayKST, type Mode } from '@/lib/reserveCore';

export const dynamic = 'force-dynamic';

/** 판매 캘린더로 손댈 수 있는 기간: 오늘 ~ 120일 뒤 */
const EDITABLE_DAYS = 120;

function checkAuth(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.cookies.get('admin_session')?.value === pw;
}

// GET /api/admin/reserve/calendar?mode=stay&from=2026-11-29&to=2027-01-02
export async function GET(req: NextRequest) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const p = req.nextUrl.searchParams;
  const mode: Mode = p.get('mode') === 'daesil' ? 'daesil' : 'stay';
  const from = p.get('from');
  const to = p.get('to');
  if (!isDateKey(from) || !isDateKey(to) || to < from || nightsBetween(from, to) > 62) {
    return NextResponse.json({ error: '기간이 올바르지 않습니다' }, { status: 400 });
  }
  try {
    return NextResponse.json({ today: todayKST(), cells: await getSalesCalendar(mode, from, to) });
  } catch (e) {
    console.error('[admin/reserve/calendar]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

const optTime = (v: unknown) => v === null || (typeof v === 'string' && TIME_RE.test(v));
const optInt = (v: unknown, min: number, max: number) =>
  v === null || (Number.isInteger(v) && (v as number) >= min && (v as number) <= max);

/** 변경 한 묶음 검사. 문제 없으면 정리한 값, 있으면 null */
function parseChanges(c: Record<string, unknown>): CalendarChanges | null {
  const bad =
    (c.closed !== undefined && typeof c.closed !== 'boolean') ||
    (c.stock !== undefined && !(Number.isInteger(c.stock) && (c.stock as number) >= 0 && (c.stock as number) <= 50)) ||
    // 0원 상품은 결제가 안 되므로 최소 1,000원
    (c.price !== undefined && !optInt(c.price, 1000, 5_000_000)) ||
    (c.timeIn !== undefined && !optTime(c.timeIn)) ||
    (c.timeOut !== undefined && !optTime(c.timeOut)) ||
    (c.maxHours !== undefined && !optInt(c.maxHours, 1, 24)) ||
    (c.reset !== undefined && typeof c.reset !== 'boolean');
  if (bad) return null;
  const changes: CalendarChanges = {
    closed: c.closed as boolean | undefined,
    stock: c.stock as number | undefined,
    price: c.price as number | null | undefined,
    timeIn: c.timeIn as string | null | undefined,
    timeOut: c.timeOut as string | null | undefined,
    maxHours: c.maxHours as number | null | undefined,
    reset: c.reset === true ? true : undefined,
  };
  return Object.values(changes).some((v) => v !== undefined) ? changes : null;
}

// PUT /api/admin/reserve/calendar
//   { mode, dates: [...], edits: [{ roomKeys: [...], changes: {...} }, ...] }  — 한 트랜잭션으로 전부 적용
export async function PUT(req: NextRequest) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const mode: Mode = body.mode === 'daesil' ? 'daesil' : 'stay';
  const today = todayKST();
  const last = addDays(today, EDITABLE_DAYS);
  const dates: unknown[] = Array.isArray(body.dates) ? body.dates : [];
  const rawEdits: unknown[] = Array.isArray(body.edits) ? body.edits : [];
  const allowedKeys = new Set(calendarRooms(mode).map((r) => r.key as string));

  if (
    dates.length === 0 || dates.length > 130 || !dates.every((d) => isDateKey(d) && d >= today && d <= last) ||
    rawEdits.length === 0 || rawEdits.length > 30
  ) {
    return NextResponse.json({ error: '잘못된 값이 있습니다' }, { status: 400 });
  }
  const edits: CalendarEdit[] = [];
  for (const e of rawEdits as { roomKeys?: unknown; changes?: unknown }[]) {
    const keys: unknown[] = Array.isArray(e?.roomKeys) ? e.roomKeys : [];
    const changes = parseChanges((e?.changes ?? {}) as Record<string, unknown>);
    if (keys.length === 0 || !keys.every((k) => typeof k === 'string' && allowedKeys.has(k)) || !changes) {
      return NextResponse.json({ error: '잘못된 값이 있습니다' }, { status: 400 });
    }
    edits.push({ roomKeys: [...new Set(keys as string[])], changes });
  }

  try {
    await applyCalendarChanges(mode, [...new Set(dates as string[])], edits);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ReserveError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[admin/reserve/calendar PUT]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
