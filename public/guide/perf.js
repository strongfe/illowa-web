// perf.js — 휴대폰 속도 확인용 표시. 주소에 ?fps 를 붙였을 때만 화면 왼쪽 아래에 뜬다.
// 준비 시간(장면을 다 만드는 데 걸린 시간)과 최근 2초의 초당 프레임, 화면 크기·픽셀 배율을 보여 준다.
// 프레임은 화면 갱신(requestAnimationFrame)으로 세고, 글자는 0.5초마다 타이머로 고친다(갱신이 멈춘 탭에서도 보이게).
if (new URLSearchParams(location.search).has('fps')) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:4px;transform:translateX(-50%);z-index:20;white-space:nowrap;padding:4px 8px;border-radius:4px;background:rgba(31,42,68,.85);color:#fff6e4;font:12px/1.4 monospace;pointer-events:none';
  document.body.append(box);
  const t0 = performance.now(); let frames = 0, last = performance.now(), fps = 0, ready = null;
  const count = (now) => { frames++; if (now - last >= 2000) { fps = frames * 1000 / (now - last); frames = 0; last = now; } requestAnimationFrame(count); };
  requestAnimationFrame(count);
  const show = () => {
    const pc = window.__papercraft;
    if (pc && pc.ready && ready === null) ready = pc.buildMs ?? performance.now() - t0;   // 하네스가 잰 장면 준비 시간
    box.textContent = `준비 ${ready === null ? '…' : (ready / 1000).toFixed(1) + 's'} · ${fps ? fps.toFixed(0) : '…'} fps · ${innerWidth}×${innerHeight} @${devicePixelRatio}x`;
  };
  show(); setInterval(show, 500);
}
