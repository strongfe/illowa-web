'use client';

// ═══════════════════════════════════════════════════════════════
// 손님 예약 확인 · 직접 취소
// • 예약번호 + 휴대폰 번호로 조회 (문자에 온 링크는 ?code= 로 예약번호가 미리 채워진다)
// • 환불 규정상 전액 환불되는 경우에만 취소 버튼을 보여 준다 (판단은 서버가 다시 한다)
// ═══════════════════════════════════════════════════════════════

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { CANCEL_POLICY } from '@/data/reserveConfig';
import { PAY_LABELS, STATUS_LABELS, formatPhone, won, type PayMethod, type ReservationStatus } from '@/lib/reserveCore';

interface Found {
  code: string;
  status: ReservationStatus;
  roomName: string;
  usage: string;
  amount: number;
  payMethod: PayMethod;
  paymentMethod: string | null;
  paid: boolean;
  refunded: boolean;
  payDeadline: string | null;
  canCancel: boolean;
  cancelNote: string;
}

const HOTEL_TEL = '031-464-9661';
const BADGE: Record<ReservationStatus, string> = {
  awaiting_payment: 'bg-blue-100 text-blue-700',
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-green-100 text-green-800',
  cancelled: 'bg-neutral-200 text-neutral-600',
  no_show: 'bg-red-100 text-red-700',
};

export default function ReservationCheck() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get('code') ?? '');
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ refunded: boolean; bankRefund: boolean } | null>(null);

  const post = async (path: string) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim(), phone }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error ?? '요청을 처리하지 못했습니다');
    return j;
  };

  const lookup = async () => {
    setError('');
    setDone(null);
    setBusy(true);
    try {
      setFound(await post('/api/reserve/lookup'));
    } catch (e) {
      setFound(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!found) return;
    const msg = found.payMethod === 'card' && found.paid
      ? `예약을 취소하고 ${won(found.amount)}을 전액 환불할까요?\n(카드사에 따라 3~7일 걸립니다)`
      : '예약을 취소할까요?';
    if (!window.confirm(msg)) return;
    setError('');
    setBusy(true);
    try {
      const r = await post('/api/reserve/cancel');
      setDone({ refunded: r.refunded, bankRefund: r.bankRefund });
      setFound(await post('/api/reserve/lookup'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-200 font-sans">
      <div className="mx-auto min-h-screen max-w-[480px] bg-[#fff] text-neutral-900">
        <header className="flex h-[52px] items-center gap-2 bg-[#111] px-2 text-white">
          <Link href="/reserve" aria-label="예약 화면으로" className="p-2"><ArrowLeft size={22} /></Link>
          <h1 className="text-[16px] font-semibold">예약 확인 · 취소</h1>
          <span className="ml-auto pr-3 text-[11px] tracking-[3px] text-[#C9A84C]">ILLOWA</span>
        </header>

        <form
          className="space-y-3 px-4 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            void lookup();
          }}
        >
          <p className="text-sm text-neutral-600">예약 문자에 있는 예약번호와 예약하신 휴대폰 번호를 입력해 주세요.</p>
          <label className="block">
            <span className="text-[13px] font-semibold">예약번호</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="예: IW261215-1234"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-[15px]"
              autoComplete="off"
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">휴대폰 번호</span>
            <input
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              placeholder="010-1234-5678"
              inputMode="tel"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-[15px]"
            />
          </label>
          <button
            type="submit"
            disabled={busy || !code.trim() || phone.replace(/\D/g, '').length < 10}
            className="w-full rounded-lg bg-neutral-900 py-3 text-[15px] font-semibold text-white disabled:opacity-40"
          >
            {busy && !found ? '확인 중…' : '예약 확인'}
          </button>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </form>

        {done && (
          <div className="mx-4 mb-4 flex gap-2 rounded-lg bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={20} className="shrink-0" />
            <div>
              <p className="font-semibold">예약이 취소되었습니다.</p>
              {done.refunded && <p className="mt-1">결제하신 금액은 전액 환불됩니다. 카드사에 따라 3~7일 걸립니다.</p>}
              {done.bankRefund && <p className="mt-1">입금하신 금액은 호텔에서 확인 후 환불해 드립니다. 환불 계좌를 알려 주세요 ({HOTEL_TEL}).</p>}
              <p className="mt-1">취소 문자도 보내드렸습니다.</p>
            </div>
          </div>
        )}

        {found && (
          <section className="mx-4 mb-5 rounded-xl border border-neutral-200 p-4">
            <div className="flex items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${BADGE[found.status]}`}>{STATUS_LABELS[found.status]}</span>
              <span className="font-mono text-sm text-neutral-500">{found.code}</span>
            </div>
            <p className="mt-2 text-[15px] font-semibold">{found.usage}</p>
            <dl className="mt-2 grid grid-cols-[72px_1fr] gap-y-1 text-[14px]">
              <dt className="text-neutral-500">금액</dt>
              <dd>{won(found.amount)}</dd>
              <dt className="text-neutral-500">결제</dt>
              <dd>
                {PAY_LABELS[found.payMethod]}{found.paymentMethod ? ` (${found.paymentMethod})` : ''}
                {' · '}
                {found.refunded ? '환불됨' : found.paid ? '결제 완료' : found.status === 'pending' ? '입금 대기' : '-'}
              </dd>
              {found.payDeadline && (
                <>
                  <dt className="text-neutral-500">입금 기한</dt>
                  <dd className="font-semibold text-red-600">{found.payDeadline}</dd>
                </>
              )}
            </dl>

            {found.status !== 'cancelled' && (
              <div className="mt-4 border-t border-neutral-100 pt-4">
                {found.canCancel ? (
                  <>
                    <p className="mb-2 text-[13px] text-neutral-600">
                      {found.paid ? '지금 취소하면 전액 환불됩니다.' : '지금 취소할 수 있습니다.'} ({found.cancelNote.replace(' · 전액 환불', '')})
                    </p>
                    <button
                      onClick={() => void cancel()}
                      disabled={busy}
                      className="w-full rounded-lg border border-red-300 py-3 text-[15px] font-semibold text-red-600 disabled:opacity-40"
                    >
                      {busy ? '처리 중…' : found.payMethod === 'card' && found.paid ? '예약 취소 · 전액 환불' : '예약 취소'}
                    </button>
                  </>
                ) : (
                  <p className="rounded-lg bg-neutral-100 p-3 text-[13px] text-neutral-700">
                    {found.cancelNote}
                    <br />
                    <a href={`tel:${HOTEL_TEL}`} className="mt-1 inline-block font-semibold text-[#9a7b2c] underline">호텔 전화 {HOTEL_TEL}</a>
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        <section className="border-t border-neutral-100 bg-neutral-50 px-4 py-4">
          <h2 className="mb-2 text-[14px] font-bold">취소 · 환불 규정</h2>
          <ul className="list-disc space-y-1 pl-5 text-[12px] text-neutral-600">
            {CANCEL_POLICY.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
