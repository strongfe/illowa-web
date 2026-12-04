// 일로와호텔 · 이용 안내 — 프런트 데스크 위에 서는 종이 안내판 4장 (papercraft 스킬, 섹션 3 시안)
// harness.js 와 lib/ 는 스킬에서 복사한 그대로. 카드 글자는 data/hotel-data.js 의 info(근거·결정 기록도 거기).
//
// PAPER SPEC
// BRIEF    체크인·체크아웃 / 24시간 프론트 / 무료 Wi-Fi·OTT·PC / 차량 방문 가능. 근거 없는 키오스크·무료 주차는 쓰지 않는다.
// SUBJECT  프런트 데스크 상판 위로 크림색 안내판이 차례로 서고, 그 앞에 오려 낸 아이콘이 솟는다. 먼저 보이는 것: 큰 글자.
// STOCK    cardstock(안내판·아이콘), 섬유 약하게, 뒷면 kraft. 상판은 인쇄된 나무 결과 네이비 가죽 패드.
// PALETTE  상판 #8f6243 / 결 #6f4a30 / 패드 #2c3850 / 안내판 #f6f1e7 / 띠: 테라코타 #c86d51 · 네이비 #1f2a44 ·
//          세이지 #5f8a6a · 머스터드 #d9a441 / 글자 #1f2a44 · #5d4a3c / ink #2e2019 / leak #7a4a30
// LIGHT    하네스 기본(키 왼쪽 위), leak #7a4a30
// LENS     가로: pitch 42, dist 40 / 세로: pitch 52, dist 38, 2×2. 선명한 띠 넓게(0.55)
// FORMAT   16:9 페이지, 9:16 (?size / ?aspect 로 2×2)
// TYPES    안내판·명패 card, 아이콘 drawnPiece(한 장으로 이어진 컷), 화분 cross
// MOTION   0.4 소품 → 1.0 안내판 0.3초 간격 → 안내판마다 0.5초 뒤 아이콘
// BANNED   근거 없는 문구, 광택, 회색 그림자, 하늘·벽
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { createHarness } from './harness.js';
import { getHotelData, SUPPORTED_LANGS } from './data/hotel-data.js';

const Q = new URLSearchParams(location.search);
const DATA = getHotelData(Q.get('lang') || 'ko');
if (Q.has('capture')) document.body.classList.add('capture');
// 화면이 가로 1.45 배보다 좁으면(4:3 창, 정사각, 세로 휴대폰) 한 줄 대신 2×2 로 놓는다
// 화면 가로세로 비율(캡처는 ?size / ?aspect, 페이지는 창 크기)
const ASPECT = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return w / h; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return w / h; }
  return innerWidth / innerHeight; })();
const TALL = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return w / h < 1.45; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return w / h < 1.45; }
  return innerWidth / innerHeight < 1.45; })();

const C = {
  desk: '#7f6250', grain: '#5f4636', pad: '#2c3850', card: '#f6f1e7', accent: '#c86d51', navy: '#1f2a44', sage: '#5f8a6a',
  mustard: '#d9a441', text: '#5d4a3c', ink: '#2e2019', cream: '#f6f1e7', brass: '#c9a24e', leaf: '#6f8f5a', pot: '#b5573f',
};
const BAND = [C.accent, C.navy, C.sage, C.mustard];
const ICON_COL = [C.accent, C.brass, C.sage, C.mustard];
const D = P2.draw2;
const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR','Microsoft YaHei',sans-serif";
function drawText(g, str, x, y, size, color, { weight = 800 } = {}) {
  g.save(); g.translate(x, y); g.scale(size / 100, -size / 100);
  g.font = `${weight} 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(str, 0, 0); g.restore();
}
const _m = document.createElement('canvas').getContext('2d');
const textW = (str, size, weight = 800) => { _m.font = `${weight} 100px ${FONT}`; return _m.measureText(str).width / 100 * size; };
const fit = (str, maxW, size, weight = 800) => Math.min(size, size * maxW / Math.max(1e-6, textW(str, size, weight)));

// ---- layout: 가로는 한 줄, 세로는 2×2 ----------------------------------------------------------------------------------
const PW = 5.2, PH = 6.6;                                            // 안내판 폭·높이 (사람 키 3.6 기준)
const SLOTS = TALL ? [[-3.1, -6], [3.1, -6], [-3.1, 3.4], [3.1, 3.4]] : [[-9.3, -1], [-3.1, -1], [3.1, -1], [9.3, -1]];
const CENTER = TALL ? [0, 2.4, -2.0] : [0, 2.6, -0.4];
const H = createHarness({ ground: C.desk, bounds: { x0: -40, x1: 40, z0: -34, z1: 26 }, autoOpen: false, focus: CENTER, subject: [CENTER[0], CENTER[2]],
  view: { pitch: TALL ? 52 : 42, dist: TALL ? (ASPECT < 0.6 ? 31 : 36) : 33, target: CENTER, closer: 1.0 },
  light: { leak: '#7a4a30' }, lens: { focusBand: TALL ? 0.75 : 0.55, ramp: 0.42, maxBlur: TALL ? 10 : 14, greenDesat: 0.15, haze: '#a88a72', saturation: 0.9 } });

// ---- the printed ground: 나무 상판과 가죽 패드 -----------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes, line }) => {
  washes([C.desk, P2.shade(C.desk, 0.05), P2.shade(C.desk, -0.04)]);
  for (let z = -34; z < 26; z += 0.35 + rnd() * 0.5) {               // 나무 결: 가로로 흐르는 물결선
    const pts = []; const ph = rnd() * 6, amp = 0.05 + rnd() * 0.12;
    for (let x = -40; x <= 40; x += 1.5) pts.push([x, z + Math.sin(x * 0.18 + ph) * amp + Math.sin(x * 0.05 + ph * 2) * 0.25]);
    line(pts, 0.03 + rnd() * 0.05, P2.rgba(rnd() < 0.7 ? C.grain : '#a97652', 0.45));
  }
  const pad = TALL ? [-7.2, -9.6, 7.2, 7.2] : [-13.4, -4.4, 13.4, 3.6];   // 가죽 패드: 바늘땀 테두리
  const [x0, z0, x1, z1] = pad;
  g.fillStyle = C.pad; g.beginPath(); g.roundRect(X(x0), Z(z0), (x1 - x0) * ppu, (z1 - z0) * ppu, 0.6 * ppu); g.fill();
  g.setLineDash([0.25 * ppu, 0.18 * ppu]); g.strokeStyle = P2.rgba('#c9b48a', 0.75); g.lineWidth = 0.05 * ppu;
  g.beginPath(); g.roundRect(X(x0 + 0.35), Z(z0 + 0.35), (x1 - x0 - 0.7) * ppu, (z1 - z0 - 0.7) * ppu, 0.4 * ppu); g.stroke(); g.setLineDash([]);
});

// ---- the pieces ------------------------------------------------------------------------------------------------------
const panel = (c, i) => [P2.shape.roundedRect(PW, PH, 0.22), (P) => {
  const { box } = P, w = PW - 0.8, band = BAND[i];
  P.fill(C.card); P.felt(0.12);
  P.layer((q) => D.rect(q, box.x0, PH - 1.0, PW, 1.0, 0), band, { depth: 0.6 });                 // 위 띠
  P.draw((q) => {
    const tc = i === 3 ? C.navy : C.cream;
    drawText(q, c.title, 0, PH - 0.5, fit(c.title, w, 0.52), tc);
    drawText(q, c.big, 0, PH - 1.85, fit(c.big, w, 0.95, 900), C.navy, { weight: 900 });
    c.lines.forEach((l, k) => drawText(q, l, 0, PH - 2.8 - k * 0.6, fit(l, w, 0.4, 700), C.text, { weight: 700 }));
    q.setLineDash([0.16, 0.12]); q.strokeStyle = P2.rgba(band, 0.6); q.lineWidth = 0.04;   // 바늘땀 테두리
    q.beginPath(); q.roundRect(box.x0 + 0.22, 0.22, PW - 0.44, PH - 1.42, 0.12); q.stroke(); q.setLineDash([]);
    q.fillStyle = P2.rgba(band, 0.12); for (let x = box.x0 + 0.6; x < box.x1 - 0.4; x += 0.5) for (let y = 0.6; y < 2.4; y += 0.5) D.ell(q, x, y, 0.05, 0.05);
  });
  P.innerShade(C.ink, { alpha: 0.18, blurPx: 8 });
}];
const ICON = {
  clock: (col) => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.navy); D.rect(g, -0.75, 0, 1.5, 0.28, 0.08); D.rect(g, -0.12, 0.2, 0.24, 0.4);
    g.fillStyle = ink(col); D.ell(g, 0, 1.45, 1.05, 1.05);
    g.fillStyle = ink(C.cream); D.ell(g, 0, 1.45, 0.82, 0.82);
    g.fillStyle = ink(C.navy, 'print'); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; D.ell(g, Math.sin(a) * 0.68, 1.45 + Math.cos(a) * 0.68, k % 3 ? 0.035 : 0.07, k % 3 ? 0.035 : 0.07); }
    D.poly(g, [[-0.04, 1.45], [0.04, 1.45], [0.04, 1.95], [-0.04, 1.95]]);                   // 분침(12시)
    D.poly(g, [[0, 1.41], [0, 1.49], [0.42, 1.25], [0.4, 1.2]]);                               // 시침(3시 방향 조금 아래: 15시)
    D.ell(g, 0, 1.45, 0.08, 0.08);
  }, { w: 2.4, h: 2.7, name: 'clock' }),
  bell: (col) => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#5a4632'); D.rect(g, -1.1, 0, 2.2, 0.28, 0.1);
    g.fillStyle = ink(col); const pts = [[-0.95, 0.26]]; for (let k = 0; k <= 16; k++) { const a = Math.PI - k / 16 * Math.PI; pts.push([Math.cos(a) * 0.95, 0.26 + Math.sin(a) * 0.95]); } D.poly(g, pts);
    g.fillStyle = ink(P2.shade(col, -0.25)); D.rect(g, -0.08, 1.15, 0.16, 0.35); D.ell(g, 0, 1.55, 0.16, 0.12);
    g.fillStyle = ink(P2.rgba('#fff6dc', 0.7), 'print'); D.ell(g, -0.42, 0.75, 0.12, 0.28, 0.5);
  }, { w: 2.4, h: 1.9, name: 'bell' }),
  wifi: (col) => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(C.navy); D.rect(g, -0.5, 0, 1.0, 0.2, 0.06); D.rect(g, -0.1, 0.15, 0.2, 0.3); D.rect(g, -1.2, 0.4, 2.4, 1.45, 0.08);
    g.fillStyle = ink('#3a4a66', 'print'); D.rect(g, -1.08, 0.52, 2.16, 1.21, 0.04);
    g.fillStyle = ink(C.accent, 'print'); D.poly(g, [[-0.2, 0.85], [-0.2, 1.4], [0.28, 1.12]]);   // 재생 버튼
    g.fillStyle = ink(col); D.ell(g, 0.95, 2.2, 0.62, 0.62);                                     // 말풍선(화면 위에 겹침)
    g.strokeStyle = ink(C.cream, 'print'); g.lineWidth = 0.09; g.lineCap = 'round';
    for (const r of [0.18, 0.32, 0.46]) { g.beginPath(); g.arc(0.95, 1.95, r, Math.PI * 0.25, Math.PI * 0.75); g.stroke(); }
    g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0.95, 1.98, 0.05, 0.05);
  }, { w: 3.2, h: 3.1, name: 'wifi tv' }),
  car: (col) => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(col, -0.12)); D.poly(g, [[-0.9, 0.95], [-0.55, 1.5], [0.6, 1.5], [1.05, 0.95]]);
    g.fillStyle = ink(col); D.rect(g, -1.45, 0.3, 2.9, 0.75, 0.26);
    g.fillStyle = ink('#cfe0e6', 'print'); D.poly(g, [[-0.68, 1.02], [-0.47, 1.4], [-0.03, 1.4], [-0.03, 1.02]]); D.poly(g, [[0.1, 1.02], [0.1, 1.4], [0.52, 1.4], [0.83, 1.02]]);
    g.fillStyle = ink(C.cream, 'print'); D.rect(g, 1.25, 0.6, 0.18, 0.16, 0.04);
    g.fillStyle = ink(C.ink); D.ell(g, -0.85, 0.3, 0.3, 0.3); D.ell(g, 0.85, 0.3, 0.3, 0.3);
    g.fillStyle = ink('#d8d2c6', 'print'); D.ell(g, -0.85, 0.3, 0.12, 0.12); D.ell(g, 0.85, 0.3, 0.12, 0.12);
  }, { w: 3.2, h: 1.7, name: 'car' }),
};
const plant = () => { const r = P2.rng(5); const pts = P2.fromDrawing((g) => { D.rect(g, -0.5, 0, 1.0, 0.9, 0.12); for (let k = 0; k < 7; k++) { const a = -1.1 + k * 0.37; D.ell(g, Math.sin(a) * 0.75, 1.5 + Math.cos(a) * 0.9, 0.22, 0.6, -a); } D.rect(g, -0.06, 0.8, 0.12, 1.0); }, { w: 3.4, h: 3.2, name: 'plant' });
  return [pts, (P) => { P.fill(C.leaf); P.layer((q) => D.rect(q, -0.5, 0, 1.0, 0.9, 0.12), C.pot, { depth: 0.7 }); P.layer((q) => { for (let k = 0; k < 7; k++) { const a = -1.1 + k * 0.37; P2.fillLeaf(q, Math.sin(a) * 0.62, 1.45 + Math.cos(a) * 0.75, 0.55, Math.PI / 2 - a); } }, P2.shade(C.leaf, 0.2), { depth: 0.5 }); P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 }); }]; };
const namePlate = () => [P2.shape.roundedRect(3.6, 1.0, 0.12), (P) => { P.fill(C.navy); P.draw((q) => drawText(q, DATA.signEnglish, 0, 0.52, fit(DATA.signEnglish, 3.1, 0.42, 900), C.brass, { weight: 900 })); P.innerShade('#000', { alpha: 0.25, blurPx: 6 }); }];

const G = { props: [], panels: [], icons: [] };
DATA.info.forEach((c, i) => {
  const [x, z] = SLOTS[i], yaw = TALL ? 0 : -x * 0.012;               // 바깥 판은 가운데로 살짝 돌아선다
  G.panels.push(H.popup(...panel(c, i), { x, z, yaw, res: 2.2, effects: 1 }));
  G.icons.push(H.popup(...ICON[c.icon](ICON_COL[i]), { x: x - 0.1, z: z + 0.5, yaw, res: 1.6, effects: 1 }));
});
const [px, pz] = TALL ? [-5.4, 8.0] : [-11.0, 4.6], [nx, nz] = TALL ? [3.2, 8.2] : [8.6, 4.8];
G.props.push(H.popup(...plant(), { x: px, z: pz, cross: true, sway: 0.3, res: 1.4 }));
G.props.push(H.popup(...namePlate(), { x: nx, z: nz, yaw: -0.15, res: 1.8, effects: 1 }));

// ---- motion: 소품 → 안내판 → 아이콘 ----------------------------------------------------------------------------------------
H.cue(0.4, () => G.props.forEach((h, k) => H.fold(h, true, k * 0.2)));
H.cue(1.0, () => G.panels.forEach((h, k) => { H.fold(h, true, k * 0.3); H.fold(G.icons[k], true, k * 0.3 + 0.5); }));
H.start();

// ---- 화면 위 글자 ----------------------------------------------------------------------------------------------------------
document.documentElement.lang = DATA.lang;
document.getElementById('t-title').textContent = DATA.infoTitle;
document.getElementById('t-sub').textContent = DATA.hotel + ' · ' + DATA.phone;
{ const bar = document.getElementById('bar');
  for (const { code, label } of SUPPORTED_LANGS) { const a = document.createElement('a'); const q = new URLSearchParams(location.search); q.set('lang', code); a.href = '?' + q; a.textContent = label; if (code === DATA.lang) a.className = 'on'; bar.append(a); }
  const b = document.createElement('button'); b.textContent = DATA.replay; b.onclick = () => { window.__papercraft.restart(); window.__papercraft.resume(); }; bar.append(b); }
