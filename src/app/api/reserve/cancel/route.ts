import { NextRequest, NextResponse } from 'next/server';
import { guestCancelReservation, ReserveError } from '@/lib/reserveServer';
import { clientIp, rateLimited } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// POST /api/reserve/cancel  { code, phone } — 손님 직접 취소 (규정상 전액 환불되는 경우만, 10분에 10번까지)
export async function POST(req: NextRequest) {
  if (rateLimited(`cancel:${clientIp(req.headers)}`, 10, 10 * 60_000)) {
    return NextResponse.json({ error: '잠시 후 다시 시도해 주세요' }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const code = typeof body.code === 'string' ? body.code.slice(0, 30) : '';
  const phone = typeof body.phone === 'string' ? body.phone.slice(0, 20) : '';
  if (!code || !phone) return NextResponse.json({ error: '예약번호와 휴대폰 번호를 입력해 주세요' }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await guestCancelReservation(code, phone)) });
  } catch (e) {
    if (e instanceof ReserveError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[reserve/cancel]', e);
    return NextResponse.json({ error: '취소 처리 중 문제가 생겼습니다. 호텔(031-464-9661)로 연락 주세요' }, { status: 500 });
  }
}
