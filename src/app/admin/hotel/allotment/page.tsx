import { redirect } from 'next/navigation';

// 예전 "판매 객실 수" 화면 → 판매 캘린더로 옮겼다
export default function Page() {
  redirect('/admin/hotel/sales-calendar');
}
