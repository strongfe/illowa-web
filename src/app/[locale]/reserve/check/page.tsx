import type { Metadata } from 'next';
import { Suspense } from 'react';
import ReservationCheck from '@/components/reserve/ReservationCheck';

export const metadata: Metadata = {
  title: '예약 확인 · 취소 | 일로와 호텔',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense>
      <ReservationCheck />
    </Suspense>
  );
}
