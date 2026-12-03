import { NextRequest, NextResponse } from 'next/server';
import { weekSummary } from '@/lib/reserveServer';
import { isDateKey, todayKST } from '@/lib/reserveCore';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.cookies.get('admin_session')?.value === pw;
}

// GET /api/admin/reserve/week?from=2026-11-30 → 7일 입실 현황 + 확인 대기 건수
export async function GET(req: NextRequest) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const from = req.nextUrl.searchParams.get('from');
  try {
    return NextResponse.json(await weekSummary(isDateKey(from) ? from : todayKST()));
  } catch (e) {
    console.error('[admin/reserve/week]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
