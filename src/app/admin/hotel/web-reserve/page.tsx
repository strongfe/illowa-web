import WebReservePage from '@/components/hotel/WebReservePage';
import { findRoom, isDateKey } from '@/lib/reserveCore';

// ?date=2026-12-24&room=std&mode=stay → 판매 캘린더의 "예약 N"에서 온 경우 그날·그 타입만 보여 준다
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const focus = isDateKey(p.date)
    ? {
        date: p.date,
        room: p.room && findRoom(p.room) ? p.room : null,
        mode: p.mode === 'daesil' ? ('daesil' as const) : p.mode === 'stay' ? ('stay' as const) : null,
      }
    : null;
  return <WebReservePage focus={focus} />;
}
