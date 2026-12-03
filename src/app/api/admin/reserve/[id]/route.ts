import { NextRequest, NextResponse } from 'next/server';
import { updateReservation, ReserveError } from '@/lib/reserveServer';
import type { ReservationStatus } from '@/lib/reserveCore';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.cookies.get('admin_session')?.value === pw;
}

const STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'cancelled', 'no_show'];

// PATCH /api/admin/reserve/123  { status?, adminMemo?, checkedIn?, roomNo?, guestCount? }
// 확정·취소로 바뀌면 손님에게 문자가 나간다.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number((await params).id);
  const body = await req.json().catch(() => ({}));
  const status = STATUSES.includes(body.status) ? (body.status as ReservationStatus) : undefined;
  const adminMemo = typeof body.adminMemo === 'string' ? body.adminMemo.slice(0, 500) : undefined;
  // 입실 처리 (문자 없음)
  const checkedIn = typeof body.checkedIn === 'boolean' ? body.checkedIn : undefined;
  const roomNo = typeof body.roomNo === 'string' ? body.roomNo.trim().slice(0, 20) : undefined;
  const guestCount =
    body.guestCount === null ? null
      : Number.isInteger(body.guestCount) && body.guestCount >= 1 && body.guestCount <= 20 ? (body.guestCount as number)
        : undefined;

  try {
    return NextResponse.json(await updateReservation(id, { status, adminMemo, checkedIn, roomNo, guestCount }));
  } catch (e) {
    if (e instanceof ReserveError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[admin/reserve/:id]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
