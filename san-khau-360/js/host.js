// The only file that knows where the page is running. This copy is for an ordinary web server (your own computer, GitHub Pages).
export const EMBED = true;                                    // the YouTube player can sit on the page and drive the show's clock
export const LIFT = false, EASY = true;                         // LIFT: the framed player's picture may go on the screens. EASY: the simple public front
/** Save a file for the viewer. */
export async function saveFile(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'saved'; }
export function keep() {}
export async function micState() { try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return 'prompt'; } }
export const MIC_REFUSED = 'Trình duyệt chưa cho trang dùng micro. Bấm biểu tượng bên trái thanh địa chỉ, cho phép micro rồi thử lại.';
