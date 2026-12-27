// Hai ngôn ngữ. Câu gốc tiếng Việt nằm trong mã, bản Anh tra ở en.js.
const I18N = { lang: 'en', miss: new Set() };
{ let l; try { l = localStorage.getItem('kiep-hamster-lang'); } catch { } I18N.lang = l === 'vi' || l === 'en' ? l : (navigator.language || 'en').toLowerCase().startsWith('vi') ? 'vi' : 'en'; }
// Trên máy cảm ứng không có bàn phím nên bỏ các chữ nhắc phím: "Ăn hạt (F)" -> "Ăn hạt".
const noKey = s => s.replace(/\s*\((?:phím )?[FQXE]\)/g, '').replace('bấm Q (nút Xả)', 'bấm nút Xả').replace('press Q (or Poop)', 'press Poop');
const Tr = s => { if (typeof s !== 'string') return s; const r = tr0(s); return Stage.touch ? noKey(r) : r; };
const tr0 = s => { if (I18N.lang !== 'en') return s; const e = EN[s]; if (e === undefined && /[À-ỹđĐ]/.test(s)) I18N.miss.add(s); return e ?? s; };
const T_ = (f, ...v) => Tr(f).replace(/\{(\d)\}/g, (_, i) => Tr(v[i]));
const Lt = (st, ...v) => T_(st.reduce((a, b, i) => a + '{' + (i - 1) + '}' + b), ...v); // Lt`Ngày ${n}`
const t2 = (vi, en) => I18N.lang === 'en' ? en : vi;
// Cổng nối với trang đăng game. Chưa gắn SDK thì các hàm này không làm gì.
const Portal = { start() { }, stop() { }, happy() { }, midgame(next) { next(); } };
