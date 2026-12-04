// 일로와호텔 · 안양역 1번 출구에서 오시는 길 — 종이 팝업 약도 (papercraft 스킬, 섹션 1 시안)
// harness.js 와 lib/ 는 스킬에서 복사한 그대로이고, 이 파일이 이 장면의 전부입니다. 글자는 data/hotel-data.js.
//
// 경로 근거: 카카오맵 도보 길찾기 '안양역 1호선 1번출구 → 일로와호텔' (2026-12-04 조회, 536m)
//   ① 만안로를 따라 353m (선로가 동쪽, 곧 길의 왼쪽)  ② 일번가지하로 교차로에서 횡단보도 2개
//   ③ 만안로를 따라 102m  ④ 오른쪽 골목(안양로268번길)으로 52m  ⑤ 일로와호텔
// 방향: 카메라가 서쪽을 본다. 화면 오른쪽 = 북(역), 왼쪽 = 남, 위 = 서(일번가), 아래 = 동(선로).
// 거리 비율은 약도: ③④ 구간을 실제보다 길게 그렸다(호텔 탑이 들어갈 자리).
//
// PAPER SPEC
// BRIEF    위 경로, 한국 역세권 저층 상가 거리, 늦은 오후. 요청 색: 크림 종이 #F6F1E7, 테라코타 #C86D51, 딥 네이비
//          #1F2A44, 웜 화이트 조명. 참고 1장(외관 야경 사진, 개념용): 회색 화강석 탑, 가운데 어두운 세로 띠,
//          네온 테두리, 검은 캐노피에 흰 'ILLOWA HOTEL' → 종이로 옮김(무광 색띠, 켜진 창).
// SUBJECT  선로 옆 큰길을 따라 내려가 교차로를 건너고, 오른쪽 골목으로 들어가면 회색 탑. 먼저 보이는 것: 점선과 탑.
// STOCK    cardstock 전부, 섬유 약하게(felt 0.5), 뒷면 kraft.
// PALETTE  ground #d6d4ce / road #8f909c / lane #e3c9ae(보도·골목) / lead 테라코타 #c86d51 · 벽 크림 #efe3cc ·
//          머스터드 #d9a441 · 세이지 #8fa487 / accent 네이비 #1f2a44 · 1호선 파랑 #2b5b84 / hotel 화강석 #bdb7ae /
//          ink #2e2019 / lit #fbe6b4 / shadow leak #9a5a3a / haze #d6c7a8
// LIGHT    key #ffdcb2 3.0 dir [-0.8, 0.95, 0.55], fill 0.8, leak #9a5a3a; ?mood=dusk 가능
// LENS     fov 26, pitch 47, dist 66, 선명한 띠 ~42 %, 최대 흐림 18px@1080, 아래 가장자리에 선로·열차·가로수
// FORMAT   16:9 페이지(1600x900 검토), 9:16 1080x1920(휴대폰·릴스)
// GROUND   옅은 보도 종이. 찢은 종이 띠: 만안로, 일번가지하로(세로), 골목, 보도, 선로, 공영주차장. 물 없음.
// LAYOUT   오른쪽 1번 출구 → 왼쪽으로 만안로 동쪽 보도 → 교차로 횡단보도 2개 → 서쪽 보도 → 위로 골목 → 호텔
// MOTION   autoOpen 끔. 0.4 도시 → 1.6 역 → 2.3 출구 깃발 → 2.9 경로 핀 → 4.0 교차로 깃발 → 4.6 호텔 → 5.3 골목·도착
// LIFE     은행잎 낙엽, 비둘기 떼, 구름 그림자 (작고 느리게)
// TYPES    건물 prismFold(납작 지붕), 가로수 cross, 깃발·사람·차·출구 card, 먼 아파트 card, 화분 drawnPiece
// SOUND    하네스 기본 종이 소리(영상 추출 시)
// BANNED   하늘·지평선, 광택, 회색 그림자, 같은 건물 복제 줄, 실제 상호 간판(다른 숙소·가게 이름 쓰지 않음)
// QA       time=9 (16:9, 9:16), 측정 storybook
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness } from './harness.js';
import { getHotelData, SUPPORTED_LANGS } from './data/hotel-data.js';

const Q = new URLSearchParams(location.search);
const DATA = getHotelData(Q.get('lang') || 'ko');
if (Q.has('capture')) document.body.classList.add('capture');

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

// ---- 2. the street grid: (a, b) = 만안로 방향(오른쪽 = 북) / 카메라 쪽(아래 = 동). 살짝 굽은 길 --------------------
const bend = (a) => 0.7 * Math.sin(a * 0.085 + 0.4) + 0.4 * Math.sin(a * 0.19 + 1.3) + 0.03 * a;
const W = (a, b) => [a + 0.35 * Math.sin(b * 0.2), b + bend(a)];
const yawAt = (a) => -Math.atan((bend(a + 0.5) - bend(a - 0.5)));
const seq = (a0, a1, st) => { const o = []; for (let v = a0; v <= a1 + 1e-6; v += st) o.push(v); return o; };
const B = { far3: -23.2, far2: -17.2, far1: -11.2, west: -5.0, main: 0, east: 5.6, rail: 9.6, beyond1: 16, beyond2: 21.5 };   // 줄(b)
const ROAD = 2.3, SIDE = 2.95;                                       // 만안로 반폭, 보도 중심
const UNDER_A = -3.2, UNDER_W = 1.4;                                 // 일번가지하로(세로 길)
const ALLEY_A = -12.6, ALLEY_W = 1.0;                                // 안양로268번길(오른쪽 골목)
const STATION = { a: 17.4, b: 10.6, w: 11.5, d: 6, h: 4.8 }, EXIT = { a: 9.8, b: 4.7 };
const HOTEL = { a: -8.2, b: -7.6, w: 4.8, d: 4.2, h: 13, yaw: -0.8 };
const CROSS2_A = -5.4;                                               // 만안로를 건너는 두 번째 횡단보도
const ROUTE = [[9.0, 3.9], [8.2, SIDE], [4, SIDE], [-1.2, SIDE], [-5.0, SIDE], [CROSS2_A, 1.5], [CROSS2_A, -1.5], [-5.8, -SIDE], [-9, -SIDE],
  [-11.7, -3.0], [-12.5, -3.8], [-12.5, -5.0], [-11.4, -5.9], [-10.1, -6.0]];   // 1번 출구 → 호텔 문

// 세로 화면(휴대폰·릴스)은 길 전체(역 깃발 ~ 골목 깃발, 약 32단위)가 폭에 들어가도록 카메라를 조금 뒤로 뺀다
const TALL = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return h > w; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return h > w; }
  return innerHeight > innerWidth; })();
const H = createHarness({ ground: C.ground, view: { pitch: 47, dist: TALL ? 73 : 66, target: [-1.5, 1.5, -1.5], closer: 1.0 }, autoOpen: false, subject: [-1.0, -1.5], focus: [-2, 2.5, -1.5],
  light: { leak: '#9a5a3a' }, lens: { greenDesat: 0.2, haze: '#d6c7a8', focusBand: 0.42, ramp: 0.36, saturation: 0.92 } });
const vis = (x, z, h = 3) => H.inFrame(x, z, 0.22, h);

// ---- 3. the printed ground -------------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, line, drifts }) => {
  washes([C.ground, C.ground, C.paveWarm, C.paveCool, C.paveWarm]);
  const along = (b, a0 = -70, a1 = 70, st = 2) => seq(a0, a1, st).map((a) => W(a, b));
  const up = (a, b0, b1, st = 0.8) => seq(b0, b1, st).map((b) => W(a, b));
  const cream = P2.rgba(C.cream, 0.92);
  // 보도: 따뜻한 보도블록 띠 (만안로 양쪽)
  for (const sb of [SIDE, -SIDE]) torn(bandOf(along(sb), 0.7), P2.rgba(C.lane, 0.85));
  // 일번가지하로: 세로로 지나가는 넓은 길 (선로 밑으로 빠진다)
  torn(bandOf(up(UNDER_A, -60, 40), UNDER_W), C.road);
  g.setLineDash([1.1 * ppu, 1.0 * ppu]); line(up(UNDER_A, -60, 40), 0.11, P2.rgba(C.cream, 0.75)); g.setLineDash([]);
  // 만안로: 찢은 회색 띠, 가운데 점선
  torn(bandOf(along(B.main), ROAD), C.road);
  g.setLineDash([1.3 * ppu, 1.1 * ppu]); line(along(B.main), 0.13, P2.rgba(C.cream, 0.8)); g.setLineDash([]);
  // 골목(안양로268번길): 만안로 서쪽에서 위로
  torn(bandOf(up(ALLEY_A, -ROAD, -16), ALLEY_W), P2.shade(C.lane, -0.12));
  for (let k = 0; k < 500; k++) { const b = -2.5 - rnd() * 13, a = ALLEY_A + (rnd() - 0.5) * 1.8, [x, z] = W(a, b);
    g.fillStyle = P2.rgba(rnd() < 0.5 ? '#c9a888' : '#f1dcc4', 0.55); g.fillRect(X(x), Z(z), 0.3 * ppu, 0.12 * ppu); }
  // 횡단보도 2개: ① 지하로를 건너는 것(동쪽 보도에서), ② 만안로를 건너는 것
  for (const a of seq(UNDER_A - UNDER_W + 0.25, UNDER_A + UNDER_W - 0.2, 0.5)) line([W(a, SIDE - 0.55), W(a, SIDE + 0.6)], 0.27, cream);
  for (const b of seq(-ROAD + 0.25, ROAD - 0.2, 0.55)) line([W(CROSS2_A - 0.6, b), W(CROSS2_A + 0.6, b)], 0.27, cream);
  // 공영주차장: 만안로와 선로 사이
  torn([W(0.2, 3.9), W(8.2, 3.9), W(8.3, 7.4), W(0.1, 7.4)], P2.shade(C.road, 0.16));
  for (const a of seq(0.9, 7.6, 1.2)) line([W(a, 4.2), W(a, 6.3)], 0.07, P2.rgba(C.cream, 0.85));
  { const [px, pz] = W(4.2, 7.0); g.save(); g.translate(X(px), Z(pz)); g.fillStyle = P2.rgba(C.cream, 0.8); g.font = `900 ${0.9 * ppu}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 0, 0); g.restore(); }
  // 선로: 자갈 띠, 침목, 레일 (지하로 위를 지나간다)
  torn(bandOf(along(B.rail), 1.9), C.ballast);
  for (const a of seq(-70, 70, 0.95)) line([W(a, B.rail - 1.2), W(a, B.rail + 1.2)], 0.3, P2.rgba('#6b5644', 0.7));
  for (const o of [-0.62, 0.62]) line(along(B.rail + o), 0.13, '#4f4741');
  // 선로 너머 이면도로
  torn(bandOf(along(13.0), 1.1), P2.shade(C.road, 0.1));
  // 경로: 크림 바탕 위 테라코타 점선 (1번 출구 → 호텔 문)
  const route = P2.pathLine(ROUTE.map(([a, b]) => W(a, b))).pts;
  line(route, 0.62, P2.rgba(C.cream, 0.9));
  g.setLineDash([0.62 * ppu, 0.5 * ppu]); line(route, 0.3, C.accent); g.setLineDash([]);
  drifts((x, y) => { g.fillStyle = P2.rgba(rnd() < 0.5 ? '#bdb3a0' : '#f3ecdc', 0.6); g.fillRect(x, y, 2 + rnd() * 3, 1.5); });
});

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

// 4.4 역: 낮고 넓은 역사, 1호선 파란 띠와 역명, 유리 띠, 밝은 출입구, 노란 출구 번호판
const paintStationFront = (P) => {
  const { box } = P, x0 = box.x0, w = box.w, h = box.h, cx = x0 + w / 2;
  P.gradient('#efe8d8', '#dcd3c0', 0.5); P.felt(0.5);
  P.layer((q) => D.rect(q, x0 + 0.3, 1.85, w - 0.6, 1.2, 0.05), C.glass, { depth: 0.6 });
  P.draw((q) => { q.fillStyle = '#7fa0b4'; for (let x = x0 + 0.42; x < x0 + w - 0.9; x += 0.92) D.rect(q, x, 1.95, 0.78, 1.0, 0.03); });
  P.layer((q) => D.rect(q, x0, h - 1.15, w, 1.15, 0), C.line1, { depth: 0.7 });
  P.draw((q) => { drawText(q, DATA.station, cx - 1.0, h - 0.58, Math.min(0.66, 4.6 / textW(DATA.station, 1)), C.cream);
    q.fillStyle = C.cream; D.ell(q, x0 + w - 1.5, h - 0.58, 0.42, 0.42); drawText(q, '1', x0 + w - 1.5, h - 0.6, 0.56, C.line1, { weight: 900 }); });
  for (const px of [x0 + 1.6, cx - 2.0, cx + 2.0, x0 + w - 1.6]) P.layer((q) => D.rect(q, px - 0.2, 0, 0.4, 1.85, 0.04), '#f4eee0', { depth: 0.5 });
  P.layer((q) => D.rect(q, cx - 1.7, 0, 3.4, 1.7, 0.05), '#3a3340', { depth: 0.8 });
  P.draw((q) => { q.fillStyle = C.lit; q.globalAlpha = 0.9; D.rect(q, cx - 1.5, 0.08, 3.0, 1.45, 0.04); q.globalAlpha = 1; q.fillStyle = P2.rgba('#8a6a44', 0.7); for (let y = 0.22; y < 1.2; y += 0.24) D.rect(q, cx - 1.5, y, 3.0, 0.05);
    q.fillStyle = C.mustard; D.rect(q, cx + 2.5, 0.5, 1.0, 1.0, 0.08); drawText(q, DATA.exitNumber, cx + 3.0, 0.98, 0.7, C.ink, { weight: 900 }); });
  P.glow((q) => { q.globalAlpha = 0.7; D.rect(q, cx - 1.5, 0.08, 3.0, 1.45); });
  P.innerShade(C.ink, { alpha: 0.22, blurPx: 10 });
};
const stationSide = { wall: '#e6dfcd', trim: '#f4eee0' };
const paintStationRoof = (P) => { const { box } = P; P.fill(P2.shade(C.line1, -0.2)); P.felt(0.4);
  P.layer((q) => D.rect(q, box.x0 + 0.25, box.y0 + 0.25, box.w - 0.5, box.h - 0.5, 0.06), '#cfd6d2', { depth: 0.6 });
  P.draw((q) => { q.strokeStyle = P2.rgba('#8a9a9a', 0.6); q.lineWidth = 0.06; for (let x = box.x0 + 1.2; x < box.x0 + box.w - 0.5; x += 1.1) { q.beginPath(); q.moveTo(x, box.y0 + 0.3); q.lineTo(x, box.y0 + box.h - 0.3); q.stroke(); } }); };
const train = () => P2.drawnPiece((g, ink) => {
  for (const o of [-7.6, 0.1]) {
    g.fillStyle = ink('#e8e2d4'); D.rect(g, o, 0.3, 7.4, 2.0, 0.3);
    g.fillStyle = ink(C.line1); D.rect(g, o, 0.75, 7.4, 0.42, 0);
    g.fillStyle = ink('#c2483a', 'print'); D.rect(g, o + 0.1, 0.6, 7.2, 0.1);
    g.fillStyle = ink(C.pane, 'print'); for (let k = 0; k < 6; k++) D.rect(g, o + 0.5 + k * 1.14, 1.35, 0.8, 0.62, 0.06);
    g.fillStyle = ink(C.ink); for (const wx of [1.2, 2.2, 5.2, 6.2]) D.ell(g, o + wx, 0.26, 0.26, 0.26);
  }
  g.fillStyle = ink('#8a8478'); D.rect(g, -0.3, 0.9, 0.5, 0.5);
}, { w: 15.6, h: 2.5, name: 'train' });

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
const exitCanopy = () => P2.drawnPiece((g, ink) => {                 // 지하철 출구 가림막: 유리 지붕, 파란 띠, 번호
  g.fillStyle = ink('#6f7a86'); D.rect(g, -1.35, 0, 0.16, 2.0); D.rect(g, 1.19, 0, 0.16, 2.0);
  g.fillStyle = ink('#cfe0e6'); D.rect(g, -1.2, 0.1, 2.4, 1.85, 0.04);
  g.fillStyle = ink(C.line1); D.poly(g, [[-1.6, 1.9], [1.6, 1.9], [1.45, 2.45], [-1.45, 2.45]]);
  g.fillStyle = ink(C.mustard); D.rect(g, 0.55, 2.0, 0.7, 0.7, 0.08);
  drawText(g, DATA.exitNumber, 0.9, 2.36, 0.52, ink(C.ink, 'print'), { weight: 900 });
  g.fillStyle = ink('#8a8478', 'print'); for (let k = 0; k < 5; k++) D.rect(g, -1.0, 0.18 + k * 0.28, 2.0, 0.08);
}, { w: 3.6, h: 3.0, name: 'exit', finish: false });
const PINS = stampSet([() => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.accent); D.poly(g, [[-0.3, 0.82], [0.3, 0.82], [0.05, 0.02], [-0.05, 0.02]]); D.ell(g, 0, 1.02, 0.42, 0.42);
  g.fillStyle = ink(C.cream); D.ell(g, 0, 1.02, 0.17, 0.17);
}, { w: 1.1, h: 1.6, name: 'pin', finish: false })]);
const apartment = (k, rr) => { const w = 4.6 + rr() * 2.6, h = 10 + rr() * 5, tone = ['#dcd6c8', '#cfd3ce', '#e3d8c4', '#c9c6c0'][k % 4], cap = [C.accent, C.line1, C.sage, C.mustard][k % 4];
  return [P2.shape.rect(w, h), (P) => { const { box } = P; P.gradient(P2.shade(tone, 0.06), P2.shade(tone, -0.1), 0.5); P.felt(0.5);
    P.layer((q) => D.rect(q, box.x0, h - 0.9, w, 0.9, 0), cap);
    P.draw((q) => { q.fillStyle = P2.rgba(C.pane, 0.8); for (let y = 0.8; y < h - 1.6; y += 1.05) for (let x = box.x0 + 0.4; x < box.x0 + w - 0.7; x += 0.95) D.rect(q, x, y, 0.62, 0.58, 0.03);
      q.fillStyle = P2.rgba(C.cream, 0.6); for (let y = 0.62; y < h - 1.6; y += 1.05) D.rect(q, box.x0 + 0.2, y, w - 0.4, 0.1); });
    P.innerShade(C.ink, { alpha: 0.25, blurPx: 10 }); }]; };

// ---- 5. the world ----------------------------------------------------------------------------------------------------
if (H.flags.TEST) {   // ?test: 최종 조명·렌즈 아래 시험 카드 몇 장 (가로수, 상가 한 채, 깃발, 사람, 차)
  const G0 = []; r = P2.rng(5);
  { const t = TREES[0]; H.popup(t.pts, null, { materials: t.m, cross: true, x: -2, z: -9, sway: 0.6 }); }
  { const st = randomStyle(DATA.shopSigns[0]); const node = prismFold([[-1.7, 1.8], [1.7, 1.8], [1.7, -1.8], [-1.7, -1.8]], { h: 4.6, roof: 'flat', center: true, paper: H.paper, seed: 3, paints: { wall: [paintFront(st), paintSide(st), paintSide(st), paintSide(st)], roof: paintRoof(st) }, print: H.cardOpts(8, -9) }); H.glowing(H.popup(null, null, { node, height: 4.6, x: 8, z: -9, yaw: -0.2 }).group); }
  H.popup(...flag(DATA.walkFlag, { sub: DATA.walkSub }), { x: 3, z: -5, yaw: 0, res: 2, effects: 1 });
  H.popup(PEOPLE[0].pts, null, { materials: PEOPLE[0].m, x: 0.5, z: -3.5, scale: 0.85 }); H.popup(CARS[1].pts, null, { materials: CARS[1].m, x: 5.5, z: -2.5, yaw: 0 }); H.popup(PLANTERS[0].pts, null, { materials: PLANTERS[0].m, x: -1.5, z: -4 });
  H.cue(0.2, () => H.setOpen(true));
} else buildWorld();

function buildWorld() {
  const gap = (a, b) => Math.abs(a - UNDER_A) < UNDER_W + 0.6 || Math.abs(a - ALLEY_A) < ALLEY_W + 0.6;   // 세로 길 위에는 짓지 않는다
  for (const b of [-80, -40, -20, -10, -5, 0, 5, 10, 20, 40]) { mark(...W(UNDER_A, b), 0); }
  // 5.1 역(선로 위 역사)과 열차, 1번 출구
  { const s = STATION, [x, z] = W(s.a, s.b);
    building(s.a, s.b, { w: s.w, d: s.d, h: s.h, group: G.station, res: 1.5, paints: { wall: [paintStationFront, paintSide(stationSide), paintSide(stationSide), paintSide(stationSide)], roof: paintStationRoof } });
    H.spots.station = [x, z];
    const [tx, tz] = W(-14, B.rail); G.station.push(H.popup(...train(), { x: tx, z: tz, yaw: yawAt(-14) })); mark(tx, tz, 8);
    const [ex, ez] = W(EXIT.a, EXIT.b); G.station.push(H.popup(...exitCanopy(), { x: ex, z: ez, yaw: yawAt(EXIT.a), res: 2, effects: 1 })); mark(ex, ez, 1.6); H.lamp(ex, 2.2, ez - 1.6, 0.7, 9); }
  putFlag(11.9, 5.7, flag(DATA.station, { sub: DATA.stationSub, color: C.line1, pole: 3.2, size: 0.95 }), G.exit);
  putFlag(8.2, 4.9, flag(DATA.exit, { color: C.mustard, text: C.ink, pole: 2.2, size: 0.72 }), G.exit);
  // 5.2 경로 핀: 점선을 따라 차례로 솟는다
  { const pts = P2.pathLine(ROUTE.map(([a, b]) => W(a, b))).pts; let acc = 0, next = 1.6;
    for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (acc >= next && i < pts.length - 3) { next += 2.6; G.pins.push(H.popup(PINS[0].pts, null, { materials: PINS[0].m, x: pts[i][0], z: pts[i][1], yaw: 0, sway: 0.15 })); } }
    for (const [x, z] of pts) mark(x, z, 0.75); }
  putFlag(4.6, 4.6, flag(DATA.walkFlag, { sub: DATA.walkSub, color: C.accent, pole: 3.4, size: 1.0 }), G.pins);
  // 5.3 교차로: 횡단보도 깃발, 일번가 방향 깃발, 신호등
  putFlag(-1.0, 4.4, flag(DATA.cross, { sub: DATA.crossSub, color: C.cream, text: C.ink, pole: 2.4, size: 0.72 }), G.cross);
  putFlag(UNDER_A, -8.4, flag(DATA.street, { sub: DATA.streetSub, color: C.mustard, text: C.ink, pole: 2.6, size: 0.8 }), G.cross);
  for (const [a, b] of [[UNDER_A + UNDER_W + 0.5, SIDE + 0.9], [UNDER_A - UNDER_W - 0.5, -SIDE - 0.7], [CROSS2_A - 1.0, ROAD + 0.5]]) { putStamp(SIGNALS, a, b, { need: 0, group: G.cross }); mark(...W(a, b), 0.6); }
  // 5.4 호텔(골목 쪽으로 돌아선 탑), 골목 깃발, 도착 깃발
  { const [x, z] = W(HOTEL.a, HOTEL.b);
    building(HOTEL.a, HOTEL.b, { w: HOTEL.w, d: HOTEL.d, h: HOTEL.h, yaw: HOTEL.yaw, group: G.hotel, res: 1.6, paints: { wall: [paintHotelFront, paintHotelSide, paintHotelSide, paintHotelSide], roof: paintHotelRoof } });
    H.spots.hotel = [x, z]; H.lamp(x - 2, 2.2, z + 2.5, 1.1, 12); mark(x, z, 4.2); }
  putFlag(-14.2, -3.4, flag(DATA.turn, { sub: DATA.turnSub, color: C.accent, pole: 2.3, size: 0.72 }), G.arrive);
  putFlag(-14.2, -8.4, flag(DATA.hotel, { sub: DATA.hotelSub, color: C.navy, pole: 4.4, size: 0.88 }), G.arrive);
  // 5.5 도시의 나머지: 줄마다 다른 건물 (세로 길 두 개와 호텔 자리는 비운다)
  r = P2.rng(77);
  const rowGap = (b, a0, a1, o) => { const cuts = [UNDER_A - UNDER_W - 0.5, UNDER_A + UNDER_W + 0.5, ALLEY_A - ALLEY_W - 0.5, ALLEY_A + ALLEY_W + 0.5].sort((p, q) => p - q);
    const pts = [a0, ...cuts.filter((c) => c > a0 && c < a1), a1]; for (let i = 0; i + 1 < pts.length; i += 2) row(b, pts[i], pts[i + 1], o); };
  rowGap(B.west, -46, -15.8, { signs: true, hMin: 3.1, hMax: 4.8, d: 3 }); row(B.west, UNDER_A + UNDER_W + 0.5, 46, { signs: true, hMin: 3.1, hMax: 5, d: 3 });
  rowGap(B.far1, -46, -14, { hMin: 3.4, hMax: 6.5 }); row(B.far1, UNDER_A + UNDER_W + 0.5, 46, { hMin: 3.4, hMax: 6.5 });
  for (const b of [B.far2, B.far3]) { row(b, -46, ALLEY_A - ALLEY_W - 0.5, { hMin: 3.6, hMax: 7.5, d: 4 }); row(b, ALLEY_A + ALLEY_W + 0.5, UNDER_A - UNDER_W - 0.5, { hMin: 3.6, hMax: 7.5, d: 4 }); row(b, UNDER_A + UNDER_W + 0.5, 46, { hMin: 3.6, hMax: 7.5, d: 4 }); }
  row(B.east, -46, UNDER_A - UNDER_W - 0.5, { hMin: 2.2, hMax: 3.0, d: 2.8 });
  row(B.beyond1, -46, UNDER_A - UNDER_W - 0.5, { hMin: 2.2, hMax: 3.0, d: 3 }); row(B.beyond1, UNDER_A + UNDER_W + 0.5, 10.5, { hMin: 2.2, hMax: 3.0, d: 3 }); row(B.beyond1, 24.5, 46, { hMin: 2.2, hMax: 3.0, d: 3 });
  for (const b of [B.beyond2, 27, 32.5]) row(b, -46, 46, { hMin: 2.4, hMax: 3.6, d: 4 });
  { const rr = P2.rng(31); let k = 0; for (let a = -52; a < 52; a += 5.4 + rr() * 2.2) { const b = -31 - rr() * 5, [x, z] = W(a, b); if (!H.inFrame(x, z, 0.25, 10)) { k++; continue; } G.city.push(H.popup(...apartment(k++, rr), { x, z, yaw: yawAt(a) })); } }
  // 차: 만안로, 지하로, 공영주차장
  r = P2.rng(91);
  for (const [a, lane, kind] of [[-24, -1, 0], [-17.5, 1, 2], [-9.5, -1, 4], [1.5, 1, 1], [6.5, -1, 3], [15, 1, 0], [22, -1, 2], [29, 1, 4], [-31, 1, 1], [36, -1, 3]]) putStamp(CARS, a, lane * 1.05, { i: kind, yaw: yawAt(a) + (r() - 0.5) * 0.2, need: 0 });
  putStamp(BUS, 13.5, -1.05, { yaw: yawAt(13.5), need: 0 });
  for (const [a, b, kind] of [[2.2, 5.2, 0], [6.4, 6.4, 2]]) putStamp(CARS, a, b, { i: kind, yaw: 0.12, need: 0 });
  // 가로등: 만안로 양쪽 보도
  for (const a of seq(-42, 42, 9)) for (const b of [-SIDE - 0.6, SIDE + 0.6]) { const aa = a + (b > 0 ? 4.5 : 0); if (gap(aa) || (b > 0 && aa > 7 && aa < 13)) continue; if (putStamp(LAMPS, aa, b, { need: 0.4 })) { const [x, z] = W(aa, b); H.lamp(x + 0.7, 3.4, z + 0.2, 0.6, 9); mark(x, z, 0.5); } }
  // 가로수: 만안로 서쪽 보도 은행나무, 동쪽은 느티 (호텔 앞과 세로 길 위는 비움)
  for (const a of seq(-44, 44, 4.4)) { const aw = a + 1.1; if (!gap(aw) && (aw < -18 || aw > -1)) putTree(aw, -SIDE - 0.75, { kind: TREES[Math.floor(r() * 3)] });
    if (!gap(a) && (a < -2 || a > 13)) putTree(a, SIDE + 0.75, { kind: TREES[3 + Math.floor(r() * 3)], scale: 0.9 }); }
  for (const [a, b] of [[-16.5, -9.5], [-15.8, -13.6], [0.6, -13.8], [-6, -12.5], [-10, 8.3]]) putTree(a, b, { kind: TREES[3 + Math.floor(r() * 3)] });
  // 화분과 사람들
  for (const a of seq(-30, 30, 3.1)) for (const b of [-SIDE - 0.7, SIDE + 0.7, -12.8]) if (r() < 0.4) { const aa = a + (r() - 0.5) * 1.6; if (gap(aa)) continue; if (putStamp(PLANTERS, aa, b, { need: 0.5, scale: 0.9 + r() * 0.2 })) mark(...W(aa, b), 0.9); }
  const walkers = [[8.6, 3.4], [6.2, 2.6], [2.5, 3.3], [-0.2, 2.6], [-4.4, 3.4], [-7.4, -2.6], [-10.2, -3.3], [-13.1, -6.4], [-16.6, -2.7], [-20.5, -3.2], [12.5, -2.8], [15.8, -3.3], [3, -2.7], [-1, -3.2], [-6, 4.2], [11.4, 5.6], [-3.6, -14], [-18, -12.7], [5.5, -13], [-24, 2.9], [20, 2.8]];
  walkers.forEach(([a, b], i) => putStamp(PEOPLE, a + (r() - 0.5) * 0.3, b, { i, scale: 1.0 + r() * 0.15, need: 0.05 }));
  // 아래 가장자리의 크고 흐린 조각: 미니어처 느낌
  for (const [sx, dz, s, kind] of [[-0.95, 5.5, 2.1, 0], [-0.3, 7.2, 1.9, 4], [0.45, 6.4, 2.0, 1], [1.02, 7.6, 2.2, 3]]) { const p = H.groundAt(sx, -1); if (!p) continue; const t = TREES[kind]; G.city.push(H.popup(t.pts, null, { materials: t.m, cross: true, x: p.x, z: p.z + dz, scale: s, sway: 0.5 })); }

  // 5.6 솟아오르는 순서 (시계에 맞춰, 다시 보기 때마다 같은 순서)
  const rise = (list, gap2) => list.forEach((h, i) => H.fold(h, true, i * gap2));
  H.cue(0.4, () => rise(G.city, Math.min(0.012, 1.1 / G.city.length)));
  H.cue(1.6, () => rise(G.station, 0.25));
  H.cue(2.3, () => rise(G.exit, 0.2));
  H.cue(2.9, () => rise(G.pins, 0.11));
  H.cue(4.0, () => rise(G.cross, 0.15));
  H.cue(4.6, () => rise(G.hotel, 0));
  H.cue(5.3, () => rise(G.arrive, 0.35));
}

// ---- 6. life: 은행잎, 비둘기 떼, 구름 그림자 ------------------------------------------------------------------------------
if (!H.flags.TEST) {
  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 41, wind: [0.9, 0.3] });
  life.fallers({ count: 34, cut: 'leaf', colors: [C.ginkgo, '#f1cf6a', '#c98f2a'], size: [0.18, 0.26], land: 9 });
  life.flock({ size: 6, height: 5.2, colors: ['#d9d6d0', '#b9b6b2'] });
  life.cloudShadows({ count: 3 });
  life.setNight({ night: 1, dusk: 0.5 }[H.flags.MOOD] ?? 0);
  life.reset(H.target);
  H.onStep((t, dt) => life.update(dt, H.target));
  H.onRestart(() => life.reset(H.target));
}

H.start();

// ---- 7. 화면 위 글자: 제목 꼬리표, 언어 전환, 다시 보기 ------------------------------------------------------------------
document.documentElement.lang = DATA.lang;
document.getElementById('t-hotel').textContent = DATA.hotel;
document.getElementById('t-tagline').textContent = DATA.tagline;
document.getElementById('t-note').textContent = DATA.note;
{ const bar = document.getElementById('bar');
  for (const { code, label } of SUPPORTED_LANGS) { const a = document.createElement('a'); const q = new URLSearchParams(location.search); q.set('lang', code); a.href = '?' + q; a.textContent = label; if (code === DATA.lang) a.className = 'on'; bar.append(a); }
  const b = document.createElement('button'); b.textContent = DATA.replay; b.onclick = () => { window.__papercraft.restart(); window.__papercraft.resume(); }; bar.append(b); }
