// Tiny DOM helper: h('button', {class:'x', onclick}, 'text', node)
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled') e[k] = v; else if (k === 'style' && typeof v === 'object') for (const s in v) e.style.setProperty(s, v[s]); else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c); return e;
}
export const svg = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
export const icon = (d) => svg(`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
