'use client';

// ═══════════════════════════════════════════════════════════════
// 판매 캘린더 — 야놀자 파트너센터 "판매 캘린더"처럼 날짜 × 객실 타입 관리
//
// • 칸마다 판매 상태(판매/마감/매진), 시간, 예약 수/재고, 판매가.
//   기본값과 다르게 바꾼 값은 파란색으로 보인다.
// • 날짜·요일·주·기간으로 여러 날을 골라 "판매설정"으로 한꺼번에 바꾸거나
//   "일괄 마감 / 판매 재개"를 한다.
// • 재고 = 남은 판매 수. 예약이 들어오면 저절로 줄어든다.
// ═══════════════════════════════════════════════════════════════

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  RESERVE_ROOMS, WEEK, addDays, dayOfWeek, fmtDay, todayKST, won, type Mode,
} from '@/lib/reserveCore';

interface Cell {
  date: string;
  roomKey: string;
  closed: boolean;
  qty: number;
  used: number;
  stock: number;
  price: number;
  timeIn: string;
  timeOut: string;
  maxHours: number | null;
  changed: { qty: boolean; price: boolean; time: boolean };
}

/** 한 타입에 적용할 변경. undefined = 그대로, null = 기본값으로 */
interface RowEdit {
  closed?: boolean;
  stock?: number;
  price?: number | null;
  timeIn?: string | null;
  timeOut?: string | null;
  maxHours?: number | null;
  reset?: boolean;
}

const EDITABLE_DAYS = 120;
const TIMES = Array.from({ length: 49 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const cellKey = (date: string, roomKey: string) => `${date}|${roomKey}`;
const monthKey = (d: string) => d.slice(0, 7);
const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
const lastDayOf = (ym: string) => addDays(`${shiftMonth(ym, 1)}-01`, -1);
const shortTime = (t: string) => (t.endsWith(':00') ? String(Number(t.slice(0, 2))) : t);

export default function SalesCalendarPage() {
  const today = todayKST();
  const lastEditable = addDays(today, EDITABLE_DAYS);
  const [mode, setMode] = useState<Mode>('stay');
  const [month, setMonth] = useState(monthKey(today));
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [compact, setCompact] = useState(false);
  const [cells, setCells] = useState<Cell[] | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [panelOpen, setPanelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const latestReq = useRef(0);

  const first = `${month}-01`;
  const last = lastDayOf(month);
  const rooms = useMemo(
    () => RESERVE_ROOMS.filter((r) => (mode === 'daesil' ? !!r.daesil : true))
      .filter((r) => typeFilter === 'all' || r.key === typeFilter),
    [mode, typeFilter],
  );

  // 늦게 도착한 이전 조회(다른 달·숙박/대실)가 화면을 덮어쓰지 않게 요청마다 번호를 붙인다
  const load = useCallback(async (no?: number) => {
    const res = await fetch(`/api/admin/reserve/calendar?mode=${mode}&from=${first}&to=${last}`);
    const j = await res.json();
    if (no !== undefined && no !== latestReq.current) return;
    if (!res.ok) {
      setError(j.error ?? '불러오기 실패');
      setCells([]);
      return;
    }
    setError('');
    setCells(j.cells);
  }, [mode, first, last]);

  useEffect(() => {
    const t = setTimeout(() => {
      latestReq.current += 1;
      setCells(null); // 다른 탭·달의 값이 잠깐이라도 섞여 보이지 않게
      void load(latestReq.current);
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const byKey = useMemo(() => new Map((cells ?? []).map((c) => [cellKey(c.date, c.roomKey), c])), [cells]);

  // 달력: 일요일 시작, 그 달을 덮는 주들
  const weeks = useMemo(() => {
    const start = addDays(first, -dayOfWeek(first));
    const out: string[][] = [];
    for (let d = start; d <= last; d = addDays(d, 7)) out.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
    return out;
  }, [first, last]);

  const editable = (d: string) => d >= today && d <= lastEditable;
  const inMonth = (d: string) => monthKey(d) === month;
  const pickable = (d: string) => inMonth(d) && editable(d);

  const toggle = (dates: string[]) => {
    const ds = dates.filter(pickable);
    if (ds.length === 0) return;
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = ds.every((d) => next.has(d));
      ds.forEach((d) => (allOn ? next.delete(d) : next.add(d)));
      return next;
    });
  };
  const monthDates = weeks.flat().filter(inMonth);
  const selectedList = [...selected].sort();

  /** 여러 타입의 변경을 한 번에 저장 (서버에서 한 트랜잭션 — 실패하면 아무것도 안 바뀜) */
  const put = async (edits: { roomKeys: string[]; changes: RowEdit }[]) => {
    const res = await fetch('/api/admin/reserve/calendar', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, dates: selectedList, edits }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? '저장 실패');
  };

  const bulkClose = async (closed: boolean) => {
    const names = typeFilter === 'all' ? `모든 타입(${rooms.length}개)` : rooms[0]?.name;
    const msg = `${datesLabel(selectedList)}\n${mode === 'stay' ? '숙박' : '대실'} ${names}을(를) ${closed ? '마감' : '판매 재개'}합니다.`;
    if (!window.confirm(msg)) return;
    setBusy(true);
    try {
      await put([{ roomKeys: rooms.map((r) => r.key), changes: { closed } }]);
      setSelected(new Set());
      await load();
    } catch (e) {
      window.alert(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 pb-28">
      {/* 머리 */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-xl font-bold">판매 캘린더</h1>
        <div className="flex rounded-lg border bg-[#fff] p-0.5 text-sm">
          {(['stay', 'daesil'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setTypeFilter('all');
              }}
              className={`rounded-md px-4 py-1.5 ${mode === m ? 'bg-gray-900 text-white' : 'text-gray-600'}`}
            >
              {m === 'stay' ? '숙박' : '대실'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded border bg-[#fff] p-1.5" aria-label="이전 달">
            <ChevronLeft size={16} />
          </button>
          <span className="w-24 text-center text-lg font-bold">{month.replace('-', '.')}</span>
          <button onClick={() => setMonth(shiftMonth(month, 1))} className="rounded border bg-[#fff] p-1.5" aria-label="다음 달">
            <ChevronRight size={16} />
          </button>
          <button onClick={() => setMonth(monthKey(today))} className="ml-1 rounded border bg-[#fff] px-2 py-1 text-xs">이번 달</button>
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded border bg-[#fff] px-2 py-1.5 text-sm">
          <option value="all">객실타입: 전체</option>
          {RESERVE_ROOMS.filter((r) => (mode === 'daesil' ? !!r.daesil : true)).map((r) => (
            <option key={r.key} value={r.key}>{r.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} /> 간단히 보기
        </label>
        <RangePicker today={today} lastEditable={lastEditable} onPick={(ds) => setSelected((p) => new Set([...p, ...ds]))} />
      </div>

      <p className="mb-2 text-xs text-gray-500">
        재고 = 남은 판매 수 · <span className="text-blue-600">파란색</span> = 기본값에서 바꾼 값 ·
        미판매 = 재고 0으로 손님 화면에 안 보임 (재고를 넣으면 판매) ·
        야놀자·여기어때 재고는 각 채널에서 따로 마감해 주세요.
      </p>
      {error && <p className="mb-2 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      {/* 달력 */}
      <div className="overflow-x-auto rounded-lg border bg-[#fff]">
        <div className="min-w-[1000px]">
          <div className="grid grid-cols-[36px_repeat(7,1fr)] border-b bg-gray-50 text-sm">
            <label className="flex items-center justify-center border-r py-2" title="이 달 전체">
              <input
                type="checkbox"
                checked={monthDates.filter(pickable).length > 0 && monthDates.filter(pickable).every((d) => selected.has(d))}
                onChange={() => toggle(monthDates)}
              />
            </label>
            {WEEK.map((w, i) => (
              <label key={w} className={`flex items-center gap-1.5 border-r px-2 py-2 font-semibold ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-600' : ''}`}>
                <input
                  type="checkbox"
                  checked={(() => {
                    const ds = monthDates.filter((d) => dayOfWeek(d) === i && pickable(d));
                    return ds.length > 0 && ds.every((d) => selected.has(d));
                  })()}
                  onChange={() => toggle(monthDates.filter((d) => dayOfWeek(d) === i))}
                />
                {w}
              </label>
            ))}
          </div>

          {weeks.map((week) => (
            <div key={week[0]} className="grid grid-cols-[36px_repeat(7,1fr)] border-b last:border-b-0">
              <label className="flex items-start justify-center border-r pt-2" title="이 주 전체">
                <input
                  type="checkbox"
                  checked={week.filter(pickable).length > 0 && week.filter(pickable).every((d) => selected.has(d))}
                  onChange={() => toggle(week)}
                />
              </label>
              {week.map((d) => (
                <DayCell
                  key={d}
                  date={d}
                  mode={mode}
                  rooms={rooms}
                  byKey={byKey}
                  inMonth={inMonth(d)}
                  editable={editable(d)}
                  isToday={d === today}
                  selected={selected.has(d)}
                  compact={compact}
                  loading={cells === null}
                  onToggle={() => toggle([d])}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 하단 고정 바 */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center gap-2 border-t bg-[#fff] px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
          <button disabled={busy} onClick={() => void bulkClose(true)} className="rounded bg-red-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            일괄 마감
          </button>
          <button disabled={busy} onClick={() => void bulkClose(false)} className="rounded border border-green-600 px-4 py-2 text-sm font-semibold text-green-700 disabled:opacity-50">
            일괄 판매 재개
          </button>
          <span className="ml-auto rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-700">
            {mode === 'stay' ? '숙박' : '대실'} · {selected.size}개 일자 선택됨
          </span>
          <button onClick={() => setSelected(new Set())} className="rounded border px-4 py-2 text-sm">선택취소</button>
          <button disabled={busy} onClick={() => setPanelOpen(true)} className="rounded bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            판매설정
          </button>
        </div>
      )}

      {panelOpen && (
        <SettingsPanel
          mode={mode}
          rooms={rooms}
          dates={selectedList}
          byKey={byKey}
          onClose={() => setPanelOpen(false)}
          onSave={async (edits) => {
            await put(edits.map(([roomKey, changes]) => ({ roomKeys: [roomKey], changes })));
            setPanelOpen(false);
            setSelected(new Set());
            await load();
          }}
        />
      )}
    </div>
  );
}

const datesLabel = (ds: string[]) =>
  ds.length <= 4 ? ds.map(fmtDay).join(', ') : `${fmtDay(ds[0])} ~ ${fmtDay(ds[ds.length - 1])} 중 ${ds.length}일`;

// ─────────────────────────────────────────────────────────────
// 날짜 칸
// ─────────────────────────────────────────────────────────────

function DayCell({
  date, mode, rooms, byKey, inMonth, editable, isToday, selected, compact, loading, onToggle,
}: {
  date: string;
  mode: Mode;
  rooms: typeof RESERVE_ROOMS;
  byKey: Map<string, Cell>;
  inMonth: boolean;
  editable: boolean;
  isToday: boolean;
  selected: boolean;
  compact: boolean;
  loading: boolean;
  onToggle: () => void;
}) {
  if (!inMonth) return <div className="border-r bg-gray-50 last:border-r-0" />;
  const dim = !editable;
  return (
    <div className={`border-r p-1.5 last:border-r-0 ${selected ? 'bg-blue-50' : dim ? 'bg-gray-50' : ''}`}>
      <label className={`mb-1 flex items-center gap-1.5 text-sm font-semibold ${dim ? 'text-gray-400' : ''}`}>
        <input type="checkbox" disabled={!editable} checked={selected} onChange={onToggle} />
        {Number(date.slice(8))}
        {isToday && <span className="rounded bg-gray-900 px-1 text-[10px] text-white">오늘</span>}
      </label>
      {!dim && !loading && (
        <div className="space-y-1">
          {rooms.map((r) => {
            const c = byKey.get(cellKey(date, r.key));
            if (!c) return null;
            // 미판매 = 배정량 0 (손님 화면에 아예 안 보임) / 매진 = 배정량만큼 다 팔림
            const state = c.closed ? 'closed' : c.qty === 0 ? 'off' : c.stock === 0 ? 'soldout' : 'open';
            const badge = {
              open: ['판매', 'bg-green-600'], closed: ['마감', 'bg-gray-500'],
              soldout: ['매진', 'bg-red-500'], off: ['미판매', 'bg-gray-400'],
            }[state];
            const resLink = `/admin/hotel/web-reserve?date=${date}&room=${r.key}&mode=${mode}`;
            if (compact) {
              return (
                <div key={r.key} className="flex items-center gap-1 text-[11px]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${badge[1]}`} />
                  <span className="truncate">{r.name}</span>
                  <span className={`ml-auto shrink-0 ${c.changed.qty ? 'text-blue-600' : 'text-gray-500'}`}>{c.stock}</span>
                </div>
              );
            }
            return (
              <div
                key={r.key}
                onClick={onToggle}
                className={`cursor-pointer rounded border p-1 text-[11px] leading-4 ${state === 'open' ? 'bg-[#fff]' : 'bg-gray-50'} hover:border-blue-400`}
              >
                <div className="flex items-center gap-1">
                  <span className={`rounded px-1 text-[10px] font-semibold text-white ${badge[1]}`}>{badge[0]}</span>
                  <span className="truncate font-medium">{r.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className={c.changed.time ? 'text-blue-600' : 'text-gray-500'}>
                    {shortTime(c.timeIn)}-{shortTime(c.timeOut)}시{mode === 'daesil' && c.maxHours ? ` · ${c.maxHours}h` : ''}
                  </span>
                  <span className={c.changed.price ? 'font-semibold text-blue-600' : 'font-medium'}>{won(c.price)}</span>
                </div>
                <div className="text-gray-500">
                  <Link href={resLink} onClick={(e) => e.stopPropagation()} className="text-blue-600 underline">
                    예약 {c.used}
                  </Link>
                  {' / '}
                  <span className={c.changed.qty ? 'text-blue-600' : ''}>재고 {c.stock}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 기간 + 요일로 고르기
// ─────────────────────────────────────────────────────────────

function RangePicker({ today, lastEditable, onPick }: { today: string; lastEditable: string; onPick: (ds: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDays(today, 30));
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const pick = () => {
    const out: string[] = [];
    for (let d = from < today ? today : from; d <= to && d <= lastEditable; d = addDays(d, 1)) {
      if (days.includes(dayOfWeek(d))) out.push(d);
    }
    onPick(out);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="rounded border bg-[#fff] px-3 py-1.5 text-sm">기간으로 선택</button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-72 rounded-lg border bg-[#fff] p-3 text-sm shadow-lg">
          <div className="flex items-center gap-1">
            <input type="date" value={from} min={today} max={lastEditable} onChange={(e) => setFrom(e.target.value)} className="w-full rounded border px-1 py-1" />
            <span>~</span>
            <input type="date" value={to} min={today} max={lastEditable} onChange={(e) => setTo(e.target.value)} className="w-full rounded border px-1 py-1" />
          </div>
          <div className="mt-2 flex gap-1">
            {WEEK.map((w, i) => (
              <button
                key={w}
                onClick={() => setDays((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
                className={`h-8 w-8 rounded-full border text-xs ${days.includes(i) ? 'bg-gray-900 text-white' : ''}`}
              >
                {w}
              </button>
            ))}
          </div>
          <button onClick={pick} className="mt-3 w-full rounded bg-gray-900 py-1.5 text-white">선택에 추가</button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 판매설정 (선택한 날짜에 타입별로 적용)
// ─────────────────────────────────────────────────────────────

const ALL = '__all__';

function SettingsPanel({
  mode, rooms, dates, byKey, onClose, onSave,
}: {
  mode: Mode;
  rooms: typeof RESERVE_ROOMS;
  dates: string[];
  byKey: Map<string, Cell>;
  onClose: () => void;
  onSave: (edits: [string, RowEdit][]) => Promise<void>;
}) {
  const [edits, setEdits] = useState<Record<string, RowEdit>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const single = dates.length === 1 ? dates[0] : null;

  const setField = (key: string, patch: RowEdit) =>
    setEdits((prev) => {
      const keys = key === ALL ? [ALL, ...rooms.map((r) => r.key)] : [key];
      const next = { ...prev };
      for (const k of keys) {
        const row = { ...next[k], ...patch };
        if (!('reset' in patch)) delete row.reset; // 다른 칸을 고치면 '기본값' 체크는 풀린다
        for (const f of Object.keys(patch) as (keyof RowEdit)[]) if (patch[f] === undefined) delete row[f];
        next[k] = row;
      }
      return next;
    });

  const changed = rooms
    .map((r) => [r.key, edits[r.key] ?? {}] as [string, RowEdit])
    .filter(([, e]) => Object.keys(e).length > 0);

  const describe = (e: RowEdit) => {
    if (e.reset) return ['모두 기본값으로'];
    const out: string[] = [];
    if (e.closed !== undefined) out.push(e.closed ? '마감' : '판매');
    if (e.stock !== undefined) out.push(`재고 ${e.stock}`);
    if (e.price !== undefined) out.push(e.price === null ? '판매가 기본값' : `판매가 ${won(e.price)}`);
    if (e.timeIn !== undefined) out.push(`${mode === 'stay' ? '입실' : '입실 가능'} ${e.timeIn ?? '기본값'}`);
    if (e.timeOut !== undefined) out.push(`${mode === 'stay' ? '퇴실' : '퇴실 마감'} ${e.timeOut ?? '기본값'}`);
    if (e.maxHours !== undefined) out.push(`이용 ${e.maxHours === null ? '기본값' : `${e.maxHours}시간`}`);
    return out;
  };

  const save = async () => {
    if (changed.length === 0) return setError('바꿀 항목을 입력해 주세요');
    const lowPrice = changed.find(([, e]) => typeof e.price === 'number' && !(e.price >= 1000));
    if (lowPrice) return setError(`${rooms.find((r) => r.key === lowPrice[0])?.name}: 판매가는 1,000원 이상이어야 합니다`);
    const summary = changed
      .map(([k, e]) => `· ${rooms.find((r) => r.key === k)?.name}: ${describe(e).join(', ')}`)
      .join('\n');
    if (!window.confirm(`${datesLabel(dates)} (${mode === 'stay' ? '숙박' : '대실'})\n\n${summary}\n\n저장할까요?`)) return;
    setSaving(true);
    setError('');
    try {
      await onSave(changed);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  const timeSelect = (key: string, field: 'timeIn' | 'timeOut', current?: string) => {
    const v = edits[key]?.[field];
    return (
      <select
        value={v === undefined ? '' : v === null ? 'default' : v}
        onChange={(e) => {
          const x = e.target.value;
          setField(key, { [field]: x === '' ? undefined : x === 'default' ? null : x });
        }}
        className="w-full rounded border px-1 py-1"
      >
        <option value="">{current ? `그대로 (${current})` : '그대로'}</option>
        <option value="default">기본값</option>
        {TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
    );
  };

  const row = (key: string, label: string, sub?: string) => {
    const e = edits[key] ?? {};
    const cur = single && key !== ALL ? byKey.get(cellKey(single, key)) : undefined;
    return (
      <tr key={key} className={key === ALL ? 'bg-amber-50' : 'border-t'}>
        <td className="px-2 py-2">
          <div className="font-medium">{label}</div>
          {sub && <div className="text-[11px] text-gray-500">{sub}</div>}
        </td>
        <td className="px-1">
          <select
            value={e.closed === undefined ? '' : e.closed ? 'closed' : 'open'}
            onChange={(ev) => setField(key, { closed: ev.target.value === '' ? undefined : ev.target.value === 'closed' })}
            className="w-full rounded border px-1 py-1"
          >
            <option value="">{cur ? `그대로 (${cur.closed ? '마감' : '판매'})` : '그대로'}</option>
            <option value="open">판매</option>
            <option value="closed">마감</option>
          </select>
        </td>
        <td className="px-1">
          <input
            type="number"
            min={0}
            max={50}
            placeholder={cur ? String(cur.stock) : '그대로'}
            value={e.stock ?? ''}
            onChange={(ev) => setField(key, { stock: ev.target.value === '' ? undefined : Math.max(0, Math.min(50, Number(ev.target.value))) })}
            className="w-full rounded border px-1 py-1"
          />
        </td>
        <td className="px-1">
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={1000}
              step={1000}
              placeholder={e.price === null ? '기본값' : cur ? String(cur.price) : '그대로'}
              value={e.price ?? ''}
              onChange={(ev) => setField(key, { price: ev.target.value === '' ? undefined : Number(ev.target.value) })}
              className="w-full rounded border px-1 py-1"
            />
            <button
              type="button"
              title="기본 요금으로 되돌리기"
              onClick={() => setField(key, { price: e.price === null ? undefined : null })}
              className={`shrink-0 rounded border px-1 py-1 text-[11px] ${e.price === null ? 'bg-gray-900 text-white' : ''}`}
            >
              기본
            </button>
          </div>
        </td>
        <td className="px-1">{timeSelect(key, 'timeIn', cur?.timeIn)}</td>
        <td className="px-1">{timeSelect(key, 'timeOut', cur?.timeOut)}</td>
        {mode === 'daesil' && (
          <td className="px-1">
            <select
              value={e.maxHours === undefined ? '' : e.maxHours === null ? 'default' : String(e.maxHours)}
              onChange={(ev) => {
                const x = ev.target.value;
                setField(key, { maxHours: x === '' ? undefined : x === 'default' ? null : Number(x) });
              }}
              className="w-full rounded border px-1 py-1"
            >
              <option value="">{cur?.maxHours ? `그대로 (${cur.maxHours})` : '그대로'}</option>
              <option value="default">기본값</option>
              {HOURS.map((h) => <option key={h} value={h}>{h}시간</option>)}
            </select>
          </td>
        )}
        <td className="px-1 text-center">
          <input
            type="checkbox"
            title="이 타입을 모두 기본값으로"
            checked={!!e.reset}
            onChange={(ev) => setField(key, ev.target.checked
              ? { reset: true, closed: undefined, stock: undefined, price: undefined, timeIn: undefined, timeOut: undefined, maxHours: undefined }
              : { reset: undefined })}
          />
        </td>
      </tr>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-t-xl bg-[#fff] sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center gap-3 border-b bg-[#fff] px-4 py-3">
          <h2 className="text-lg font-bold">판매 설정 · {mode === 'stay' ? '숙박' : '대실'}</h2>
          <span className="rounded-full bg-blue-50 px-3 py-0.5 text-sm text-blue-700">{datesLabel(dates)}</span>
          <button onClick={onClose} className="ml-auto rounded p-1 hover:bg-gray-100" aria-label="닫기"><X size={20} /></button>
        </div>

        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr>
                <th className="px-2 pb-2">객실 타입</th>
                <th className="w-28 px-1 pb-2">판매 상태</th>
                <th className="w-20 px-1 pb-2">재고</th>
                <th className="w-40 px-1 pb-2">판매가 (원{mode === 'stay' ? '/1박' : ''})</th>
                <th className="w-32 px-1 pb-2">{mode === 'stay' ? '입실 시간' : '입실 가능 시작'}</th>
                <th className="w-32 px-1 pb-2">{mode === 'stay' ? '퇴실 시간' : '퇴실 마감'}</th>
                {mode === 'daesil' && <th className="w-28 px-1 pb-2">최대 이용</th>}
                <th className="w-14 px-1 pb-2 text-center">기본값</th>
              </tr>
            </thead>
            <tbody>
              {rooms.length > 1 && row(ALL, '모든 타입에 같은 값', '입력하면 아래 모든 타입에 복사')}
              {rooms.map((r) => row(r.key, r.name, r.sub))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-gray-500">
            비워 둔 항목은 그대로 둡니다. 재고는 남은 판매 수(예약 수 제외)입니다.
            {single ? ' 회색 글씨는 지금 값입니다.' : ' 여러 날을 고르면 같은 값이 모든 날에 적용됩니다.'}
            {' '}이미 받은 예약의 금액·시간은 바뀌지 않습니다.
          </p>
          {error && <p className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-[#fff] px-4 py-3">
          <button onClick={onClose} className="rounded border px-5 py-2 text-sm">취소</button>
          <button disabled={saving} onClick={() => void save()} className="rounded bg-gray-900 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </div>
  );
}
