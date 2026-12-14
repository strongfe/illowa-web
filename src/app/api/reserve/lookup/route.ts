import { NextRequest, NextResponse } from 'next/server';
import { lookupGuestReservation, ReserveError } from '@/lib/reserveServer';
import { clientIp, rateLimited } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// POST /api/reserve/lookup  { code, phone } — 손님 예약 확인 (10분에 20번까지)
export async function POST(req: NextRequest) {
  if (rateLimited(`lookup:${clientIp(req.headers)}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: '잠시 후 다시 시도해 주세요' }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const code = typeof body.code === 'string' ? body.code.slice(0, 30) : '';
  const phone = typeof body.phone === 'string' ? body.phone.slice(0, 20) : '';
  if (!code || !phone) return NextResponse.json({ error: '예약번호와 휴대폰 번호를 입력해 주세요' }, { status: 400 });
  try {
    return NextResponse.json(await lookupGuestReservation(code, phone));
  } catch (e) {
    if (e instanceof ReserveError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[reserve/lookup]', e);
    return NextResponse.json({ error: '예약을 불러오지 못했습니다. 호텔(031-464-9661)로 연락 주세요' }, { status: 500 });
  }
}
