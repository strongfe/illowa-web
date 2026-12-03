'use client';

// ═══════════════════════════════════════════════════════════════
// 예약내역 검색 — 야놀자 파트너센터 "예약내역 통합검색"처럼
//
// • 1주일 간의 입실 현황 (날짜를 누르면 그날 입실 예약 검색)
// • 상세 검색: 기간(입실일/예약일/투숙일) · 예약상태 · 객실 타입 · 결제 · 검색어
// • 결과: 전체/대실/숙박 탭, 입실 전·완료 필터, 정렬, 쪽 나누기, 엑셀 다운로드
// • 줄마다 입실 완료 체크·입실 호수·인원 저장, "상세보기"에서 확정·취소(환불)·노쇼·메모
//   (확정/취소를 누르면 손님에게 문자가 나간다)
// ═══════════════════════════════════════════════════════════════

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Search, X } from 'lucide-react';
import {
  PAY_LABELS, RESERVE_ROOMS, STATUS_LABELS, WEEK, addDays, dayOfWeek, findRoom, nightsBetween, stayTimes, todayKST,
  won, type ReservationStatus,
} from '@/lib/reserveCore';

interface Row {
  id: number;
  code: string;
  mode: 'stay' | 'daesil';
  room_key: string;
  room_name: string;
  check_in: string;
  check_out: string;
  daesil_time: string | null;
  daesil_end: string | null;
  stay_in: string | null;
  stay_out: string | null;
  guest_name: string;
  phone: string;
  visit: 'walk' | 'car';
  car_no: string;
  request: string;
  pay_method: 'onsite' | 'transfer' | 'card';
  amount: number;
  status: ReservationStatus;
  admin_memo: string;
  created_kst: string;
  pay_deadline: string;
  payment_method: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  checked_in_at: string | null;
  checked_in_kst: string | null;
  room_no: string;
  guest_count: number | null;
}

interface WeekDay {
  day: string;
  daesil: number;
  stay: number;
  cont: number;
}

type Basis = 'checkin' | 'created' | 'stay';
type QField = 'name' | 'phone' | 'code';
interface Query {
  basis: Basis;
  from: string;
  to: string;
  sameDay: boolean;
  status: ReservationStatus | 'all';
  room: string;
  pay: 'all' | 'transfer' | 'card';
  qField: QField;
  q: string;
}
interface Focus {
  date: string;
  room: string | null;
  mode: 'stay' | 'daesil' | null;
}

const BASIS_LABEL: Record<Basis, string> = { checkin: '입실일', created: '예약일', stay: '투숙일' };
const STATUS_ORDER: ReservationStatus[] = ['pending', 'confirmed', 'cancelled', 'no_show', 'awaiting_payment'];
const BADGE: Record<ReservationStatus, string> = {
  awaiting_payment: 'bg-blue-100 text-blue-700',
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-green-100 text-green-800',
  cancelled: 'bg-gray-200 text-gray-600',
  no_show: 'bg-red-100 text-red-700',
};
const SORTS = {
  checkin_desc: '입실일 내림차순',
  checkin_asc: '입실일 오름차순',
  created_desc: '예약일시 내림차순',
  created_asc: '예약일시 오름차순',
} as const;
type Sort = keyof typeof SORTS;

const fmtPhone = (p: string) => p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
const fmtDate = (k: string) => `${k.replace(/-/g, '.')}(${WEEK[dayOfWeek(k)]})`;
const minutesBetween = (a: string | null, b: string | null) =>
  a && b ? Number(b.slice(0, 2)) * 60 + Number(b.slice(3, 5)) - Number(a.slice(0, 2)) * 60 - Number(a.slice(3, 5)) : 0;

/** 입실·퇴실 일시. 숙박은 예약 당시 시각(없으면 기본 시각) */
function inOut(r: Row) {
  if (r.mode === 'daesil') {
    return { in: `${fmtDate(r.check_in)} ${r.daesil_time ?? ''}`, out: `${fmtDate(r.check_in)} ${r.daesil_end ?? ''}` };
  }
  const room = findRoom(r.room_key);
  const tin = r.stay_in ?? (room ? stayTimes(room, r.check_in).in : '15:00');
  const tout = r.stay_out ?? (room ? stayTimes(room, addDays(r.check_out, -1)).out : '12:00');
  return { in: `${fmtDate(r.check_in)} ${tin}`, out: `${fmtDate(r.check_out)} ${tout}` };
}
const usageLabel = (r: Row) =>
  r.mode === 'stay'
    ? `${nightsBetween(r.check_in, r.check_out)}박`
    : `${Math.round(minutesBetween(r.daesil_time, r.daesil_end) / 6) / 10}시간`;
const isSameDay = (r: Row) => r.created_kst.slice(0, 10) === r.check_in;
const isPaid = (r: Row) =>
  r.pay_method === 'card' ? !!r.paid_at && !r.refunded_at : r.status === 'confirmed' || r.status === 'no_show';
const payState = (r: Row) =>
  r.pay_method === 'card'
    ? r.refunded_at ? '환불됨' : r.paid_at ? '결제 완료' : '결제 전'
    : r.status === 'pending' ? '입금 대기' : r.status === 'cancelled' ? '-' : '입금 확인';

export default function WebReservePage({ focus = null }: { focus?: Focus | null }) {
  const today = todayKST();
  const initial: Query = {
    basis: focus ? 'stay' : 'checkin',
    from: focus?.date ?? today,
    to: focus?.date ?? today,
    sameDay: false,
    status: 'all',
    room: focus?.room ?? 'all',
    pay: 'all',
    qField: 'name',
    q: '',
  };
  const blank: Query = { ...initial, basis: 'checkin', from: today, to: today, room: 'all' };
  const [draft, setDraft] = useState<Query>(initial);
  const [query, setQuery] = useState<Query>(initial);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'all' | 'stay' | 'daesil'>(focus?.mode ?? 'all');
  const [checkinFilter, setCheckinFilter] = useState<'all' | 'before' | 'done'>('all');
  const [sort, setSort] = useState<Sort>('checkin_desc');
  const [size, setSize] = useState(50);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [weekOpen, setWeekOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [weekFrom, setWeekFrom] = useState(addDays(today, -3));
  const [week, setWeek] = useState<{ days: WeekDay[]; pending: number } | null>(null);

  const [reloadNo, setReloadNo] = useState(0);
  const reload = () => setReloadNo((n) => n + 1);

  useEffect(() => {
    // 처음·조건 변경·처리 후 불러오고, 새 예약을 놓치지 않게 1분마다 다시 불러온다.
    // 늦게 온 이전 조건의 응답은 버린다 (alive).
    let alive = true;
    const run = async () => {
      const p = new URLSearchParams({ basis: query.basis, from: query.from, to: query.to, qField: query.qField, q: query.q });
      if (query.status !== 'all') p.set('status', query.status);
      if (query.room !== 'all') p.set('room', query.room);
      if (query.pay !== 'all') p.set('pay', query.pay);
      const [res, wr] = await Promise.all([
        fetch(`/api/admin/reserve?${p}`),
        fetch(`/api/admin/reserve/week?from=${weekFrom}`),
      ]);
      const j = await res.json();
      const w = wr.ok ? await wr.json() : null;
      if (!alive) return;
      if (!res.ok) {
        setError(j.error ?? '불러오기 실패');
        setRows([]);
      } else {
        setError('');
        setRows(j);
      }
      if (w) setWeek(w);
    };
    const first = setTimeout(() => void run(), 0);
    const timer = setInterval(() => void run(), 60_000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [query, weekFrom, reloadNo]);

  const apply = (q: Query) => {
    setDraft(q);
    setQuery(q);
    setPage(1);
  };

  // 화면에서 거르는 조건: 당일 예약만 → 탭 → 입실 상태 → 정렬
  const base = useMemo(() => (rows ?? []).filter((r) => !query.sameDay || isSameDay(r)), [rows, query.sameDay]);
  const counts = {
    all: base.length,
    daesil: base.filter((r) => r.mode === 'daesil').length,
    stay: base.filter((r) => r.mode === 'stay').length,
  };
  const filtered = useMemo(() => {
    const out = base
      .filter((r) => tab === 'all' || r.mode === tab)
      .filter((r) => checkinFilter === 'all' || (checkinFilter === 'done') === !!r.checked_in_at);
    const key = (r: Row) => (sort.startsWith('checkin') ? inOut(r).in.replace(/\(.\)/, '') : r.created_kst);
    out.sort((a, b) => (sort.endsWith('desc') ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
    return out;
  }, [base, tab, checkinFilter, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const curPage = Math.min(page, pages);
  const shown = filtered.slice((curPage - 1) * size, curPage * size);
  const live = filtered.filter((r) => r.status !== 'cancelled' && r.status !== 'awaiting_payment');
  const byStatus = (s: ReservationStatus) => filtered.filter((r) => r.status === s).length;
  const detail = detailId === null ? null : rows?.find((x) => x.id === detailId) ?? null;

  const update: UpdateFn = async (r, body, ask) => {
    if (ask && !window.confirm(ask)) return false;
    setBusy(r.id);
    const res = await fetch(`/api/admin/reserve/${r.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    setBusy(null);
    if (!res.ok) {
      window.alert(j.error ?? '처리 실패');
      return false;
    }
    reload();
    return true;
  };

  const download = () => {
    const head = [
      '예약번호', '예약상태', '판매유형', '객실', '이용', '입실일시', '퇴실일시', '예약일시', '당일예약', '예약자', '연락처', '방문',
      '차량번호', '결제방법', '결제수단', '금액', '결제상태', '입실완료', '입실호수', '입실인원', '요청사항', '직원메모',
    ];
    const lines = filtered.map((r) => {
      const t = inOut(r);
      return [
        r.code, STATUS_LABELS[r.status], r.mode === 'stay' ? '숙박' : '대실', r.room_name, usageLabel(r), t.in, t.out,
        r.created_kst, isSameDay(r) ? '당일' : '미리예약', r.guest_name, fmtPhone(r.phone), r.visit === 'car' ? '차량' : '도보',
        r.car_no, PAY_LABELS[r.pay_method], r.payment_method ?? '', r.amount, payState(r), r.checked_in_kst ?? '',
        r.room_no, r.guest_count ?? '', r.request, r.admin_memo,
      ];
    });
    const csv = [head, ...lines]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `홈페이지예약_${BASIS_LABEL[query.basis]}_${query.from}_${query.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const quick = (from: string, to: string) => setDraft((d) => ({ ...d, from, to }));

  return (
    <div className="mx-auto max-w-[1400px] p-4">
      <div className="mb-4">
        <h1 className="text-xl font-bold">예약내역 검색</h1>
        <p className="text-sm text-gray-500">홈페이지에서 예약한 손님을 입실 일자별·상세 조건별로 찾아봅니다.</p>
      </div>

      {week && week.pending > 0 && (
        <button
          onClick={() => apply({ ...blank, basis: 'created', from: addDays(today, -7), to: today, status: 'pending' })}
          className="mb-3 w-full rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-left text-sm font-semibold text-amber-900"
        >
          확인이 필요한 예약(입금 대기) {week.pending}건 — 눌러서 보기
        </button>
      )}

      {/* 1주일 간의 입실 현황 */}
      <section className="mb-3 rounded-xl border bg-[#fff]">
        <button onClick={() => setWeekOpen((v) => !v)} className="flex w-full items-center gap-1 px-4 py-3 text-left font-bold">
          1주일 간의 입실 현황
          <span className="ml-auto text-xs font-normal text-gray-500">{weekOpen ? '접기' : '펼치기'}</span>
          {weekOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {weekOpen && (
          <div className="border-t px-4 pb-4 pt-3">
            <p className="mb-3 text-xs text-gray-500">
              날짜를 누르면 그날 입실하는 예약을 찾습니다. 숙박·대실: 그날 입실하는 예약 수 · 연박: 연박으로 투숙 중인 예약 수 (취소 제외)
            </p>
            <div className="grid grid-cols-7 gap-2">
              {(week?.days ?? []).map((d) => {
                const on = query.basis === 'checkin' && query.from === d.day && query.to === d.day;
                const w = dayOfWeek(d.day);
                return (
                  <button
                    key={d.day}
                    onClick={() => apply({ ...blank, from: d.day, to: d.day })}
                    className={`rounded-lg border px-1 py-3 text-center ${on ? 'border-cyan-500 bg-cyan-50' : 'hover:border-gray-400'}`}
                  >
                    {d.day === today && <div className="mx-auto mb-0.5 w-fit rounded bg-blue-100 px-1 text-[10px] text-blue-700">오늘</div>}
                    <div className="text-xs text-gray-600">{d.day.slice(0, 7).replace('-', '.')}</div>
                    <div className="text-lg font-bold">
                      {d.day.slice(8)}{' '}
                      <span className={`text-sm font-normal ${w === 0 ? 'text-red-500' : w === 6 ? 'text-blue-600' : ''}`}>{WEEK[w]}</span>
                    </div>
                    <div className="mt-1 border-t pt-1 text-sm">
                      <div><span className="text-red-500">대실</span> {d.daesil}</div>
                      <div><span className="text-blue-600">숙박</span> {d.stay}</div>
                    </div>
                    <div className="mt-1 border-t pt-1 text-[11px] text-gray-500">연박 {d.cont}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button onClick={() => setWeekFrom(addDays(today, -3))} className="rounded border px-3 py-1 text-sm">오늘</button>
              <button onClick={() => setWeekFrom(addDays(weekFrom, -7))} className="rounded p-1 hover:bg-gray-100" aria-label="이전 주"><ChevronLeft size={18} /></button>
              <button onClick={() => setWeekFrom(addDays(weekFrom, 7))} className="rounded p-1 hover:bg-gray-100" aria-label="다음 주"><ChevronRight size={18} /></button>
            </div>
          </div>
        )}
      </section>

      {/* 예약내역 상세 검색 */}
      <section className="mb-5 rounded-xl border bg-[#fff]">
        <button onClick={() => setSearchOpen((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left font-bold">
          <Search size={16} /> 예약내역 상세 검색
          <span className="ml-auto text-xs font-normal text-gray-500">{searchOpen ? '접기' : '펼치기'}</span>
          {searchOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {searchOpen && (
          <form
            className="space-y-4 border-t px-4 pb-4 pt-4 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              apply(draft);
            }}
          >
            <p className="text-xs text-gray-500">조건을 설정한 뒤 &quot;검색&quot; 버튼을 눌러 주세요.</p>
            <Field label="기간">
              <select value={draft.basis} onChange={(e) => setDraft({ ...draft, basis: e.target.value as Basis })} className="rounded border px-2 py-1.5">
                <option value="checkin">입실일</option>
                <option value="created">예약일</option>
                <option value="stay">투숙일</option>
              </select>
              <div className="flex overflow-hidden rounded border">
                {([
                  ['어제', addDays(today, -1), addDays(today, -1)],
                  ['오늘', today, today],
                  ['내일', addDays(today, 1), addDays(today, 1)],
                  ['다음 7일', today, addDays(today, 6)],
                  ['지난 30일', addDays(today, -29), today],
                ] as const).map(([label, f, t]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => quick(f, t)}
                    className={`border-r px-3 py-1.5 last:border-r-0 ${draft.from === f && draft.to === t ? 'bg-blue-700 text-white' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className="rounded border px-2 py-1" />
              <span>~</span>
              <input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className="rounded border px-2 py-1" />
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={draft.sameDay} onChange={(e) => setDraft({ ...draft, sameDay: e.target.checked })} />
                당일 예약만 보기
              </label>
            </Field>
            <Field label="예약상태">
              {(['all', ...STATUS_ORDER] as const).map((s) => (
                <label key={s} className="flex items-center gap-1">
                  <input type="radio" name="status" checked={draft.status === s} onChange={() => setDraft({ ...draft, status: s })} />
                  {s === 'all' ? '전체' : STATUS_LABELS[s]}
                </label>
              ))}
            </Field>
            <Field label="객실 타입">
              <select value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} className="min-w-48 rounded border px-2 py-1.5">
                <option value="all">전체</option>
                {RESERVE_ROOMS.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
              </select>
              <span className="ml-4 text-gray-600">결제</span>
              <select value={draft.pay} onChange={(e) => setDraft({ ...draft, pay: e.target.value as Query['pay'] })} className="rounded border px-2 py-1.5">
                <option value="all">전체</option>
                <option value="card">온라인 결제</option>
                <option value="transfer">무통장 입금</option>
              </select>
            </Field>
            <Field label="검색어">
              <select value={draft.qField} onChange={(e) => setDraft({ ...draft, qField: e.target.value as QField })} className="rounded border px-2 py-1.5">
                <option value="name">예약자명</option>
                <option value="phone">전화번호</option>
                <option value="code">예약번호</option>
              </select>
              <input
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                placeholder={{ name: '예약자명을 입력해 주세요', phone: '전화번호 (뒷자리만도 가능)', code: '예약번호 (일부만도 가능)' }[draft.qField]}
                className="w-72 rounded border px-2 py-1.5"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(blank)} className="rounded border px-4 py-2">초기화</button>
              <button type="submit" className="rounded bg-blue-700 px-5 py-2 font-semibold text-white">검색</button>
            </div>
          </form>
        )}
      </section>

      {/* 결과 */}
      <h2 className="font-bold">기간 설정 조건</h2>
      <p className="mb-3 text-sm text-gray-600">
        {BASIS_LABEL[query.basis]} {fmtDate(query.from)} ~ {fmtDate(query.to)}
        {query.sameDay && ' · 당일 예약만'}
        {query.status !== 'all' && ` · ${STATUS_LABELS[query.status]}`}
        {query.room !== 'all' && ` · ${findRoom(query.room)?.name}`}
        {query.pay !== 'all' && ` · ${PAY_LABELS[query.pay]}`}
        {query.q && ` · "${query.q}"`}
      </p>

      <div className="mb-3 flex gap-1 border-b">
        {(['all', 'daesil', 'stay'] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setPage(1);
            }}
            className={`px-4 py-2 text-sm ${tab === t ? 'border-b-2 border-gray-900 font-bold' : 'text-gray-500'}`}
          >
            {{ all: '전체', daesil: '대실', stay: '숙박' }[t]} {counts[t]}
          </button>
        ))}
      </div>

      <div className="mb-3 flex w-fit rounded-full border border-blue-600 p-0.5 text-xs">
        {(['all', 'before', 'done'] as const).map((c) => (
          <button
            key={c}
            onClick={() => {
              setCheckinFilter(c);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 ${checkinFilter === c ? 'bg-blue-600 text-white' : ''}`}
          >
            {{ all: '입실 상태 전체', before: '입실 전만 보기', done: '입실 완료만 보기' }[c]}
          </button>
        ))}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2 border-b pb-2">
        <p className="text-sm">
          총 <b>{filtered.length}</b>개 (확정 {byStatus('confirmed')} / 대기 {byStatus('pending')} / 취소 {byStatus('cancelled')} / 노쇼 {byStatus('no_show')})
          {' | '}매출액 <b>{won(live.reduce((s, r) => s + r.amount, 0))}</b>
          {' | '}결제 완료 {won(filtered.filter(isPaid).reduce((s, r) => s + r.amount, 0))}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={download} disabled={filtered.length === 0} className="flex items-center gap-1 rounded border px-3 py-1.5 text-sm disabled:opacity-40">
            <Download size={14} /> 엑셀 다운로드
          </button>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded border px-2 py-1.5 text-sm">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border px-2 py-1.5 text-sm"
          >
            {[20, 50, 100].map((n) => <option key={n} value={n}>{n}개씩 보기</option>)}
          </select>
        </div>
      </div>

      {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {rows === null && <p className="py-10 text-center text-gray-500">불러오는 중…</p>}
      {rows !== null && filtered.length === 0 && !error && <p className="py-10 text-center text-gray-500">해당 예약이 없습니다.</p>}

      {shown.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-[13px]">
            <thead className="border-b text-left text-xs text-gray-600">
              <tr>
                <th className="px-2 py-2">예약번호</th>
                <th className="px-2 py-2">예약자 정보</th>
                <th className="px-2 py-2">차량번호</th>
                <th className="px-2 py-2">객실 타입</th>
                <th className="px-2 py-2">입실/퇴실일시</th>
                <th className="px-2 py-2">예약일시</th>
                <th className="px-2 py-2">예약상태</th>
                <th className="px-2 py-2 text-right">금액·결제</th>
                <th className="px-2 py-2">입실 상태</th>
                <th className="px-2 py-2">입실 정보</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <ResultRow
                  key={`${r.id}-${r.room_no}-${r.guest_count ?? ''}`}
                  r={r}
                  busy={busy === r.id}
                  onDetail={() => setDetailId(r.id)}
                  onUpdate={update}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="mt-4 flex justify-center gap-1">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => setPage(n)}
              className={`h-8 w-8 rounded border text-sm ${n === curPage ? 'border-gray-900 font-bold' : ''}`}
            >
              {n}
            </button>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-gray-500">
        목록은 1분마다 자동으로 새로고침됩니다. 매출액은 취소·결제 중을 뺀 예약 금액 합계입니다.
        확정한 예약은 엑셀 판매 시트에 채널 &quot;홈페이지&quot;로 입력해 주세요.
      </p>

      {detail && (
        <DetailModal
          key={`${detail.id}-${detail.admin_memo}`}
          r={detail}
          today={today}
          busy={busy === detail.id}
          onClose={() => setDetailId(null)}
          onUpdate={update}
        />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-16 shrink-0 font-semibold">{label}</span>
      {children}
    </div>
  );
}

type UpdateFn = (r: Row, body: Record<string, unknown>, ask?: string) => Promise<boolean>;

// ─────────────────────────────────────────────────────────────
// 결과 한 줄
// ─────────────────────────────────────────────────────────────

function ResultRow({ r, busy, onDetail, onUpdate }: { r: Row; busy: boolean; onDetail: () => void; onUpdate: UpdateFn }) {
  const t = inOut(r);
  const [roomNo, setRoomNo] = useState(r.room_no);
  const [guests, setGuests] = useState(r.guest_count ? String(r.guest_count) : '');
  const infoChanged = roomNo !== r.room_no || guests !== (r.guest_count ? String(r.guest_count) : '');
  const canCheckIn = r.status === 'confirmed' || r.status === 'pending' || r.status === 'no_show';

  return (
    <tr className={`border-b align-top ${r.status === 'cancelled' ? 'text-gray-400' : ''}`}>
      <td className="px-2 py-3">
        <div className="font-mono">{r.code}</div>
        <button onClick={onDetail} className="mt-1 rounded border px-2 py-0.5 text-[11px] text-gray-700">상세보기</button>
      </td>
      <td className="px-2 py-3">
        <div className="font-medium">{r.guest_name}</div>
        <a href={`tel:${r.phone}`} className="text-blue-600 underline">{fmtPhone(r.phone)}</a>
        <div className="text-gray-500">{r.visit === 'car' ? '차량' : '도보방문'}</div>
      </td>
      <td className="px-2 py-3">{r.car_no || '-'}</td>
      <td className="px-2 py-3">
        <div className="font-medium">{r.room_name}</div>
        <div>
          <span className={r.mode === 'stay' ? 'text-blue-600' : 'text-red-500'}>{r.mode === 'stay' ? '숙박' : '대실'}</span> / {usageLabel(r)}
        </div>
        {r.request && <div className="mt-1 max-w-48 truncate text-[11px] text-gray-500" title={r.request}>요청: {r.request}</div>}
      </td>
      <td className="whitespace-nowrap px-2 py-3">
        <div>{t.in}</div>
        <div>{t.out}</div>
      </td>
      <td className="whitespace-nowrap px-2 py-3">
        <div>{fmtDate(r.created_kst.slice(0, 10))}</div>
        <div>{r.created_kst.slice(11)}</div>
        <div className="text-gray-500">{isSameDay(r) ? '당일' : '미리예약'}</div>
      </td>
      <td className="px-2 py-3">
        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${BADGE[r.status]}`}>{STATUS_LABELS[r.status]}</span>
        {r.status === 'pending' && r.pay_method === 'transfer' && (
          <div className="mt-1 text-[11px] font-semibold text-red-600">입금 기한 {r.pay_deadline}</div>
        )}
        {r.admin_memo && <div className="mt-1 max-w-32 truncate text-[11px] text-gray-500" title={r.admin_memo}>메모: {r.admin_memo}</div>}
      </td>
      <td className="px-2 py-3 text-right">
        <div className="font-semibold">{won(r.amount)}</div>
        <div className="text-gray-600">{PAY_LABELS[r.pay_method]}{r.payment_method ? ` (${r.payment_method})` : ''}</div>
        <div className={`text-[11px] ${payState(r) === '입금 대기' ? 'text-red-600' : 'text-gray-500'}`}>{payState(r)}</div>
      </td>
      <td className="px-2 py-3">
        <label className="flex items-center gap-1 whitespace-nowrap">
          <input
            type="checkbox"
            disabled={busy || !canCheckIn}
            checked={!!r.checked_in_at}
            onChange={(e) => void onUpdate(r, { checkedIn: e.target.checked })}
          />
          입실완료
        </label>
        {r.checked_in_kst && <div className="text-[11px] text-gray-500">{r.checked_in_kst}</div>}
      </td>
      <td className="px-2 py-3">
        <div className="flex flex-col gap-1">
          <input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} placeholder="입실 호수" className="w-24 border-b px-1 py-0.5" />
          <input
            value={guests}
            onChange={(e) => setGuests(e.target.value.replace(/\D/g, '').slice(0, 2))}
            placeholder="실제 입실 인원"
            className="w-24 border-b px-1 py-0.5"
          />
          {infoChanged && (
            <button
              disabled={busy}
              onClick={() => void onUpdate(r, { roomNo, guestCount: guests ? Number(guests) : null })}
              className="w-fit rounded border px-2 py-0.5 text-xs"
            >
              저장
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─────────────────────────────────────────────────────────────
// 상세보기 — 확정·취소(환불)·노쇼·메모
// ─────────────────────────────────────────────────────────────

function DetailModal({
  r, today, busy, onClose, onUpdate,
}: { r: Row; today: string; busy: boolean; onClose: () => void; onUpdate: UpdateFn }) {
  const [memo, setMemo] = useState(r.admin_memo);
  const t = inOut(r);
  const line = (k: string, v: React.ReactNode) => (
    <>
      <dt className="text-gray-500">{k}</dt>
      <dd>{v}</dd>
    </>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-[#fff] p-5 sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${BADGE[r.status]}`}>{STATUS_LABELS[r.status]}</span>
          <span className="font-mono text-sm">{r.code}</span>
          <button onClick={onClose} className="ml-auto rounded p-1 hover:bg-gray-100" aria-label="닫기"><X size={20} /></button>
        </div>

        <dl className="grid grid-cols-[88px_1fr] gap-y-1.5 text-sm">
          {line('객실', `${r.room_name} · ${r.mode === 'stay' ? '숙박' : '대실'} ${usageLabel(r)}`)}
          {line('입실', t.in)}
          {line('퇴실', t.out)}
          {line('예약자', r.guest_name)}
          {line('연락처', <a href={`tel:${r.phone}`} className="text-blue-600 underline">{fmtPhone(r.phone)}</a>)}
          {line('방문', r.visit === 'car' ? `차량 ${r.car_no}` : '도보')}
          {line('예약일시', `${r.created_kst} (${isSameDay(r) ? '당일' : '미리예약'})`)}
          {line('금액', won(r.amount))}
          {line('결제', `${PAY_LABELS[r.pay_method]}${r.payment_method ? ` (${r.payment_method})` : ''} · ${payState(r)}`)}
          {r.status === 'pending' && r.pay_method === 'transfer' && line('입금 기한', <span className="font-semibold text-red-600">{r.pay_deadline}</span>)}
          {line('입실 처리', r.checked_in_kst
            ? `완료 ${r.checked_in_kst}${r.room_no ? ` · ${r.room_no}호` : ''}${r.guest_count ? ` · ${r.guest_count}명` : ''}`
            : '입실 전')}
          {r.request && line('요청사항', r.request)}
        </dl>

        <div className="mt-4 flex items-center gap-1">
          <input
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="직원 메모 (손님에게 안 보임)"
            className="w-full rounded border px-2 py-1.5 text-sm"
          />
          {memo !== r.admin_memo && (
            <button onClick={() => void onUpdate(r, { adminMemo: memo })} className="shrink-0 rounded bg-gray-800 px-3 py-1.5 text-xs text-white">
              저장
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {r.status === 'pending' && (
            <button
              disabled={busy}
              onClick={() => void onUpdate(r, { status: 'confirmed' }, `${r.guest_name}님 예약을 확정하고 확정 문자를 보낼까요?${r.pay_method === 'transfer' ? ' (입금을 확인하셨나요?)' : ''}`)}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {r.pay_method === 'transfer' ? '입금 확인 · 확정 + 문자' : '확정 + 문자'}
            </button>
          )}
          {(r.status === 'pending' || r.status === 'confirmed') && (
            <button
              disabled={busy}
              onClick={() => void onUpdate(r, { status: 'cancelled' }, r.pay_method === 'card'
                ? `${r.guest_name}님 예약을 취소하고 ${won(r.amount)} 전액 환불 + 취소 문자를 보낼까요?`
                : `${r.guest_name}님 예약을 취소하고 취소 문자를 보낼까요?`)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-50"
            >
              {r.pay_method === 'card' && r.paid_at && !r.refunded_at ? '취소 + 환불 + 문자' : '취소 + 문자'}
            </button>
          )}
          {r.status === 'confirmed' && r.check_in <= today && (
            <button
              disabled={busy}
              onClick={() => void onUpdate(r, { status: 'no_show' }, '노쇼로 표시할까요? (문자는 보내지 않습니다)')}
              className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600 disabled:opacity-50"
            >
              노쇼
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
