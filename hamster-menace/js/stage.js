// Khung chơi: đo đúng phần màn hình đang thấy, và luôn nằm ngang trên điện thoại.
// Cầm dọc (hoặc khóa xoay) thì cả khung tự xoay 90 độ, nên mọi tọa độ phải qua pt()/rectOf().
const app = document.getElementById('app'), probe = document.getElementById('probe');
const Stage = { w: 0, h: 0, W: 0, H: 0, u: 1, rot: false, phone: false, touch: matchMedia('(pointer:coarse)').matches, on: [] };
function fitStage(force) {
  const W = probe.clientWidth || innerWidth, H = probe.clientHeight || innerHeight; if (!W || !H || (!force && W === Stage.W && H === Stage.H)) return;
  const rot = Stage.touch && H > W, w = rot ? H : W, h = rot ? W : H, c = document.documentElement.classList, s = app.style, phone = Stage.touch && h < 560;
  Object.assign(Stage, { W, H, w, h, rot, phone, u: Math.min(1.15, Math.max(.7, Math.min(h / 380, w / 760))) });
  s.width = w + 'px'; s.height = h + 'px'; s.transform = rot ? `translateX(${W}px) rotate(90deg)` : ''; s.setProperty('--vw', w / 100 + 'px'); s.setProperty('--vh', h / 100 + 'px'); s.setProperty('--u', Stage.u + 'px');
  c.toggle('rot', rot); c.toggle('phone', phone); for (const n of [1040, 860, 640]) c.toggle('w' + n, !phone && w <= n); c.toggle('h480', !phone && h <= 480); c.toggle('m760', w >= 760);
  for (const f of Stage.on) f();
}
const pt = e => Stage.rot ? { x: e.clientY, y: Stage.W - e.clientX } : { x: e.clientX, y: e.clientY };
const rectOf = el => { const r = el.getBoundingClientRect(); return Stage.rot ? { left: r.top, right: r.bottom, top: Stage.W - r.right, bottom: Stage.W - r.left, width: r.height, height: r.width } : r; };
addEventListener('resize', () => fitStage()); addEventListener('orientationchange', () => { for (const t of [60, 250, 600]) setTimeout(fitStage, t); }); visualViewport?.addEventListener('resize', () => fitStage());
if (window.ResizeObserver) new ResizeObserver(() => fitStage()).observe(probe);
addEventListener('touchstart', () => { document.body.classList.add('touch'); if (!Stage.touch) { Stage.touch = true; fitStage(true); } }, { once: true, passive: true });
// Chặn cuộn, phóng to, menu nhấn giữ của trình duyệt; trong tờ giấy lớn thì vẫn cuộn được.
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !e.target.closest?.('#sheet')) e.preventDefault(); }, { passive: false });
app.addEventListener('touchstart', e => { if (e.target.id === 'c' || e.target.closest('#pad')) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, e => e.preventDefault());
// Android: chơi toàn màn hình và khóa ngang. iPhone không cho, iPad thì hiện nút X đè lên điểm số, nên bỏ qua. Nằm trong khung của trang game khác thì để họ lo.
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
function goFull() { if (!Stage.touch || APPLE || window.top !== window || document.fullscreenElement) return; const d = document.documentElement; try { d.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { } }
// Đang chơi thì giữ màn hình sáng; máy có rung thì rung nhẹ khi trúng, khi bị bắt.
let awake = null; async function keepAwake(on) { if (!Stage.touch) return; try { if (on && !awake && navigator.wakeLock) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => awake = null); } else if (!on && awake) { const w = awake; awake = null; await w.release(); } } catch { } }
const buzz = n => { if (Stage.touch && !Snd.muted) try { navigator.vibrate?.(n); } catch { } };
if (Stage.touch) document.body.classList.add('touch');
fitStage(true);
