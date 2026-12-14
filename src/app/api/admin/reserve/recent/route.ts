import { NextRequest, NextResponse } from 'next/server';
import { recentReservations } from '@/lib/reserveServer';

export const dynamic = 'force-dynamic';

function checkAuth(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && req.cookies.get('admin_session')?.value === pw;
}

// GET /api/admin/reserve/recent → 최근 48시간 입금 대기·확정 예약 (새 예약 팝업용)
export async function GET(req: NextRequest) {
  if (!checkAuth(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const rows = await recentReservations();
    // 팝업에 필요한 값만 보낸다
    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        code: r.code,
        mode: r.mode,
        room_name: r.room_name,
        check_in: r.check_in,
        check_out: r.check_out,
        daesil_time: r.daesil_time,
        daesil_end: r.daesil_end,
        guest_name: r.guest_name,
        phone: r.phone,
        amount: r.amount,
        pay_method: r.pay_method,
        payment_method: r.payment_method,
        status: r.status,
        pay_deadline: r.pay_deadline,
        created_kst: r.created_kst,
      })),
    );
  } catch (e) {
    console.error('[admin/reserve/recent]', e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
