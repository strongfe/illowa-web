// nav.js — 네 섹션(오시는 길 · 객실 · 이용 안내 · 예약·문의)을 잇는 종이 탭 줄. 네 페이지가 같이 쓴다.
// 넓은 화면: 왼쪽 아래 작은 탭. 휴대폰(폭 640px 이하): 화면 맨 아래 꽉 찬 탭 줄, 높이는 CSS 변수 --navh 로 알려
// 각 페이지가 아래쪽 버튼·카드를 그만큼 올린다. 언어(?lang)는 그대로 넘긴다. 캡처(?capture) 때는 .ui 라 숨는다.
import { getHotelData } from './data/hotel-data.js';

const Q = new URLSearchParams(location.search);
const DATA = getHotelData(Q.get('lang') || 'ko');
const PAGES = [['index.html', 'map'], ['rooms.html', 'rooms'], ['info.html', 'info'], ['contact.html', 'contact']];
const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

const style = document.createElement('style');
style.textContent = `
  :root { --navh: 0px; }
  .pnav { position: fixed; left: 16px; bottom: 16px; z-index: 11; display: flex; gap: 4px; padding: 5px; background: #f6f1e7; border-radius: 7px;
          font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Microsoft YaHei', sans-serif;
          box-shadow: 0 0 0 1px #6b4a34 inset, 0 1px 0 #fffaf0 inset, 3px 5px 0 rgba(40, 25, 20, .3); }
  .pnav a { padding: 7px 11px; border-radius: 4px; font-size: 13px; font-weight: 700; color: #2e2019; text-decoration: none; white-space: nowrap; }
  .pnav a:hover { background: #ece3d2; }
  .pnav a.on { background: #1f2a44; color: #fff6e4; }
  .pnav .n { display: inline-block; min-width: 1.1em; margin-right: 5px; color: #c86d51; font-weight: 900; }
  .pnav a.on .n { color: #f1cf6a; }
  @media (max-width: 640px) {
    :root { --navh: 56px; }
    .pnav { left: 0; right: 0; bottom: 0; height: 56px; box-sizing: border-box; gap: 0; padding: 6px 6px calc(6px + env(safe-area-inset-bottom)); border-radius: 0;
            box-shadow: 0 -1px 0 #6b4a34, 0 -3px 0 rgba(40, 25, 20, .18); }
    .pnav a { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2px 2px; font-size: 12px; line-height: 1.15; text-align: center; white-space: normal; }
    .pnav .n { margin: 0 0 1px; font-size: 11px; }
  }
  .capture .pnav { display: none; }`;
document.head.append(style);

const nav = document.createElement('nav');
nav.className = 'ui pnav';
nav.setAttribute('aria-label', 'sections');
PAGES.forEach(([file, key], i) => {
  const a = document.createElement('a');
  const q = new URLSearchParams(); if (DATA.lang !== 'ko') q.set('lang', DATA.lang);
  a.href = file + (q.toString() ? '?' + q : '');
  a.innerHTML = `<span class="n">${i + 1}</span>`; a.append(DATA.nav[key]);
  if (file === here || (here === '' && i === 0)) { a.className = 'on'; a.setAttribute('aria-current', 'page'); }
  nav.append(a);
});
document.body.append(nav);
