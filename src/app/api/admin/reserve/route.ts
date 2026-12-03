import { NextRequest, NextResponse } from 'next/server';
import { searchReservations, type ReservationSearch } from '@/lib/reserveServer';
import { addDays, findRoom, isDateKey, nightsBetween, todayKST, type ReservationStatus } from '@/lib/reserveCore';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.cookies.get('admin_session')?.value === pw;
}

const STATUSES: ReservationStatus[] = ['awaiting_payment', 'pending', 'confirmed', 'cancelled', 'no_show'];

// GET /api/admin/reserve?basis=checkin&from=2026-12-01&to=2026-12-31&room=std&status=confirmed&pay=card&q=홍길동&qField=name
//   basis: checkin(입실일) / created(예약일) / stay(그 기간 투숙)
export async function GET(req: NextRequest) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const p = req.nextUrl.searchParams;
  const today = todayKST();
  const from = isDateKey(p.get('from')) ? p.get('from')! : today;
  const to = isDateKey(p.get('to')) ? p.get('to')! : addDays(today, 60);
  if (to < from || nightsBetween(from, to) > 366) {
    return NextResponse.json({ error: '기간은 1년 이내로 선택해 주세요' }, { status: 400 });
  }
  const basis = p.get('basis');
  const status = p.get('status') as ReservationStatus | null;
  const pay = p.get('pay');
  const qField = p.get('qField');
  const room = p.get('room');
  const search: ReservationSearch = {
    basis: basis === 'created' || basis === 'stay' ? basis : 'checkin',
    from,
    to,
    room: room && findRoom(room) ? room : null,
    status: status && STATUSES.includes(status) ? status : null,
    pay: pay === 'transfer' || pay === 'card' ? pay : null,
    q: (p.get('q') ?? '').slice(0, 50),
    qField: qField === 'phone' || qField === 'code' ? qField : 'name',
  };

  try {
    return NextResponse.json(await searchReservations(search));
  } catch (e) {
    console.error('[admin/reserve]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
