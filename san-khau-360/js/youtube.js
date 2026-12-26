// YouTube: reading links, and a player that drives the show's clock where the page is allowed to frame one.
export const ytId = (s) => { s = String(s).trim(); const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/|v\/))([\w-]{11})(?![\w-])/i) || s.match(/^([\w-]{11})$/); return m ? m[1] : null; };
export const ytUrl = (id) => 'https://www.youtube.com/watch?v=' + id;
export const YT_ERROR = { 2: 'Link video không hợp lệ.', 5: 'Trình phát YouTube gặp lỗi. Thử tải lại trang.', 100: 'Video đã bị xoá hoặc để riêng tư.', 101: 'Chủ video không cho phát ở trang khác.', 150: 'Chủ video không cho phát ở trang khác.', 153: 'YouTube không nhận ra trang này. Mở trang qua http:// hoặc https://, đừng mở thẳng tệp.' };

let api; const loadApi = () => (api ??= new Promise((ok, no) => { if (window.YT?.Player) return ok(window.YT); window.onYouTubeIframeAPIReady = () => ok(window.YT); const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; no(Object.assign(new Error('Không tải được trình phát YouTube. Kiểm tra mạng rồi thử lại.'), { code: 'offline' })); }; document.head.append(s); }));
const LEAD = 0.045;                                           // screen delay plus the lateness of onset detection

export class Player {
  constructor(box) { this.box = box; this.state = -1; this.t = 0; this.at = 0; this.raw = -1; this.by = 'player'; }
  /** Resolves when the video can play; rejects with {code} when YouTube refuses it. */
  async load(id) {
    const YT = await loadApi(); this.close(); const el = document.createElement('div'); this.box.append(el); this.id = id; return new Promise((ok, no) => { this.p = new YT.Player(el, { width: '100%', height: '100%', videoId: id, playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: { onReady: () => { this.p.setVolume?.(Math.round((this.vol ?? 0.85) * 100)); ok(this); }, onStateChange: (e) => { this.state = e.data; this.onstate?.(e.data); }, onError: (e) => { const x = Object.assign(new Error(YT_ERROR[e.data] || 'Không phát được video này.'), { code: e.data }); no(x); this.onerror?.(x); } } }); });
  }
  get title() { return this.p?.getVideoData?.()?.title || ''; }
  get playing() { return this.state === 1 || (this.state === 3 && this.was); }
  get dur() { return this.p?.getDuration?.() || 0; }
  /** YouTube reports its clock in steps; run our own and lean towards it. */
  get clock() { const now = performance.now() / 1000, raw = this.p?.getCurrentTime?.() || 0; if (this.state !== 1) this.t = raw; else { const g = this.t + (now - this.at); this.t = raw === this.raw ? g : Math.abs(raw - g) > 0.3 ? raw : g + (raw - g) * 0.08; } this.was = this.state === 1 || (this.was && this.state === 3); this.raw = raw; this.at = now; return this.t; }
  get time() { return Math.min(this.dur || 1e9, this.clock + (this.state === 1 ? LEAD : 0)); }
  play() { this.p?.playVideo?.(); } pause() { this.p?.pauseVideo?.(); } seek(t) { this.p?.seekTo?.(t, true); this.t = t; }
  volume(v) { this.vol = v; this.p?.setVolume?.(Math.round(v * 100)); }
  close() { try { this.p?.destroy?.(); } catch {} this.p = null; this.state = -1; this.box.replaceChildren(); }
}
