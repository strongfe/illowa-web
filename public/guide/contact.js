// 일로와호텔 · 예약 · 문의 — 해 질 녘 호텔 정문 (papercraft 스킬, 섹션 4 시안)
// harness.js 와 lib/ 는 스킬에서 복사한 그대로. 버튼은 실제 링크라 화면 글자(HTML)이고, 주소는 data/hotel-data.js 의 links.
// 결정(사용자, 2026-12-04): 큰 버튼은 홈페이지 직접 예약, 아래 작은 링크로 언어별 OTA 하나. 전화·지도는 그대로.
// 호텔·건물·나무·차·사람 그림(아래 '옮겨 온 조각')은 scene.js(섹션 1)에서 그대로 옮겨 왔다. 고칠 때는 두 곳을 함께.
//
// PAPER SPEC
// BRIEF    예약 직전의 한 장면: 해 질 녘, 불 켜진 일로와호텔 정문, 택시에서 내리는 손님, 가로등. 차분하고 따뜻하게.
// SUBJECT  네온 띠와 'ILLOWA HOTEL' 캔버스가 켜진 탑. 먼저 보이는 것: 밝은 정문과 그 앞의 손님.
// PALETTE  섹션 1 과 같은 표(크림·테라코타·네이비·머스터드·세이지), 빛은 dusk 무드(라벤더 하늘빛, 따뜻한 창)
// LIGHT    harness MOODS.dusk, haze 를 이 거리의 먼 색(#a99088)으로
// LENS     pitch 40, dist 44(세로 50), 선명한 띠 0.5
// FORMAT   16:9 페이지(호텔은 왼쪽, 카드는 오른쪽 아래), 9:16(호텔 가운데, 카드 아래)
// GROUND   보도블록, 연석, 2차로, 횡단보도, 정문 앞 네이비 매트
// MOTION   0.4 거리 → 1.4 호텔 → 2.2 손님·택시·가로등
// LIFE     은행잎 낙엽 조금, 비둘기 떼
// BANNED   하늘·지평선, 광택, 근거 없는 문구('가장 편안한' 같은 최상급)
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';
import { getHotelData, SUPPORTED_LANGS } from './data/hotel-data.js';

const Q = new URLSearchParams(location.search);
const DATA = getHotelData(Q.get('lang') || 'ko');
if (Q.has('capture')) document.body.classList.add('capture');
const ASPECT = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return w / h; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return w / h; }
  return innerWidth / innerHeight; })();
const TALL = ASPECT < 1.0;

// ---- 1. palette ----------------------------------------------------------------------------------------------------
const C = {
  ground: '#d6d4ce', paveWarm: '#ded8cb', paveCool: '#cfd0cc', road: '#8f909c', lane: '#e3c9ae', plaza: '#ece4d2', ballast: '#b7a58c',
  accent: '#c86d51', brick: '#b5573f', cream: '#f6f1e7', wall: '#efe3cc', mustard: '#d9a441', sage: '#8fa487', navy: '#1f2a44',
  line1: '#2b5b84', granite: '#bdb7ae', ink: '#2e2019', lit: '#fbe6b4', pane: '#55627c', glass: '#3f5568',
  ginkgo: '#e0b23e', zelkova: '#7c9a5e', trunk: '#7a5236', skin: '#f1d9b8',
  neonBlue: '#6aa0e8', neonPink: '#d86bb0', neonGreen: '#7fd0a0',
};
const D = P2.draw2;
const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR','Microsoft YaHei',sans-serif";
// 글자: 인쇄 좌표는 y 가 위쪽이라 글자만 뒤집어 그린다 (size = 글자 높이, 장면 단위)
function drawText(g, str, x, y, size, color, { weight = 800, italic = false } = {}) {
  g.save(); g.translate(x, y); g.scale(size / 100, -size / 100);
  g.font = `${italic ? 'italic ' : ''}${weight} 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(str, 0, 0); g.restore();
}
const _m = document.createElement('canvas').getContext('2d');
const textW = (str, size, weight = 800) => { _m.font = `${weight} 100px ${FONT}`; return _m.measureText(str).width / 100 * size; };

// ---- 2. layout: 한 줄 거리. a = 길 방향, b = 카메라 쪽. 이 장면은 곧은 길(약도가 아니라 정문 한 컷) ------------------
const W = (a, b) => [a, b];
const yawAt = () => 0;
const seq = (a0, a1, st) => { const o = []; for (let v = a0; v <= a1 + 1e-6; v += st) o.push(v); return o; };
const HX = TALL ? 0 : -4.5;                                          // 호텔 x: 가로 화면은 왼쪽(오른쪽 아래에 카드)
const B = { back: -12.5, row: -4.2, walk: 0.8, road: 4.6, far: 9.4, front: 13.5 };
const VIEW_T = [HX + (TALL ? 0 : 4.5), TALL ? 2.5 : 4.2, TALL ? 3.0 : -1.2];   // 세로: 아래쪽 버튼 카드 자리만큼 장면을 위로
const H = createHarness({ ground: C.ground, bounds: { x0: -50, x1: 50, z0: -40, z1: 30 }, autoOpen: false, roam: false,
  view: { pitch: 40, dist: TALL ? 33 * Math.max(1, 0.5625 / ASPECT) ** 0.5 : 44, target: VIEW_T, closer: 1.0 }, focus: [HX, 3.5, -2], subject: [HX, -2],
  mood: 'dusk', moods: { ...MOODS, dusk: { ...MOODS.dusk, post: { ...MOODS.dusk.post, haze: '#a99088' } } },
  light: { leak: '#6a4a6a' }, lens: { focusBand: 0.5, ramp: 0.4, greenDesat: 0.2 } });
const vis = (x, z, h = 3) => H.inFrame(x, z, 0.25, h);

// ---- 3. the printed ground: 보도, 연석, 차도, 횡단보도, 정문 매트 -----------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes, line }) => {
  washes([C.ground, C.paveWarm, C.paveCool]);
  const rect = (x0, z0, x1, z1, col) => { g.fillStyle = col; g.fillRect(X(x0), Z(z0), (x1 - x0) * ppu, (z1 - z0) * ppu); };
  rect(-50, -1.6, 50, 3.0, C.lane);                                    // 호텔 앞 보도
  for (let k = 0; k < 4200; k++) { const x = -50 + rnd() * 100, z = -1.6 + rnd() * 4.6; g.fillStyle = P2.rgba(rnd() < 0.5 ? '#c9a888' : '#f1dcc4', 0.5); g.fillRect(X(x), Z(z), 0.36 * ppu, 0.14 * ppu); }
  rect(-50, 2.9, 50, 3.2, '#cfc6b6');                                  // 연석
  rect(-50, 3.2, 50, 8.2, C.road);                                     // 차도
  g.setLineDash([1.3 * ppu, 1.1 * ppu]); line([[-50, 5.7], [50, 5.7]], 0.13, P2.rgba(C.cream, 0.8)); g.setLineDash([]);
  for (const z of seq(3.5, 7.9, 0.55)) line([[HX + 8.5, z], [HX + 11.2, z]], 0.3, P2.rgba(C.cream, 0.9));   // 횡단보도
  rect(-50, 8.2, 50, 8.5, '#cfc6b6'); rect(-50, 8.5, 50, 11.5, C.lane);   // 건너편 보도
  g.fillStyle = C.navy; g.beginPath(); g.roundRect(X(HX - 1.6), Z(-1.5), 3.2 * ppu, 1.6 * ppu, 0.2 * ppu); g.fill();   // 정문 매트
  g.fillStyle = P2.rgba('#c9a24e', 0.9); g.font = `900 ${0.5 * ppu}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WELCOME', X(HX), Z(-0.7));
  drifts((x, y) => { g.fillStyle = P2.rgba(rnd() < 0.5 ? '#bdb3a0' : '#f3ecdc', 0.5); g.fillRect(x, y, 2 + rnd() * 3, 1.5); });
  function drifts(fn) { for (let k = 0; k < 900; k++) fn(rnd() * g.canvas.width, rnd() * g.canvas.height); }
});

// ---- 옮겨 온 조각: scene.js 의 4.1~4.3 (깃발, 건물, 호텔) ------------------------------------------------------
// ---- 4. the pieces ---------------------------------------------------------------------------------------------------
let r = P2.rng(11);
const pick = (arr) => arr[Math.floor(r() * arr.length)];
const G = { city: [], station: [], exit: [], pins: [], cross: [], hotel: [], arrive: [] };   // 솟아오르는 순서 묶음
const keep = [], mark = (x, z, rad) => keep.push([x, z, rad]), free = (x, z, m = 0) => keep.every(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) > kr + m);

// 4.1 깃발 라벨: 장대 + 뒤판 + 색종이 + 글자
const flag = (label, { sub = '', color = C.accent, text = C.cream, pole = 3.0, size = 0.9 } = {}) => {
  const tw = Math.max(textW(label, size), sub ? textW(sub, size * 0.56, 700) : 0), bw = tw + 1.0, bh = sub ? size * 2.2 : size * 1.6;
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.trunk); D.rect(g, -0.1, 0, 0.2, pole + 0.4);
    g.fillStyle = ink(P2.shade(color, -0.28)); D.rect(g, -bw / 2 + 0.14, pole - 0.14, bw, bh, 0.28);
    g.fillStyle = ink(color); D.rect(g, -bw / 2, pole, bw, bh, 0.28);
    drawText(g, label, 0, sub ? pole + bh - size * 0.86 : pole + bh / 2, size, ink(text, 'print'));
    if (sub) drawText(g, sub, 0, pole + size * 0.56, size * 0.56, ink(text, 'print'), { weight: 700 });
  }, { w: bw + 0.7, h: pole + bh + 0.3, name: 'flag', finish: false });
};
const putFlag = (a, b, piece, group, o = {}) => { const [x, z] = W(a, b); const h = H.popup(...piece, { x, z, yaw: 0, sway: 0.2, res: 2, effects: 1, ...o }); group.push(h); mark(x, z, 1.0); return h; };

// 4.2 건물: 접어 올린 상자(prismFold). 앞면 = 창 줄 + 상점 유리 + 줄무늬 차양 + 간판
const WALLS = [C.wall, '#e7cfae', '#d9b9a0', '#cfd6cf', '#e9dcc0', '#c6ccd4', '#dcc7b5', '#d3d9c6', '#c9d3d6'];
const AWN = [C.accent, C.mustard, C.navy, C.sage, C.brick, C.line1];
const ROOFS = [C.sage, C.sage, '#c2957a', '#b9b4ac', '#9fb39a'];
const paintFront = (s) => (P) => {
  const { box } = P, x0 = box.x0, w = box.w, h = box.h, gf = Math.min(2.3, h * 0.55);
  P.gradient(P2.shade(s.wall, 0.07), P2.shade(s.wall, -0.1), 0.5); P.felt(0.5);
  const floors = Math.max(0, Math.floor((h - gf - 0.75) / 1.3)), cols = Math.max(1, Math.round(w / 1.2)), cw = (w - 0.5) / cols, wins = [];
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) wins.push([x0 + 0.25 + c * cw + cw * 0.14, gf + 0.72 + f * 1.3, cw * 0.72, 0.8]);
  const litWin = (i) => (i * 7 + s.seed) % 5 === 0;
  if (wins.length) {
    P.layer((q) => { for (const [x, y, ww, hh] of wins) D.rect(q, x - 0.08, y - 0.08, ww + 0.16, hh + 0.16, 0.05); }, s.trim, { depth: 0.6 });
    P.draw((q) => { wins.forEach(([x, y, ww, hh], i) => { q.fillStyle = litWin(i) ? C.lit : C.pane; D.rect(q, x, y, ww, hh, 0.03); }); });
    P.glow((q) => { q.globalAlpha = 0.85; wins.forEach(([x, y, ww, hh], i) => { if (litWin(i)) D.rect(q, x, y, ww, hh); }); });
  }
  const gh = gf - 0.95;                                              // 상점 유리 높이
  P.layer((q) => D.rect(q, x0 + 0.28, 0.1, w - 0.56, gh, 0.06), C.glass, { depth: 0.6 });
  P.draw((q) => { q.fillStyle = s.seed % 3 ? '#cfe0e0' : C.lit; q.globalAlpha = 0.92; D.rect(q, x0 + 0.4, 0.2, w - 0.8, gh - 0.2, 0.04); q.globalAlpha = 1;
    q.fillStyle = C.glass; for (let x = x0 + 0.4 + 0.75; x < x0 + w - 0.5; x += 0.75) D.rect(q, x, 0.1, 0.07, gh);
    q.fillStyle = s.door; D.rect(q, x0 + w * s.doorAt - 0.3, 0.1, 0.6, gh - 0.08, 0.05); q.fillStyle = C.cream; D.ell(q, x0 + w * s.doorAt + 0.18, 0.6, 0.04, 0.04); });
  if (s.seed % 3 === 0) P.glow((q) => { q.globalAlpha = 0.6; D.rect(q, x0 + 0.4, 0.2, w - 0.8, gh - 0.2); });
  P.layer((q) => D.poly(q, [[x0 + 0.08, gf - 0.82], [x0 + w - 0.08, gf - 0.82], [x0 + w - 0.24, gf - 0.3], [x0 + 0.24, gf - 0.3]]), s.awning);
  P.draw((q) => { q.fillStyle = P2.rgba(C.cream, 0.88); for (let x = x0 + 0.34; x < x0 + w - 0.5; x += 0.56) D.rect(q, x, gf - 0.8, 0.26, 0.48); });
  P.layer((q) => D.rect(q, x0 + 0.26, gf - 0.22, w - 0.52, 0.72, 0.09), s.sign, { depth: 0.7 });
  if (s.text) P.draw((q) => drawText(q, s.text, x0 + w / 2, gf + 0.15, Math.min(0.46, (w - 0.9) / Math.max(1, textW(s.text, 1))), s.signText));
  P.innerShade(C.ink, { alpha: 0.26, blurPx: 8 });
};
const paintSide = (s) => (P) => {
  const { box } = P; P.gradient(P2.shade(s.wall, -0.02), P2.shade(s.wall, -0.16), 0.5); P.felt(0.5);
  const n = Math.max(0, Math.floor((box.h - 1.2) / 1.3));
  P.layer((q) => { for (let f = 0; f < n; f++) D.rect(q, box.x0 + box.w / 2 - 0.42, 1.0 + f * 1.3, 0.84, 0.78, 0.04); }, s.trim, { depth: 0.5 });
  P.draw((q) => { q.fillStyle = C.pane; for (let f = 0; f < n; f++) D.rect(q, box.x0 + box.w / 2 - 0.34, 1.08 + f * 1.3, 0.68, 0.62, 0.03); });
  P.innerShade(C.ink, { alpha: 0.3, blurPx: 8 });
};
const paintRoof = (s) => (P) => {                                      // 옥상: 방수 페인트, 난간 턱, 물탱크, 실외기
  const { box } = P; P.fill(P2.shade(s.roof, -0.22)); P.felt(0.5);
  P.layer((q) => D.rect(q, box.x0 + 0.16, box.y0 + 0.16, box.w - 0.32, box.h - 0.32, 0.05), s.roof, { depth: 0.5 });
  P.layer((q) => D.ell(q, box.x0 + box.w * s.tankAt, box.y0 + box.h * 0.56, 0.44, 0.44), s.tank, { depth: 1 });
  P.layer((q) => { D.rect(q, box.x0 + box.w * (s.tankAt > 0.5 ? 0.18 : 0.6), box.y0 + box.h * 0.28, 0.62, 0.42, 0.04); D.rect(q, box.x0 + box.w * (s.tankAt > 0.5 ? 0.2 : 0.62), box.y0 + box.h * 0.68, 0.5, 0.36, 0.04); }, '#d6cfc0', { depth: 0.8 });
  P.innerShade(C.ink, { alpha: 0.18, blurPx: 8 });
};
let seedN = 500;
function building(a, b, { w, d = 3.6, h, style, group = G.city, res = 1, paints = null, glow = true, yaw = null }) {
  const [x, z] = W(a, b);
  const node = prismFold([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], { h, roof: 'flat', center: true, paper: H.paper, seed: seedN++,
    paints: paints || { wall: [paintFront(style), paintSide(style), paintSide(style), paintSide(style)], roof: paintRoof(style) }, print: res > 1 ? { ...H.cardOpts(x, z, 1, null, res), pxPerUnit: 40 * res, effects: 1 } : H.cardOpts(x, z, 1, null, res) });
  const hd = H.popup(null, null, { node, height: h, x, z, yaw: yaw ?? yawAt(a) + (r() - 0.5) * 0.07 });
  if (glow) H.glowing(hd.group);
  group.push(hd); mark(x, z, Math.max(w, d) * 0.6); return hd;
}
const randomStyle = (text = '') => { const wall = pick(WALLS), awning = pick(AWN); let sign = pick(AWN); if (sign === awning) sign = C.ink;
  return { wall, trim: P2.shade(wall, 0.22), awning, sign, signText: C.cream, text, door: P2.shade(awning, -0.25), doorAt: 0.25 + r() * 0.5, roof: pick(ROOFS), tank: pick([C.mustard, '#6f9ab8', C.cream]), tankAt: 0.25 + r() * 0.5, seed: Math.floor(r() * 90) }; };
// 한 줄의 건물: 폭·높이·색이 모두 다르게, 화면에 보이는 칸만
function row(b, a0, a1, { hMin = 3.2, hMax = 6.4, d = 3.6, signs = false } = {}) {
  let a = a0;
  while (a < a1 - 2.4) {
    const w = Math.min(2.7 + r() * 2.3, a1 - a), ac = a + w / 2, [x, z] = W(ac, b), h = hMin + r() * (hMax - hMin), st = randomStyle(signs && r() < 0.7 ? pick(DATA.shopSigns) : '');
    if (vis(x, z, h)) building(ac, b, { w, d, h, style: st });
    a += w + 0.22 + (r() < 0.18 ? 1.1 : 0);
  }
}

// 4.3 호텔: 회색 화강석 탑, 가운데 어두운 세로 띠, 네온 색띠, 검은 캐노피와 간판 글자
const paintHotelFront = (P) => {
  const { box } = P, x0 = box.x0, w = box.w, h = box.h, cx = x0 + w / 2, base = 2.3, n = Math.floor((h - base - 0.7) / 1.25);
  P.gradient('#c6c0b6', '#aaa49b', 0.5); P.felt(0.5);
  P.draw((q) => { q.strokeStyle = P2.rgba('#6f6860', 0.3); q.lineWidth = 0.035;
    for (let y = base + 0.4; y < h; y += 0.62) { q.beginPath(); q.moveTo(x0, y); q.lineTo(x0 + w, y); q.stroke(); }
    for (let x = x0 + 0.42; x < x0 + w; x += 0.82) { q.beginPath(); q.moveTo(x, base); q.lineTo(x, h); q.stroke(); } });
  P.layer((q) => D.rect(q, cx - 0.62, base + 0.3, 1.24, h - base - 0.75, 0.04), '#3d3b48', { depth: 0.8 });
  P.layer((q) => { for (let f = 0; f < n; f++) D.rect(q, cx - 0.4, base + 0.72 + f * 1.25, 0.8, 0.46, 0.04); }, '#d8d2c6', { depth: 0.4 });
  const wins = []; for (let f = 0; f < n; f++) for (const sx of [-1, 1]) for (const k of [0, 1]) wins.push([sx > 0 ? cx + 0.87 + k * 1.05 : cx - 0.87 - k * 1.05 - 0.8, base + 0.6 + f * 1.25, 0.8, 0.72]);
  const lit = (i) => [0, 3, 5, 6, 9, 12, 14, 17, 19, 22, 24, 27, 30].includes(i);
  P.layer((q) => { for (const [x, y, ww, hh] of wins) D.rect(q, x - 0.09, y - 0.09, ww + 0.18, hh + 0.18, 0.04); }, '#f3ecdc', { depth: 0.6 });
  P.draw((q) => { wins.forEach(([x, y, ww, hh], i) => { q.fillStyle = lit(i) ? C.lit : C.pane; D.rect(q, x, y, ww, hh, 0.03); }); });
  P.glow((q) => { q.globalAlpha = 0.9; wins.forEach(([x, y, ww, hh], i) => { if (lit(i)) D.rect(q, x, y, ww, hh); }); });
  // 네온 테두리: 무광 색종이 띠 (왼쪽 파랑, 오른쪽 초록, 가운데 띠와 아래 줄 자홍)
  P.layer((q) => D.rect(q, x0 + 0.07, base + 0.22, 0.14, h - base - 0.4), C.neonBlue, { depth: 0.4 });
  P.layer((q) => D.rect(q, x0 + w - 0.21, base + 0.22, 0.14, h - base - 0.4), C.neonGreen, { depth: 0.4 });
  P.layer((q) => { D.rect(q, cx - 0.8, base + 0.22, 0.13, h - base - 0.62); D.rect(q, cx + 0.67, base + 0.22, 0.13, h - base - 0.62); D.rect(q, x0 + 0.07, base + 0.12, w - 0.14, 0.13); }, C.neonPink, { depth: 0.4 });
  // 캐노피: 어두운 띠, 간판 글자, 점조명, 밝은 출입문
  P.layer((q) => D.rect(q, x0, 0, w, base, 0), '#2b2934', { depth: 0.7 });
  P.draw((q) => { drawText(q, DATA.signEnglish, cx, 1.86, Math.min(0.62, (w - 0.7) / textW(DATA.signEnglish, 1, 900)), C.cream, { weight: 900, italic: true });
    q.fillStyle = C.lit; for (let i = 0; i < 10; i++) D.ell(q, x0 + 0.45 + i * (w - 0.9) / 9, 1.42, 0.06, 0.06);
    D.rect(q, cx - 0.95, 0.08, 1.9, 1.2, 0.05); q.fillStyle = '#2b2934'; D.rect(q, cx - 0.04, 0.08, 0.08, 1.2); });
  P.glow((q) => { q.globalAlpha = 0.95; D.rect(q, cx - 0.95, 0.08, 1.9, 1.2); for (let i = 0; i < 10; i++) D.ell(q, x0 + 0.45 + i * (w - 0.9) / 9, 1.42, 0.07, 0.07); });
  P.innerShade(C.ink, { alpha: 0.22, blurPx: 10 });
};
const paintHotelSide = (P) => {
  const { box } = P, n = Math.floor((box.h - 3) / 1.25); P.gradient('#b9b3a9', '#9d978e', 0.5); P.felt(0.5);
  P.layer((q) => { for (let f = 0; f < n; f++) for (const dx of [-1.1, 0.4]) D.rect(q, box.x0 + box.w / 2 + dx - 0.05, 2.85 + f * 1.25, 0.8, 0.8, 0.04); }, '#f3ecdc', { depth: 0.5 });
  P.draw((q) => { q.fillStyle = C.pane; for (let f = 0; f < n; f++) for (const dx of [-1.1, 0.4]) D.rect(q, box.x0 + box.w / 2 + dx + 0.03, 2.93 + f * 1.25, 0.64, 0.64, 0.03); });
  P.layer((q) => D.rect(q, box.x0, 0, box.w, 2.3, 0), '#2b2934', { depth: 0.6 });
  P.innerShade(C.ink, { alpha: 0.28, blurPx: 10 });
};
const paintHotelRoof = (P) => { const { box } = P; P.fill('#8f8a82'); P.felt(0.5);
  P.layer((q) => D.rect(q, box.x0 + 0.2, box.y0 + 0.2, box.w - 0.4, box.h - 0.4, 0.05), '#a9a39b', { depth: 0.6 });
  P.layer((q) => { D.rect(q, box.x0 + 0.7, box.y0 + 0.8, 1.6, 1.3, 0.06); D.rect(q, box.x0 + box.w - 2.2, box.y0 + box.h - 1.9, 1.3, 1.0, 0.06); }, '#d6cfc0', { depth: 1 });
  P.layer((q) => D.ell(q, box.x0 + box.w - 1.5, box.y0 + 1.3, 0.55, 0.55), '#6f9ab8', { depth: 1 }); };

// ---- 옮겨 온 조각: scene.js 의 4.5 (가로수, 화분, 가로등, 차, 사람) ------------------------------------------------
// 4.5 가로수(은행·느티), 화분, 가로등, 신호등, 차, 버스, 사람, 포장마차, 경로 핀, 먼 아파트
const leavesIn = (lobes, n, rr) => Array.from({ length: n }, () => { const [cx, cy, rx, ry] = lobes[Math.floor(rr() * lobes.length)], t = rr() * 6.283, k = Math.sqrt(rr()) * 0.78; return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k, rr() * 6.283]; });
function treeKind(seed, ginkgo) {
  const rr = P2.rng(seed), h = 4.4 + rr() * 1.3, w = h * (ginkgo ? 0.6 : 0.68), base = ginkgo ? C.ginkgo : C.zelkova;
  const lobes = ginkgo ? [[0, h * 0.6, w * 0.4, h * 0.34], [-w * 0.24, h * 0.5, w * 0.27, h * 0.2], [w * 0.24, h * 0.52, w * 0.27, h * 0.2], [0, h * 0.84, w * 0.24, h * 0.15]]
    : [[0, h * 0.62, w * 0.46, h * 0.33], [-w * 0.25, h * 0.52, w * 0.28, h * 0.22], [w * 0.25, h * 0.54, w * 0.28, h * 0.21], [0, h * 0.84, w * 0.28, h * 0.15]];
  const A = leavesIn(lobes, 20, rr), Bv = leavesIn(lobes, 7, rr), L = w * 0.15;
  const pts = P2.roughen(P2.fromDrawing((g) => { D.rect(g, -0.17, 0, 0.34, h * 0.5); for (const [cx, cy, rx, ry] of lobes) D.ell(g, cx, cy, rx, ry); }, { w: w * 1.3 + 0.5, h: h + 0.5, name: 'tree' }), rr);
  const paint = (P) => {
    P.fill(C.trunk);
    P.layer((q) => { for (const [cx, cy, rx, ry] of lobes) D.ell(q, cx, cy, rx * 1.04, ry * 1.04); }, P2.shade(base, -0.12));
    P.layer((q) => { for (const [x, y, t] of A) P2.fillLeaf(q, x, y, L, t); }, P2.shade(base, 0.2), { depth: 0.6 });
    P.layer((q) => { for (const [x, y, t] of Bv) P2.fillLeaf(q, x, y, L * 0.9, t); }, ginkgo ? C.accent : C.cream, { depth: 0.6 });
    P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 });
  };
  return { pts, m: H.printed(pts, paint, { cross: true }) };
}
const TREES = [treeKind(21, true), treeKind(22, true), treeKind(23, true), treeKind(24, false), treeKind(25, false), treeKind(26, false)];
const putTree = (a, b, { scale = 1, group = G.city, kind = null } = {}) => { const [x, z] = W(a, b); if (!vis(x, z, 5) || !free(x, z, 0.3)) return;
  const t = kind ?? pick(TREES); group.push(H.popup(t.pts, null, { materials: t.m, cross: true, x, z, sway: 0.6, scale: scale * (0.86 + r() * 0.28) })); mark(x, z, 1.1); };
const stampSet = (makers) => makers.map((mk) => { const [pts, paint] = mk(); return { pts, m: H.printed(pts, paint) }; });
const putStamp = (set, a, b, { group = G.city, scale = 1, yaw = null, sway = 0, i = null, need = 0.2 } = {}) => { const [x, z] = W(a, b); if (!vis(x, z, 2) || !free(x, z, need)) return null;
  const s = i === null ? pick(set) : set[i % set.length], h = H.popup(s.pts, null, { materials: s.m, x, z, scale, sway, ...(yaw === null ? {} : { yaw }) }); group.push(h); return h; };
const PLANTERS = stampSet([C.accent, C.brick, '#cfc6b4'].map((box, i) => () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(C.zelkova, -0.1)); D.ell(g, 0, 0.9, 0.78, 0.56); D.ell(g, -0.38, 0.74, 0.46, 0.4); D.ell(g, 0.42, 0.76, 0.44, 0.38);
  g.fillStyle = ink(box); D.rect(g, -0.72, 0, 1.44, 0.52, 0.07);
  g.fillStyle = ink([C.cream, C.mustard, '#e9a7a0'][i], 'print'); for (const [x, y] of [[-0.4, 0.9], [0, 1.15], [0.35, 0.95], [-0.1, 0.8], [0.5, 0.75]]) D.ell(g, x, y, 0.09, 0.09);
}, { w: 1.9, h: 1.6, name: 'planter' })));
const LAMPS = stampSet([() => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#4a4350'); D.rect(g, -0.08, 0, 0.16, 3.7); D.rect(g, -0.22, 0, 0.44, 0.18, 0.04); D.rect(g, -0.08, 3.56, 1.0, 0.14, 0.05);
  g.fillStyle = ink(C.lit); D.rect(g, 0.5, 3.32, 0.56, 0.26, 0.1);
}, { w: 2.4, h: 3.9, name: 'lamp' })]);
const SIGNALS = stampSet([() => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#4a4350'); D.rect(g, -0.08, 0, 0.16, 3.0); g.fillStyle = ink(C.ink); D.rect(g, -0.3, 2.3, 0.6, 1.3, 0.12);
  g.fillStyle = ink('#c2483a', 'print'); D.ell(g, 0, 3.25, 0.15, 0.15); g.fillStyle = ink(C.mustard, 'print'); D.ell(g, 0, 2.92, 0.15, 0.15); g.fillStyle = ink('#6fbf8a', 'print'); D.ell(g, 0, 2.59, 0.15, 0.15);
}, { w: 1.0, h: 3.8, name: 'signal' })]);
const car = (body, taxi = false) => () => P2.drawnPiece((g, ink) => {
  if (taxi) { g.fillStyle = ink(C.mustard); D.rect(g, -0.25, 1.2, 0.5, 0.24, 0.06); }
  g.fillStyle = ink(P2.shade(body, -0.1)); D.poly(g, [[-0.95, 0.8], [-0.6, 1.3], [0.62, 1.3], [1.05, 0.8]]);
  g.fillStyle = ink(body); D.rect(g, -1.5, 0.22, 3.0, 0.66, 0.24);
  g.fillStyle = ink('#cfe0e6', 'print'); D.poly(g, [[-0.72, 0.86], [-0.5, 1.2], [-0.02, 1.2], [-0.02, 0.86]]); D.poly(g, [[0.1, 0.86], [0.1, 1.2], [0.55, 1.2], [0.85, 0.86]]);
  g.fillStyle = ink(C.lit, 'print'); D.rect(g, 1.3, 0.5, 0.18, 0.16, 0.04);
  g.fillStyle = ink(C.ink); D.ell(g, -0.9, 0.27, 0.27, 0.27); D.ell(g, 0.9, 0.27, 0.27, 0.27);
  g.fillStyle = ink('#d8d2c6', 'print'); D.ell(g, -0.9, 0.27, 0.11, 0.11); D.ell(g, 0.9, 0.27, 0.11, 0.11);
}, { w: 3.3, h: 1.55, name: 'car' });
const CARS = stampSet([car('#e9e2d2'), car(C.accent), car(C.navy), car('#b9c2c6'), car('#f1ead8', true)]);
const BUS = stampSet([() => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#5f9068'); D.rect(g, -2.7, 0.25, 5.4, 1.85, 0.28);
  g.fillStyle = ink(C.cream); D.rect(g, -2.7, 0.62, 5.4, 0.3, 0);
  g.fillStyle = ink('#cfe0e6', 'print'); for (let k = 0; k < 5; k++) D.rect(g, -2.4 + k * 0.98, 1.15, 0.8, 0.66, 0.06);
  g.fillStyle = ink(C.ink); D.ell(g, -1.7, 0.3, 0.3, 0.3); D.ell(g, 1.7, 0.3, 0.3, 0.3);
  g.fillStyle = ink('#d8d2c6', 'print'); D.ell(g, -1.7, 0.3, 0.12, 0.12); D.ell(g, 1.7, 0.3, 0.12, 0.12);
}, { w: 5.8, h: 2.3, name: 'bus' })]);
const PEOPLE = stampSet([[C.accent, C.navy, '#3a2a20'], [C.line1, '#6b5a4a', '#2e2019'], [C.mustard, '#4a4350', '#5a3a24'], [C.sage, C.ink, '#8a6a44'], [C.cream, C.brick, '#2e2019'], [C.navy, '#b9a98f', '#6b4a34']].map(([coat, legs, hair], i) => () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(legs); D.rect(g, -0.2, 0, 0.18, 0.6, 0.05); D.rect(g, 0.03, 0, 0.18, 0.6, 0.05);
  g.fillStyle = ink(coat); D.rect(g, -0.3, 0.46, 0.6, 0.72, 0.2);
  if (i % 2) { g.fillStyle = ink(i % 3 ? C.brick : C.mustard); D.rect(g, 0.22, 0.42, 0.24, 0.34, 0.06); }
  g.fillStyle = ink(C.skin); D.ell(g, 0, 1.36, 0.23, 0.24);
  g.fillStyle = ink(hair); D.ell(g, 0, 1.5, 0.25, 0.15);
}, { w: 1.1, h: 1.75, name: 'person' })));
const STALLS = stampSet([['#e08a3c', C.cream], [C.accent, C.mustard]].map(([tent, stripe]) => () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#efe3cc'); D.rect(g, -1.25, 0, 2.5, 1.4, 0.05);
  g.fillStyle = ink('#3a3340', 'print'); D.rect(g, -1.0, 0.62, 2.0, 0.72, 0.04); g.fillStyle = ink(C.lit, 'print'); D.rect(g, -0.9, 0.7, 1.8, 0.4, 0.03);
  g.fillStyle = ink(tent); D.poly(g, [[-1.5, 1.32], [1.5, 1.32], [1.05, 2.1], [-1.05, 2.1]]);
  g.fillStyle = ink(stripe, 'print'); for (let x = -1.2; x < 1.2; x += 0.62) D.poly(g, [[x, 1.36], [x + 0.3, 1.36], [x * 0.74 + 0.24, 2.06], [x * 0.74, 2.06]]);
}, { w: 3.3, h: 2.3, name: 'stall' })));

// ---- 5. the world: 호텔 정문을 가운데 두고 양옆 건물, 앞 보도의 손님, 택시, 가로등 ----------------------------------
const GG = { street: [], hotel: [], life: [] };
r = P2.rng(57);
// 호텔(섹션 1 과 같은 그림), 정문 조명
{ const node = prismFold([[-3.2, 2.5], [3.2, 2.5], [3.2, -2.5], [-3.2, -2.5]], { h: 13, roof: 'flat', center: true, paper: H.paper, seed: 777,
    paints: { wall: [paintHotelFront, paintHotelSide, paintHotelSide, paintHotelSide], roof: paintHotelRoof }, print: { ...H.cardOpts(HX, -4.2, 1, null, 1.8), pxPerUnit: 72, effects: 1 } });
  const hd = H.popup(null, null, { node, height: 13, x: HX, z: B.row, yaw: 0 }); H.glowing(hd.group); GG.hotel.push(hd); mark(HX, B.row, 4.2);
  H.lamp(HX, 1.8, -0.4, 1.3, 10); }
// 양옆 건물: 호텔보다 낮은 상가, 뒤로 한 줄 더
for (const [a0, a1] of [[-46, HX - 3.6], [HX + 3.6, 46]]) row(B.row, a0, a1, { hMin: 3.2, hMax: 6.2, signs: true });
row(B.back, -46, 46, { hMin: 5, hMax: 9, d: 4.2 });
row(B.front, -46, 46, { hMin: 2.6, hMax: 3.6, d: 3.4 });
G.city.forEach((h) => GG.street.push(h)); G.city.length = 0;
// 가로등(켜짐), 가로수, 화분
for (const a of seq(-40, 40, 8)) { if (Math.abs(a - HX) < 2.5) continue; const z = 2.4; if (putStamp(LAMPS, a, z, { need: 0.3, group: GG.street })) H.lamp(a + 0.7, 3.4, z + 0.2, 0.8, 9); mark(a, z, 0.6); }
for (const a of seq(-44, 44, 5.2)) if (Math.abs(a - HX) > 4.5) putTree(a + 2.4, 2.3, { kind: TREES[3 + Math.floor(r() * 3)], group: GG.street, scale: 0.95 });
for (const a of [HX - 2.4, HX + 2.4]) { putStamp(PLANTERS, a, -0.6, { i: 0, need: 0, group: GG.street }); mark(a, -0.6, 0.8); }
// 손님과 택시(정문 앞에 선 택시에서 내린 두 사람), 지나가는 사람과 차
const guests = [];
{ const h1 = putStamp(PEOPLE, HX + 1.3, 1.0, { i: 4, need: 0, scale: 1.1 }); const h2 = putStamp(PEOPLE, HX + 2.2, 1.4, { i: 0, need: 0, scale: 1.05 });
  for (const h of [h1, h2]) if (h) guests.push(h); G.city.length = 0; }
{ const s = P2.drawnPiece((g2, ink) => { g2.fillStyle = ink('#3b3f46'); D.rect(g2, -0.12, 0.85, 0.24, 0.35, 0.04); g2.fillStyle = ink(C.accent); D.rect(g2, -0.32, 0.06, 0.64, 0.85, 0.1); g2.fillStyle = ink('#2b2a2e'); D.ell(g2, -0.2, 0.06, 0.06, 0.06); D.ell(g2, 0.2, 0.06, 0.06, 0.06); }, { w: 0.8, h: 1.3, name: 'suitcase' });
  guests.push(H.popup(...s, { x: HX + 2.9, z: 1.5, yaw: 0, res: 1.4 })); }
guests.push(putStamp(CARS, HX + 3.5, 4.2, { i: 4, yaw: 0, need: 0, scale: 1.1 })); G.city.length = 0;
for (const [a, z, i] of [[-22, 6.9, 1], [15, 6.9, 2], [27, 4.4, 3], [-31, 4.4, 0]]) putStamp(CARS, a, z, { i, yaw: 0, need: 0, group: GG.street });
for (const [a, z] of [[-15, 1.6], [-9, 0.4], [9, 1.8], [17, 0.6], [-20, 10.2], [5, 10.4], [21, 10]]) putStamp(PEOPLE, a, z, { need: 0.1, group: GG.street });
GG.life.push(...guests.filter(Boolean));
// 아래 가장자리의 크고 흐린 나무
for (const [sx, dz, s, kind] of [[-0.9, 4, 2.0, 3], [0.15, 5.5, 1.8, 4], [1.0, 4.6, 2.1, 5]]) { const p = H.groundAt(sx, -1); if (!p) continue; const t = TREES[kind]; GG.street.push(H.popup(t.pts, null, { materials: t.m, cross: true, x: p.x, z: p.z + dz, scale: s, sway: 0.5 })); }

// ---- 6. motion and life ----------------------------------------------------------------------------------------------------
H.cue(0.4, () => GG.street.forEach((h, k) => H.fold(h, true, k * Math.min(0.012, 1.0 / GG.street.length))));
H.cue(1.4, () => GG.hotel.forEach((h) => H.fold(h, true, 0)));
H.cue(2.2, () => GG.life.forEach((h, k) => H.fold(h, true, k * 0.15)));
{ const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 43, wind: [0.9, 0.3] });
  life.fallers({ count: 18, cut: 'leaf', colors: [C.ginkgo, '#f1cf6a'], size: [0.18, 0.26], land: 9 });
  life.flock({ size: 5, height: 6, colors: ['#d9d6d0', '#b9b6b2'] });
  life.setNight(0.5); life.reset(H.target);
  H.onStep((t, dt) => life.update(dt, H.target)); H.onRestart(() => life.reset(H.target)); }
// 노을빛은 낮과 노을의 65 % 지점으로 누그러뜨린다(다시 보기 때마다 같은 빛)
{ let needMix = true; H.onRestart(() => { needMix = true; }); H.onStep(() => { if (needMix) { H.mixMood('day', 'dusk', 0.65); needMix = false; } }); }
H.start();

// ---- 7. 화면 위 종이 카드: 제목, 버튼 셋(실제 링크), OTA 한 줄 -------------------------------------------------------------
document.documentElement.lang = DATA.lang;
document.getElementById('c-title').textContent = DATA.ctaTitle;
document.getElementById('c-head').textContent = DATA.ctaHead;
for (const [id, label, href] of [['b-book', DATA.links.bookLabel, DATA.links.book], ['b-call', DATA.call, DATA.links.call], ['b-map', DATA.map, DATA.links.map]]) {
  const a = document.getElementById(id); a.textContent = label; a.href = href; }
{ const o = document.getElementById('b-ota'); o.textContent = DATA.links.otaLine + ' →'; o.href = DATA.links.ota; }
document.getElementById('c-phone').textContent = DATA.phone + ' · ' + DATA.address;
{ const bar = document.getElementById('bar');
  for (const { code, label } of SUPPORTED_LANGS) { const a = document.createElement('a'); const q = new URLSearchParams(location.search); q.set('lang', code); a.href = '?' + q; a.textContent = label; if (code === DATA.lang) a.className = 'on'; bar.append(a); }
  const b = document.createElement('button'); b.textContent = DATA.replay; b.onclick = () => { window.__papercraft.restart(); window.__papercraft.resume(); }; bar.append(b); }
