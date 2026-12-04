// 일로와호텔 · 객실 둘러보기 — 종이 인형의 집 단면도 (papercraft 스킬, 섹션 2 시안)
// harness.js 와 lib/ 는 스킬에서 복사한 그대로. 객실 글자·요금은 data/hotel-data.js 의 rooms.
// 결정(사용자, 2026-12-04): 4개 탭(스탠다드 / 디럭스 / 프리미어 / 게이밍), 요금은 '평일 ○○원부터' 한 줄.
//
// PAPER SPEC
// BRIEF    호텔 객실 4종을 천장 없는 단면도로. 참고: 09_illowa-web 객실 사진(개념용) — 회색 포인트 벽과 흰 벽, 흰 침구,
//          베이지 쿠션 헤드보드, 회색 커튼, 짙은 슬레이트 타일 욕실, 흰 욕조(제트 구멍), 레인샤워, 벽걸이 TV, 흰 상판 책상과
//          모니터, 갈색 가죽 팔걸이의자, 작은 흰 탁자, 게이밍룸은 모니터 2대와 나무 스툴. 바닥은 밝은 나무 / 짙은 나무.
//          갤러리 bakery-interior: 뒷벽 두 장의 큰 인쇄 카드 + 접은 상자 가구.
// SUBJECT  탭을 누르면 지금 방이 접히고 카메라가 옆방으로 미끄러져 그 방이 솟는다. 먼저 보이는 것: 침대와 욕실.
// STOCK    cardstock, 섬유 약하게, 뒷면 kraft. 벽은 넓은 카드 두 장(뒤·오른쪽), 앞과 왼쪽은 바닥에 벽 단면만 인쇄.
// PALETTE  평면도 종이 #e8dfcf / 벽선 #6b5d52 / 복도 카펫 #8c8178 / 밝은 나무 #cdb48f / 짙은 나무 #5e4b3f /
//          슬레이트 #575a61 / 침구 #f4f2ee / 헤드보드 #d6c6ad / 커튼 #7f7b7d / 가죽 #6b4632 / ink #2e2019 / 객실별 포인트 벽
// LIGHT    key #ffdcb2 3.0 dir [-0.9, 0.95, 0.15] (왼쪽 위, 카메라 축에서 ~45°), fill 앞 오른쪽, leak #8a5a3c
// LENS     fov 26, pitch 40, dist 38 (세로 46), 카메라 방위 -0.62(앞 왼쪽), 선명한 띠 넓게(0.55), 최대 흐림 12px
// FORMAT   16:9 페이지, 9:16 영상(?capture 는 자동 순회: 방마다 5초)
// GROUND   호텔 층 평면도: 방 칸과 벽선, 문 열림 호, 복도 카펫. 보여 주는 방만 나무 바닥·욕실 타일 인쇄.
// TYPES    벽·헤드보드·커튼·칸막이 card, 침대·책상·욕조 prismFold(납작 지붕), 의자·세면대·변기·샤워·모니터 drawnPiece
// MOTION   방 하나: 벽 → 큰 가구 → 작은 소품 → 이름 깃발. 바꿀 때: 접기 0.5초 → 카메라 1.2초 → 솟기
// SOUND    하네스 기본 종이 소리
// BANNED   천장·창밖 하늘, 광택, 회색 그림자, 실제와 다른 시설(스위트·월풀·75인치 TV 등 샘플 문구)
// QA       time=4 / 9 / 14 / 19 (방 4개), 16:9 · 9:16
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createHarness } from './harness.js';
import { getHotelData, SUPPORTED_LANGS } from './data/hotel-data.js';

const Q = new URLSearchParams(location.search);
const DATA = getHotelData(Q.get('lang') || 'ko');
const CAPTURE = Q.has('capture'), TOUR = CAPTURE || Q.has('tour');   // 캡처·영상은 네 방을 자동으로 돈다
if (CAPTURE) document.body.classList.add('capture');
// 화면 가로세로 비율(캡처는 ?size / ?aspect, 페이지는 창 크기)
const ASPECT = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return w / h; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return w / h; }
  return innerWidth / innerHeight; })();
const TALL = (() => { const sz = Q.get('size'), asp = Q.get('aspect');
  if (sz && /^\d+x\d+$/.test(sz)) { const [w, h] = sz.split('x').map(Number); return h > w; }
  if (asp && /^\d+:\d+$/.test(asp)) { const [w, h] = asp.split(':').map(Number); return h > w; }
  return innerHeight > innerWidth; })();

// ---- 1. palette and text ---------------------------------------------------------------------------------------------
const C = {
  plan: '#e8dfcf', planB: '#e2d8c6', wallLine: '#6b5d52', carpet: '#8c8178', lightWood: '#cdb48f', darkWood: '#5e4b3f',
  slate: '#575a61', grout: '#80838a', linen: '#f4f2ee', headboard: '#d6c6ad', curtain: '#7f7b7d', leather: '#6b4632',
  wood: '#b98a5a', white: '#f3f1ec', black: '#2b2a2e', screen: '#3a4150', ink: '#2e2019', accent: '#c86d51', navy: '#1f2a44',
  cream: '#f6f1e7', glass: '#cfd9dc', chrome: '#a9adb2', mustard: '#d9a441',
};
const D = P2.draw2;
const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR','Microsoft YaHei',sans-serif";
function drawText(g, str, x, y, size, color, { weight = 800 } = {}) {
  g.save(); g.translate(x, y); g.scale(size / 100, -size / 100);
  g.font = `${weight} 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(str, 0, 0); g.restore();
}
const _m = document.createElement('canvas').getContext('2d');
const textW = (str, size, weight = 800) => { _m.font = `${weight} 100px ${FONT}`; return _m.measureText(str).width / 100 * size; };

// ---- 2. layout: 방은 x 로 40 씩 떨어져 한 줄 (그 사이는 평면도 속 다른 방). 방 안 좌표: x -6..6, z -4..4 -----------------
const SP = 40, CW = SP / 3, RX = (i) => i * SP, N = DATA.rooms.length;
const RW = 6, RD = 4, WALL_H = 5;                                    // 반폭, 반깊이, 벽 높이 (사람 키 3.6 = 1.7m)
const BATH = { x0: -RW, x1: -2.4, z0: -RD, z1: 0.2 };               // 욕실: 왼쪽 뒤
const DOOR = { x0: -5.0, x1: -3.2 };                                 // 앞벽 출입문
const START = Math.max(0, DATA.rooms.findIndex((r) => r.id === Q.get('room')));
// 세로 화면: 9:16 기준 33, 그보다 좁은 휴대폰(9:19.5 등)은 방 폭이 들어오게 더 뒤로
const AZIM = -0.62, PITCH = 40, DIST = TALL ? 33 * Math.max(1, 0.5625 / ASPECT) ** 0.6 : 24.5;
const camAt = (i) => [RX(i) + (TALL ? -0.7 : 0.2), 1.6, 0.4];

const H = createHarness({ ground: C.plan, bounds: { x0: -34, x1: RX(N - 1) + 34, z0: -24, z1: 24 }, view: { pitch: PITCH, dist: DIST, target: camAt(START), closer: 1.0 },
  autoOpen: false, roam: true, focus: camAt(START), subject: [RX(START), 0],
  stock: '#f6f3ec',                                                  // 실내: 덜 누런 종이
  light: { keyDir: [-0.9, 0.95, 0.15], key: '#fff0e0', fill: '#eceef2', sky: '#f7f3ec', ground: '#b5aa9a', leak: '#6c564c', shadowExtent: 24, distance: 70 },
  lens: { focusBand: 0.55, ramp: 0.42, maxBlur: 12, greenDesat: 0.1, haze: '#d6cfc4', hazeStart: 40, hazeEnd: 120, tint: [1.0, 0.99, 0.985], saturation: 0.9, aoTint: '#4a3a32', shadowTint: '#2e2622' } });

// ---- 3. the printed ground: 층 평면도 ---------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes, line }) => {
  washes([C.plan, C.planB, C.plan]);
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.fill(); };
  const rect = (x0, z0, x1, z1, col) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], col);
  const featured = (cx) => DATA.rooms.findIndex((_, i) => Math.abs(cx - RX(i)) < 0.5);
  // 복도 카펫(앞)과 맞은편 방 줄
  rect(-40, RD + 0.6, RX(N - 1) + 40, RD + 5.6, C.carpet);
  for (let x = -40; x < RX(N - 1) + 40; x += 1.1) for (let z = RD + 1.1; z < RD + 5.3; z += 1.1) { g.fillStyle = P2.rgba('#a49a90', 0.5);
    g.beginPath(); g.moveTo(X(x), Z(z - 0.3)); g.lineTo(X(x + 0.3), Z(z)); g.lineTo(X(x), Z(z + 0.3)); g.lineTo(X(x - 0.3), Z(z)); g.closePath(); g.fill(); }
  for (let k = -3; k <= 3 * (N - 1) + 3; k++) {
    const cx = k * CW, fi = featured(cx), room = DATA.rooms[fi];
    for (const [zc, flip] of [[0, 1], [-(2 * RD + 1.2), -1], [2 * RD + 6.8, -1]]) {   // 이 줄, 뒷줄, 복도 건너 줄
      const own = fi >= 0 && zc === 0;
      // 바닥
      if (own) {
        const base = room.floor === 'dark' ? C.darkWood : C.lightWood;
        rect(cx - RW, zc - RD, cx + RW, zc + RD, base);
        for (let z = zc - RD; z < zc + RD; z += 0.62) {                // 마루: 줄마다 이음매가 어긋난 널빤지
          line([[cx - RW, z], [cx + RW, z]], 0.035, P2.rgba(P2.shade(base, -0.35), 0.6));
          for (let x = cx - RW + rnd() * 3; x < cx + RW; x += 2.4 + rnd() * 1.6) line([[x, z], [x, z + 0.62]], 0.035, P2.rgba(P2.shade(base, -0.35), 0.55));
          g.fillStyle = P2.rgba(rnd() < 0.5 ? P2.shade(base, 0.1) : P2.shade(base, -0.08), 0.45); g.fillRect(X(cx - RW), Z(z + 0.08), 2 * RW * ppu, 0.46 * ppu);
        }
        rect(cx + BATH.x0, zc + BATH.z0, cx + BATH.x1, zc + BATH.z1, C.slate);   // 욕실 타일
        for (let x = BATH.x0 + 0.9; x < BATH.x1; x += 0.9) line([[cx + x, zc + BATH.z0], [cx + x, zc + BATH.z1]], 0.04, C.grout);
        for (let z = BATH.z0 + 0.9; z < BATH.z1; z += 0.9) line([[cx + BATH.x0, zc + z], [cx + BATH.x1, zc + z]], 0.04, C.grout);
        rect(cx + DOOR.x0 - 0.2, zc + RD - 1.1, cx + DOOR.x1 + 0.2, zc + RD, P2.shade(C.slate, 0.25));   // 현관 신발 자리
      } else {
        rect(cx - RW, zc - RD, cx + RW, zc + RD, '#ddd1bd');
        for (let z = zc - RD + 0.62; z < zc + RD; z += 0.62) line([[cx - RW, z], [cx + RW, z]], 0.03, P2.rgba('#b9aa92', 0.5));
        rect(cx + BATH.x0 * flip, zc + BATH.z0 * flip, cx + BATH.x1 * flip, zc + BATH.z1 * flip, '#c9c3ba');
      }
      // 벽 단면(평면도의 굵은 선): 앞벽은 문 자리를 비운다
      const t = 0.33, wl = C.wallLine;
      rect(cx - RW - t, zc - RD - t, cx + RW + t, zc - RD, wl); rect(cx - RW - t, zc - RD, cx - RW, zc + RD + t, wl); rect(cx + RW, zc - RD, cx + RW + t, zc + RD + t, wl);
      const dz = flip > 0 ? zc + RD : zc - RD - t, d0 = DOOR.x0 * flip, d1 = DOOR.x1 * flip, [da, db] = [Math.min(d0, d1), Math.max(d0, d1)];
      if (flip > 0) { rect(cx - RW - t, dz, cx + da, dz + t, wl); rect(cx + db, dz, cx + RW + t, dz + t, wl); }
      else rect(cx - RW - t, zc + RD, cx + RW + t, zc + RD + t, wl);
      // 욕실 칸막이 선
      rect(cx + BATH.x1 * flip - 0.06, zc + BATH.z0 * flip, cx + BATH.x1 * flip + 0.06, zc + BATH.z1 * flip, P2.rgba(wl, 0.7));
      // 문 열림 호
      if (flip > 0) { g.strokeStyle = P2.rgba(wl, 0.6); g.lineWidth = 0.05 * ppu; g.beginPath(); g.arc(X(cx + da), Z(dz), (db - da) * ppu, -Math.PI / 2, 0); g.stroke();
        line([[cx + da, dz], [cx + da, dz - (db - da)]], 0.07, P2.rgba(wl, 0.75)); }
    }
  }
});

// ---- 4. the pieces ---------------------------------------------------------------------------------------------------
let seedN = 900;
const room = (i) => DATA.rooms[i];
const card = (i, list, [pts, paint], x, z, yaw = 0, o = {}) => { const h = H.popup(pts, paint, { x: RX(i) + x, z, yaw, res: 1.3, ...o }); list.push(h); return h; };
const box = (i, list, { w, d, h, paints, x, z, yaw = 0 }) => {
  const node = prismFold([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], { h, roof: 'flat', center: true, paper: H.paper, seed: seedN++, paints, print: { pxPerUnit: 56, effects: 1 } });
  const hd = H.popup(null, null, { node, height: h, x: RX(i) + x, z, yaw }); list.push(hd); return { hd, top: node.userData.top };
};
const shade = (P, a = 0.25) => P.innerShade(C.ink, { alpha: a, blurPx: 8 });

// 4.1 벽: 뒷벽(포인트 색, 커튼 창, 책상 위 TV, 에어컨, 욕실 타일) · 오른쪽 벽(헤드보드 쪽, 액자, 스위치)
const backWall = (r) => [P2.shape.rect(2 * RW, WALL_H), (P) => {
  const { g } = P;
  P.fill('#e9e6e1'); P.felt(0.12);
  P.layer((q) => D.rect(q, -2.4, 0, 8.4, WALL_H, 0), r.wall, { depth: 0.4 });                    // 포인트 벽(침실 쪽)
  P.layer((q) => D.rect(q, 2.3, 1.2, 3.4, 3.2, 0.03), '#eef3f4', { depth: 0.4 });                 // 창(커튼 뒤)
  P.draw((q) => { q.fillStyle = P2.rgba('#ffffff', 0.5); for (let x = 2.5; x < 5.6; x += 0.5) D.rect(q, x, 1.25, 0.06, 3.1); });
  P.layer((q) => D.rect(q, BATH.x0, 0, BATH.x1 - BATH.x0, WALL_H, 0), C.slate, { depth: 0.5 });   // 욕실 슬레이트 벽
  P.draw((q) => { q.strokeStyle = C.grout; q.lineWidth = 0.035; for (let y = 0.9; y < WALL_H; y += 0.9) { q.beginPath(); q.moveTo(BATH.x0, y); q.lineTo(BATH.x1, y); q.stroke(); }
    for (let x = BATH.x0 + 0.9; x < BATH.x1; x += 0.9) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, WALL_H); q.stroke(); } });
  P.layer((q) => { D.rect(q, -4.6, 3.6, 1.0, 0.12, 0.03); D.rect(q, -4.45, 3.1, 0.7, 0.5, 0.06); }, '#e8e6e2', { depth: 0.5 });   // 수건 선반
  const tvW = r.pcs > 1 ? 2.4 : 2.0;                                                                 // 벽걸이 TV(책상 위)
  P.layer((q) => D.rect(q, -0.55 - tvW / 2, 2.55, tvW, tvW * 0.56, 0.04), C.black, { depth: 0.7 });
  P.draw((q) => { q.fillStyle = C.screen; D.rect(q, -0.55 - tvW / 2 + 0.08, 2.63, tvW - 0.16, tvW * 0.56 - 0.16, 0.02); });
  P.layer((q) => { D.rect(q, 0.4, 4.15, 1.6, 0.5, 0.08); }, '#f4f3f0', { depth: 0.6 });            // 벽걸이 에어컨
  P.draw((q) => { q.fillStyle = P2.rgba('#9a9a9a', 0.6); D.rect(q, 0.5, 4.2, 1.4, 0.05); });
  P.layer((q) => D.rect(q, BATH.x1, 0, RW - BATH.x1, 0.16, 0), '#3e3a37', { depth: 0.3 });   // 걸레받이
  shade(P, 0.18);
}];
const rightWall = (r) => [P2.shape.rect(2 * RD, WALL_H), (P) => {                                // 인쇄 왼쪽 = 뒤, 오른쪽 = 앞
  P.fill('#ecebe8'); P.felt(0.12);
  P.layer((q) => { D.rect(q, 1.6, 2.6, 1.5, 1.1, 0.03); }, '#c9b79a', { depth: 0.6 });               // 액자
  P.draw((q) => { q.fillStyle = P2.rgba(r.wall, 0.9); D.rect(q, 1.75, 2.75, 1.2, 0.8, 0.02); q.fillStyle = P2.rgba(C.cream, 0.8); D.ell(q, 2.35, 3.15, 0.22, 0.22); });
  P.layer((q) => { D.rect(q, 3.1, 1.55, 0.22, 0.3, 0.03); D.rect(q, -3.3, 1.55, 0.22, 0.3, 0.03); }, '#f6f5f2', { depth: 0.4 });   // 스위치
  P.layer((q) => D.rect(q, -RD, 0, 2 * RD, 0.16, 0), '#3e3a37', { depth: 0.3 });
  shade(P, 0.18);
}];
const headboard = () => [P2.shape.roundedRect(3.8, 2.7, 0.18), (P) => {
  P.gradient(P2.shade(C.headboard, 0.06), P2.shade(C.headboard, -0.08), 0.5); P.felt(0.12);
  P.layer((q) => { for (let x = -1.6; x <= 1.6; x += 0.64) D.rect(q, x - 0.27, 0.25, 0.54, 2.2, 0.2); }, P2.shade(C.headboard, 0.08), { depth: 0.6 });
  shade(P, 0.3);
}];
const curtain = () => [P2.roughen(P2.shape.rect(3.9, 4.6), P2.rng(7), { amp: 0.04 }), (P) => {
  const { box } = P;
  P.fill(C.curtain); P.felt(0.12);
  P.layer((q) => { for (let x = box.x0 + 0.15; x < box.x1; x += 0.5) D.rect(q, x, 0, 0.2, box.h - 0.2, 0.08); }, P2.shade(C.curtain, 0.12), { depth: 0.4 });
  P.layer((q) => D.rect(q, box.x0, box.h - 0.18, box.w, 0.18, 0), '#4a4648', { depth: 0.5 });
  shade(P, 0.3);
}];
const partition = (w) => [P2.shape.rect(w, 1.5), (P) => {                                       // 낮은 반투명 유리 칸막이
  const { box } = P;
  P.fill(C.glass); P.felt(0.12);
  P.draw((q) => { q.fillStyle = P2.rgba('#ffffff', 0.55); for (let y = 0.25; y < 1.3; y += 0.22) D.rect(q, box.x0, y, box.w, 0.08); });
  P.layer((q) => { D.rect(q, box.x0, box.h - 0.1, box.w, 0.1, 0); D.rect(q, box.x0, 0, 0.08, box.h); D.rect(q, box.x1 - 0.08, 0, 0.08, box.h); }, C.chrome, { depth: 0.4 });
}];

// 4.2 가구: 침대·책상·욕조는 접은 상자, 나머지는 그린 카드
const bedPaints = () => {
  const side = (P) => { const { box } = P; P.fill(C.linen); P.felt(0.12);
    P.layer((q) => D.rect(q, box.x0, 0, box.w, 0.34, 0), '#5d5650', { depth: 0.6 });
    P.draw((q) => { q.strokeStyle = P2.rgba('#c9c4bc', 0.6); q.lineWidth = 0.05; for (let x = box.x0 + 0.5; x < box.x1; x += 0.7) { q.beginPath(); q.moveTo(x, 0.4); q.quadraticCurveTo(x + 0.15, 0.75, x + 0.05, box.h); q.stroke(); } });
    shade(P, 0.22); };
  const top = (P) => { const { box } = P; P.fill(C.linen); P.felt(0.12);
    P.layer((q) => { D.rect(q, box.x1 - 1.35, box.y0 + 0.2, 1.1, box.h / 2 - 0.3, 0.25); D.rect(q, box.x1 - 1.35, box.y0 + box.h / 2 + 0.1, 1.1, box.h / 2 - 0.3, 0.25); }, '#fbfaf7', { depth: 0.9 });   // 베개
    P.layer((q) => D.rect(q, box.x1 - 1.75, box.y0, 0.22, box.h, 0), '#e6e2dc', { depth: 0.5 });   // 이불 접힌 선
    P.layer((q) => D.rect(q, box.x0 + 0.45, box.y0, 0.6, box.h, 0), '#8f8a85', { depth: 0.6 });     // 베드 러너
    shade(P, 0.15); };
  return { wall: [side, side, side, side], roof: top };
};
const deskPaints = (r) => {
  const body = r.pcs > 1 ? C.black : '#4a4542';
  const front = (P) => { const { box } = P; P.fill(body); P.felt(0.12);
    P.layer((q) => D.rect(q, box.x0, box.h - 0.16, box.w, 0.16, 0), '#efece6', { depth: 0.5 });
    P.layer((q) => D.rect(q, box.x1 - 0.95, 0.1, 0.8, 0.95, 0.04), '#f2f1ee', { depth: 0.6 });     // 미니 냉장고
    P.layer((q) => { for (let k = 0; k < r.pcs; k++) D.rect(q, box.x0 + 0.2 + k * 0.7, 0.1, 0.5, 1.0, 0.04); }, '#1b1b1f', { depth: 0.6 });   // PC 본체
    P.draw((q) => { q.fillStyle = r.pcs > 1 ? '#e0445a' : '#6fb8d8'; for (let k = 0; k < r.pcs; k++) D.rect(q, box.x0 + 0.3 + k * 0.7, 0.85, 0.3, 0.05); });
    shade(P, 0.2); };
  const side = (P) => { const { box } = P; P.fill(body); P.layer((q) => D.rect(q, box.x0, box.h - 0.16, box.w, 0.16, 0), '#efece6', { depth: 0.5 }); };
  const top = (P) => { const { box } = P; P.fill('#efece6'); P.felt(0.12);
    P.layer((q) => { for (let k = 0; k < r.pcs; k++) { const cx = r.pcs > 1 ? box.x0 + box.w * (0.3 + k * 0.4) : box.x0 + box.w * 0.42; D.rect(q, cx - 0.5, box.y0 + 0.25, 1.0, 0.3, 0.05); D.ell(q, cx + 0.75, box.y0 + 0.4, 0.09, 0.13); } }, '#2d2c30', { depth: 0.6 });
    if (r.pcs === 1) P.layer((q) => { D.ell(q, box.x1 - 0.45, box.y0 + 0.55, 0.22, 0.22); }, '#d8d6d2', { depth: 0.8 });   // 전기포트
    shade(P, 0.12); };
  return { wall: [front, side, side, side], roof: top };
};
const tubPaints = () => {
  const side = (P) => { P.gradient('#f7f7f5', '#e4e5e3', 0.5); P.felt(0.12); shade(P, 0.2); };
  const top = (P) => { const { box } = P; P.fill('#f6f6f4');
    P.layer((q) => D.rect(q, box.x0 + 0.22, box.y0 + 0.2, box.w - 0.44, box.h - 0.4, 0.45), '#dfe6e8', { depth: 0.8, shadow: 1.2 });
    P.draw((q) => { q.fillStyle = '#3c4045'; for (const [u, v] of [[0.3, 0.35], [0.45, 0.6], [0.6, 0.35], [0.72, 0.62], [0.38, 0.45], [0.55, 0.52]]) D.ell(q, box.x0 + box.w * u, box.y0 + box.h * v, 0.05, 0.05);
      q.fillStyle = C.chrome; D.rect(q, box.x0 + 0.06, box.y0 + box.h * 0.4, 0.12, 0.2, 0.03); });
    shade(P, 0.12); };
  return { wall: [side, side, side, side], roof: top };
};
const armchair = (col) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(col, -0.15)); D.rect(g, -0.75, 0.8, 1.5, 1.25, 0.25);               // 등받이
  g.fillStyle = ink(col); D.rect(g, -0.7, 0.62, 1.4, 0.42, 0.14);                                 // 방석
  g.fillStyle = ink(C.wood); D.rect(g, -0.85, 0.95, 0.2, 0.16, 0.04); D.rect(g, 0.65, 0.95, 0.2, 0.16, 0.04); D.rect(g, -0.8, 0, 0.13, 1.05); D.rect(g, 0.67, 0, 0.13, 1.05);
}, { w: 1.9, h: 2.2, name: 'armchair' });
const stool = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.wood); D.rect(g, -0.55, 1.05, 1.1, 0.22, 0.06); D.rect(g, -0.5, 0, 0.12, 1.1); D.rect(g, 0.38, 0, 0.12, 1.1);
  g.fillStyle = ink(P2.shade(C.wood, -0.2)); D.rect(g, -0.45, 0.45, 0.9, 0.08);
}, { w: 1.3, h: 1.4, name: 'stool' });
const teaTable = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3e3a37'); D.rect(g, -0.55, 0, 0.12, 1.25); D.rect(g, 0.43, 0, 0.12, 1.25);
  g.fillStyle = ink('#f2efe9'); D.rect(g, -0.75, 1.2, 1.5, 0.18, 0.04);
  g.fillStyle = ink('#2d2c30', 'print'); D.rect(g, -0.15, 1.38, 0.35, 0.12, 0.03);
}, { w: 1.7, h: 1.6, name: 'tea table' });
const monitor = (w = 1.25) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#232227'); D.rect(g, -0.32, 0, 0.64, 0.08, 0.03); D.rect(g, -0.06, 0, 0.12, 0.45);
  g.fillStyle = ink('#18171b'); D.rect(g, -w / 2, 0.38, w, w * 0.6, 0.04);
  g.fillStyle = ink(C.screen, 'print'); D.rect(g, -w / 2 + 0.06, 0.44, w - 0.12, w * 0.6 - 0.12, 0.02);
}, { w: w + 0.2, h: w * 0.6 + 0.6, name: 'monitor', finish: false });
const showerSet = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.chrome); D.rect(g, -0.05, 0, 0.1, 4.4); D.rect(g, -0.05, 4.3, 0.75, 0.1); D.rect(g, 0.3, 4.05, 0.75, 0.3, 0.04);   // 레인샤워(바닥부터 이어진 관)
  D.rect(g, -0.25, 1.9, 0.5, 0.18, 0.04);                                                             // 수전
  g.fillStyle = ink('#3a3a3f'); D.rect(g, -0.6, 2.5, 1.2, 0.08);                                     // 선반
  g.fillStyle = ink('#f4f3f0'); for (const x of [-0.45, -0.15, 0.15]) D.rect(g, x - 0.1, 2.58, 0.2, 0.5, 0.06);   // 어메니티 병
  g.fillStyle = ink('#c2483a', 'print'); for (const x of [-0.45, -0.15, 0.15]) D.rect(g, x - 0.1, 2.75, 0.2, 0.06);
}, { w: 2.4, h: 4.6, name: 'shower' });
const sink = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#f3f3f1'); D.rect(g, -0.18, 0, 0.36, 1.5, 0.05); D.ell(g, 0, 1.62, 0.62, 0.24);
  g.fillStyle = ink(C.chrome); D.rect(g, 0.05, 1.8, 0.08, 0.45, 0.03); D.rect(g, -0.15, 2.17, 0.3, 0.08, 0.03);
}, { w: 1.3, h: 2.4, name: 'sink' });
const toilet = () => P2.drawnPiece((g, ink) => {                    // 옆에서 본 비데 변기: 뒤 물탱크, 앞으로 둥근 변기
  g.fillStyle = ink('#f4f4f2'); D.rect(g, -0.7, 0.55, 0.42, 0.95, 0.08);                             // 물탱크
  D.rect(g, -0.55, 0, 0.6, 0.5, 0.1); D.ell(g, 0.05, 0.5, 0.62, 0.2);                                  // 받침과 변기
  g.fillStyle = ink('#dcdedf'); D.rect(g, -0.5, 0.66, 1.15, 0.1, 0.05);                              // 시트
  g.fillStyle = ink('#9aa0a6', 'print'); D.rect(g, -0.62, 1.32, 0.26, 0.08, 0.03);
}, { w: 1.6, h: 1.6, name: 'toilet' });
const massageChair = () => P2.drawnPiece((g, ink) => {               // 안마의자: 둥근 껍데기, 머리 쿠션, 롤러 줄, 발받침
  g.fillStyle = ink('#5a4a40'); D.rect(g, -0.85, 0.55, 1.7, 2.6, 0.6);
  g.fillStyle = ink('#d9c8ae'); D.rect(g, -0.6, 0.8, 1.2, 2.05, 0.42);
  g.fillStyle = ink('#efe4d0'); D.rect(g, -0.42, 2.35, 0.84, 0.42, 0.2);                              // 머리 쿠션
  g.fillStyle = ink('#b8a68b', 'print'); for (let y = 1.0; y < 2.25; y += 0.24) D.rect(g, -0.45, y, 0.9, 0.07, 0.03);   // 롤러 줄
  g.fillStyle = ink('#5a4a40'); D.rect(g, -1.0, 0.7, 0.4, 1.2, 0.18); D.rect(g, 0.6, 0.7, 0.4, 1.2, 0.18);   // 팔걸이
  D.rect(g, -0.5, 0, 1.0, 0.75, 0.2);                                                                 // 발받침
  g.fillStyle = ink(C.mustard, 'print'); D.rect(g, 0.68, 1.55, 0.24, 0.12, 0.03);
}, { w: 2.2, h: 3.4, name: 'massage chair' });
const suitcase = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#3b3f46'); D.rect(g, -0.18, 1.5, 0.36, 0.55, 0.06);
  g.fillStyle = ink(C.accent); D.rect(g, -0.5, 0.12, 1.0, 1.45, 0.14);
  g.fillStyle = ink(P2.shade(C.accent, -0.2), 'print'); for (const x of [-0.25, 0, 0.25]) D.rect(g, x - 0.03, 0.2, 0.06, 1.3);
  g.fillStyle = ink('#2b2a2e'); D.ell(g, -0.32, 0.08, 0.09, 0.09); D.ell(g, 0.32, 0.08, 0.09, 0.09);
}, { w: 1.2, h: 2.1, name: 'suitcase' });
// 이름 깃발: 객실 이름 + 요금 한 줄
const nameFlag = (r) => {
  const size = 0.85, tw = Math.max(textW(r.name, size), textW(r.price, size * 0.52, 700)), bw = tw + 1.1, bh = size * 2.25, pole = 2.6;
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#7a5236'); D.rect(g, -0.1, 0, 0.2, pole + 0.4);
    g.fillStyle = ink(P2.shade(C.navy, 0.25)); D.rect(g, -bw / 2 + 0.14, pole - 0.14, bw, bh, 0.28);
    g.fillStyle = ink(C.navy); D.rect(g, -bw / 2, pole, bw, bh, 0.28);
    drawText(g, r.name, 0, pole + bh - size * 0.85, size, ink(C.cream, 'print'));
    drawText(g, r.price, 0, pole + size * 0.55, size * 0.52, ink('#f1cf6a', 'print'), { weight: 700 });
  }, { w: bw + 0.7, h: pole + bh + 0.3, name: 'flag', finish: false });
};

// 4.3 방 하나: 솟는 순서대로 묶음
const ROOMS = DATA.rooms.map((r, i) => {
  const L = { walls: [], big: [], small: [], flag: [] };
  card(i, L.walls, backWall(r), 0, -RD, 0, { res: 1.1 });
  card(i, L.walls, rightWall(r), RW, 0, -Math.PI / 2, { res: 1.1 });
  // 욕실
  card(i, L.big, partition(BATH.z1 - BATH.z0), BATH.x1, (BATH.z0 + BATH.z1) / 2, -Math.PI / 2);
  card(i, L.big, partition(BATH.x1 - BATH.x0 - 1.3), (BATH.x0 + BATH.x1) / 2 + 0.65, BATH.z1, 0);
  if (r.bath === 'tub') box(i, L.big, { w: 3.3, d: 1.6, h: 1.05, paints: tubPaints(), x: -4.25, z: -3.15 });
  card(i, L.small, showerSet(), r.bath === 'tub' ? -5.3 : -4.4, -3.85, 0);
  card(i, L.small, sink(), -3.1, -1.0, AZIM + 0.25);
  card(i, L.small, toilet(), -5.1, -0.8, AZIM + 0.35);
  // 침실: 머리를 오른쪽 벽에 둔 침대, 헤드보드, 커튼
  card(i, L.walls, curtain(), 4.0, -3.82, 0);
  card(i, L.big, headboard(), RW - 0.1, -1.8, -Math.PI / 2);
  box(i, L.big, { w: 4.4, d: 3.3, h: 1.1, paints: bedPaints(), x: RW - 2.35, z: -1.8 });
  // 책상(뒷벽), 모니터, 의자
  const dw = r.pcs > 1 ? 3.4 : 2.9, desk = box(i, L.big, { w: dw, d: 1.2, h: 1.6, paints: deskPaints(r), x: -0.55, z: -RD + 0.65 });
  for (let k = 0; k < r.pcs; k++) { const x = r.pcs > 1 ? -dw / 2 + dw * (0.3 + k * 0.4) : -0.15; L.small.push(H.popup(...monitor(r.pcs > 1 ? 1.05 : 1.25), { parent: desk.top, x, z: -0.25, yaw: 0, order: 50 + k, res: 1.3 })); }
  if (r.pcs > 1) { card(i, L.small, stool(), -1.4, -2.15, AZIM + 0.2); card(i, L.small, stool(), 0.3, -2.15, AZIM + 0.1); }
  else card(i, L.small, armchair(C.leather), -0.3, -2.0, AZIM + 0.3);
  // 앞쪽: 탁자와 의자 두 개, 프리미어는 안마의자, 현관 옆 여행 가방
  card(i, L.small, armchair(r.id === 'premier' ? '#8a8580' : C.leather), 1.5, 1.3, AZIM + 0.35);
  card(i, L.small, armchair(r.id === 'premier' ? '#8a8580' : C.leather), 4.3, 1.1, AZIM - 0.05);
  card(i, L.small, teaTable(), 2.9, 2.0, AZIM + 0.15);
  if (r.massage) card(i, L.small, massageChair(), -0.7, 1.2, AZIM + 0.25);
  card(i, L.small, suitcase(), -2.4, 2.9, AZIM + 0.1);
  card(i, L.flag, nameFlag(r), TALL ? -3.6 : 4.6, RD + (TALL ? 1.2 : 1.6), AZIM + 0.35, { res: 2 });   // 복도: 가로는 방 앞 오른쪽, 세로는 가운데
  H.spots[r.id] = [RX(i), 0];
  return L;
});

// ---- 5. 방 바꾸기: 접기 → 카메라 미끄러짐 → 솟기 (자동 순회와 탭이 같은 함수를 쓴다) -------------------------------------
const raise = (i) => { const L = ROOMS[i]; L.walls.forEach((h, k) => H.fold(h, true, k * 0.12)); L.big.forEach((h, k) => H.fold(h, true, 0.35 + k * 0.1));
  L.small.forEach((h, k) => H.fold(h, true, 0.8 + k * 0.06)); L.flag.forEach((h) => H.fold(h, true, 1.5)); };
const lower = (i) => { const L = ROOMS[i]; [...L.flag, ...L.small].forEach((h, k) => H.fold(h, false, k * 0.02)); [...L.big, ...L.walls].forEach((h, k) => H.fold(h, false, 0.2 + k * 0.04)); };
const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const STAY = 5, GLIDE = 1.2;                                         // 자동 순회: 방마다 5초, 미끄러짐 1.2초
let cur = START, glide = null, now = 0;                              // glide = { from, to, t0 }
function goRoom(i, at = now) {
  if (i === cur && !glide) return;
  lower(cur); glide = { from: cur, to: i, t0: at + 0.45 }; cur = i; showCard();
}
H.cue(0.4, () => raise(START));
if (TOUR) for (let k = 1; k < N; k++) { const t = k * STAY; H.cue(t - GLIDE - 0.5, (time) => goRoom((START + k) % N, time)); }
H.onRestart(() => { cur = START; glide = null; showCard(); });
H.setCameraController((time, dt, ctx) => {
  now = time;
  let x = camAt(cur)[0];
  if (glide) {
    const u = smooth((time - glide.t0) / GLIDE);
    x = camAt(glide.from)[0] + (camAt(glide.to)[0] - camAt(glide.from)[0]) * u;
    if (time >= glide.t0 + GLIDE - 0.15) { raise(glide.to); glide = null; }
  }
  const tgt = [x, camAt(0)[1], camAt(0)[2]];
  ctx.target.set(...tgt);
  ctx.camera.position.set(...polarCameraPos({ target: tgt, azim: AZIM, pitchDeg: PITCH, dist: DIST, time, drift: 0.12 }));
  ctx.camera.lookAt(ctx.target);
  ctx.fitShadow(ctx.lights, ctx.target);
});
H.start();

// ---- 6. 화면 위 종이 카드: 탭, 객실 정보, 언어, 다시 보기 ------------------------------------------------------------------
document.documentElement.lang = DATA.lang;
document.getElementById('t-title').textContent = DATA.roomsTitle;
const tabs = document.getElementById('tabs');
DATA.rooms.forEach((r, i) => { const b = document.createElement('button'); b.textContent = r.name; b.onclick = () => goRoom(i); tabs.append(b); });
function showCard() {
  const r = DATA.rooms[cur];
  [...tabs.children].forEach((b, i) => b.classList.toggle('on', i === cur));
  document.getElementById('r-name').textContent = r.name;
  document.getElementById('r-sub').textContent = r.sub;
  document.getElementById('r-price').textContent = r.price;
  document.getElementById('r-checkin').textContent = DATA.checkin;
  document.getElementById('r-note').textContent = DATA.roomsNote;
  for (const a of document.querySelectorAll('#bar a')) { const q = new URLSearchParams(location.search); q.set('lang', a.dataset.lang); q.set('room', r.id); a.href = '?' + q; }   // 언어를 바꿔도 보던 방 그대로
  const ul = document.getElementById('r-feats'); ul.replaceChildren(...r.features.map((f) => { const li = document.createElement('li'); li.textContent = f; return li; }));
}
showCard();
{ const bar = document.getElementById('bar');
  for (const { code, label } of SUPPORTED_LANGS) { const a = document.createElement('a'); a.dataset.lang = code; a.textContent = label; if (code === DATA.lang) a.className = 'on'; bar.append(a); }
  const b = document.createElement('button'); b.textContent = DATA.replay; b.onclick = () => { window.__papercraft.restart(); window.__papercraft.resume(); }; bar.append(b); showCard(); }
