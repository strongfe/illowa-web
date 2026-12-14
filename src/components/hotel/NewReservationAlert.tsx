'use client';

// ═══════════════════════════════════════════════════════════════
// 새 예약 팝업 — 관리자 화면 어디에 있든 30초마다 확인해서 새 예약이 들어오면 띄운다.
//
// • 대상: 입금 대기(무통장) · 확정(온라인 결제 완료). 결제 중·취소는 제외 (서버 /api/admin/reserve/recent).
// • 이 기기에서 이미 본 예약 id 를 localStorage 에 기억 → 처음 보는 예약만 팝업.
//   처음 여는 기기에서는 지금 있는 예약을 모두 "본 것"으로 두고 그 뒤 들어오는 것부터 알린다.
// • 알림음 + 탭 제목 깜빡임, 허락하면 바탕화면 알림(다른 탭에 있어도 보임).
// ═══════════════════════════════════════════════════════════════

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PAY_LABELS, fmtDay, won } from '@/lib/reserveCore';

interface Recent {
  id: number | string; // DB BIGSERIAL 이라 문자열로 올 수 있다 → 비교는 항상 String(id)
  code: string;
  mode: 'stay' | 'daesil';
  room_name: string;
  check_in: string;
  check_out: string;
  daesil_time: string | null;
  daesil_end: string | null;
  guest_name: string;
  phone: string;
  amount: number;
  pay_method: 'onsite' | 'transfer' | 'card';
  payment_method: string | null;
  status: 'pending' | 'confirmed';
  pay_deadline: string;
  created_kst: string;
}

const SEEN_KEY = 'illowa.seenReservations';
const POLL_MS = 30_000;

const readSeen = (): string[] | null => {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    return v ? (JSON.parse(v) as unknown[]).map(String) : null;
  } catch {
    return null;
  }
};
const writeSeen = (ids: string[]) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-300)));
  } catch {
    /* 저장이 막힌 브라우저: 이번 화면에서만 기억 */
  }
};

const fmtPhone = (p: string) => p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
const usage = (r: Recent) =>
  r.mode === 'daesil'
    ? `대실 ${fmtDay(r.check_in)} ${r.daesil_time ?? ''}~${r.daesil_end ?? ''}`
    : `숙박 ${fmtDay(r.check_in)} ~ ${fmtDay(r.check_out)}`;

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.25 + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.25);
      o.stop(ctx.currentTime + i * 0.25 + 0.23);
    });
    setTimeout(() => void ctx.close(), 1000);
  } catch {
    /* 소리를 못 내는 환경 */
  }
}

export default function NewReservationAlert() {
  const router = useRouter();
  const [alerts, setAlerts] = useState<Recent[]>([]);
  const [notifyPerm, setNotifyPerm] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const seenRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const res = await fetch('/api/admin/reserve/recent').catch(() => null);
      if (!alive || !res?.ok) return;
      const rows = (await res.json()) as Recent[];
      if (!alive) return;

      if (seenRef.current === null) {
        const stored = readSeen();
        if (stored === null) {
          // 이 기기에서 처음: 지금 있는 예약은 알리지 않는다
          seenRef.current = new Set(rows.map((r) => String(r.id)));
          writeSeen([...seenRef.current]);
          return;
        }
        seenRef.current = new Set(stored);
      }
      const seen = seenRef.current;
      const fresh = rows.filter((r) => !seen.has(String(r.id)));
      if (fresh.length === 0) return;

      setAlerts((prev) => {
        const known = new Set(prev.map((a) => String(a.id)));
        const added = fresh.filter((r) => !known.has(String(r.id)));
        if (added.length === 0) return prev;
        beep();
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const r = added[0];
          new Notification(`새 예약 ${added.length}건 — 일로와호텔`, {
            body: `${r.guest_name} · ${r.room_name} ${usage(r)} · ${won(r.amount)}`,
            tag: 'illowa-new-reservation',
          });
        }
        return [...added, ...prev];
      });
    };

    const first = setTimeout(() => {
      setNotifyPerm(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
      void check();
    }, 0);
    const timer = setInterval(() => void check(), POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // 팝업이 떠 있는 동안 탭 제목 깜빡임
  useEffect(() => {
    if (alerts.length === 0) return;
    const original = document.title;
    let on = false;
    const t = setInterval(() => {
      on = !on;
      document.title = on ? `🔔 새 예약 ${alerts.length}건` : original;
    }, 1000);
    return () => {
      clearInterval(t);
      document.title = original;
    };
  }, [alerts.length]);

  const acknowledge = () => {
    const seen = seenRef.current ?? new Set<string>();
    alerts.forEach((a) => seen.add(String(a.id)));
    seenRef.current = seen;
    writeSeen([...seen]);
    setAlerts([]);
  };

  if (alerts.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-[#fff] shadow-2xl">
        <div className="sticky top-0 flex items-center gap-2 border-b bg-amber-50 px-4 py-3">
          <span className="text-xl">🔔</span>
          <h2 className="text-lg font-bold">새 예약 {alerts.length}건</h2>
        </div>

        <ul className="divide-y">
          {alerts.map((r) => (
            <li key={String(r.id)} className="px-4 py-3 text-sm">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-semibold ${
                    r.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {r.status === 'confirmed' ? '결제 완료 · 확정' : '입금 대기'}
                </span>
                <span className="font-mono text-xs text-gray-500">{r.code}</span>
              </div>
              <div className="mt-1.5 text-[15px]">
                <b>{r.room_name}</b> {usage(r)}
              </div>
              <div className="mt-0.5 text-gray-700">
                {r.guest_name} · <a href={`tel:${r.phone}`} className="text-blue-600 underline">{fmtPhone(r.phone)}</a>
              </div>
              <div className="mt-0.5 text-gray-700">
                {won(r.amount)} · {PAY_LABELS[r.pay_method]}{r.payment_method ? ` (${r.payment_method})` : ''}
              </div>
              {r.status === 'pending' && r.pay_method === 'transfer' && (
                <div className="mt-0.5 text-xs font-semibold text-red-600">입금 기한 {r.pay_deadline} — 입금 확인 후 확정해 주세요</div>
              )}
              <div className="mt-0.5 text-xs text-gray-400">예약 {r.created_kst.slice(5, 16)}</div>
            </li>
          ))}
        </ul>

        <p className="px-4 pb-2 text-xs text-gray-500">
          야놀자·여기어때 등 다른 채널에서 같은 객실이 팔리지 않게 마감 처리해 주세요.
        </p>
        {notifyPerm === 'default' && (
          <button
            onClick={async () => setNotifyPerm(await Notification.requestPermission())}
            className="mx-4 mb-2 text-xs text-blue-600 underline"
          >
            다른 탭에 있어도 알림 받기 (바탕화면 알림 켜기)
          </button>
        )}

        <div className="sticky bottom-0 flex gap-2 border-t bg-[#fff] px-4 py-3">
          <button onClick={acknowledge} className="flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold">
            확인
          </button>
          <button
            onClick={() => {
              acknowledge();
              router.push('/admin/hotel/web-reserve');
            }}
            className="flex-1 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            예약내역 보기
          </button>
        </div>
      </div>
    </div>
  );
}
