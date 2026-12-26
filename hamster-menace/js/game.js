// Lõi game: trạng thái, điều khiển, người chơi, camera, giao diện.
const $ = id => document.getElementById(id);
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const newStats = () => ({ day: 1, name: 'Hamster', full: 70, joy: 60, fit: 80, cheeks: 0, stash: 0, love: 0, fame: 0, terror: 0, drama: 0, loan: 0, scars: [], gut: 30, poos: 0, ate: 0 });
const G = { t: 0, on: false, paused: false, lock: true, s: newStats(), tasks: [], cnt: {}, album: [], max: 1, ends: [], shake: 0, run: 0, fast: false, floorMode: false, freeRules: true };

/* ---------- lưu ---------- */
const KEY = 'kiep-hamster-1';
const store = { load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, save() { const d = { s: G.s, max: G.max, ends: G.ends, album: G.album.slice(-14) }; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { try { localStorage.setItem(KEY, JSON.stringify({ ...d, album: [] })); } catch { } } } };

/* ---------- diễn viên ---------- */
const ham = makeHamster(), sen = makeHuman(), hand = makeHand(), cat = makeCat(); scene.add(ham.root, sen.root, hand.root, cat.root); hand.owner = sen; sen.hand = hand;
const mom = makeHuman({ hair: 0x4a2c22, hoodie: 0xc23b6b, glasses: false, style: 'mom' }), vet = makeHuman({ hair: 0x777777, hoodie: 0x6fb7d6, style: 'vet' }); scene.add(vet.root); vet.root.visible = false; vet.hand = hand;
const phone = group(mesh(G_.box(15, 24, 1.2, .9), mat(0x17181c, { roughness: .3 })), mesh(new THREE.PlaneGeometry(13.6, 21), new THREE.MeshBasicMaterial({ color: 0xffd9e4 }), 0, 0, .63, false)); mom.root.scale.set(.86, .86, .16); mom.head.position.set(0, 2, 0); mom.POSE.sit = { h: V(0, 3, 0), r: [0, 0, 0], t: V(0, -4.6, 0), tr: [0, 0, 0] }; mom.snap('sit'); mom.root.position.set(0, -1, 1.2); mom.torso.scale.set(.66, .72, .8); phone.add(mom.root); scene.add(phone); phone.visible = false; phone.position.set(0, -30, -14); phone.userData.y = -30;
const ball = group(mesh(G_.sph(1.75, 40, 28), new THREE.MeshStandardMaterial({ color: 0xaee9ff, transparent: true, opacity: .2, roughness: .05, depthWrite: false }), 0, 0, 0, false)); for (let i = 0; i < 3; i++) { const r = mesh(G_.tor(1.75, .06, PI * 2, 50), mat(i ? C.sun : C.coral), 0, 0, 0); r.rotation.set(i === 1 ? PI / 2 : 0, i === 2 ? PI / 2 : 0, 0); ball.add(r); } scene.add(ball); ball.visible = false;
const hatObjs = {}; for (const k in HATS) { const h = hatObjs[k] = HATS[k](); h.visible = false; ham.hatSlot.add(h); }
const hat = makeStrawberryHat(), pom = makePompom(), vac = makeVacuum(), nut = makePeanut(); hat.visible = false; ham.hatSlot.add(hat); pom.visible = false; scene.add(pom); floor.add(vac); nut.visible = false; scene.add(nut);
const tissue = (() => { const g = new THREE.PlaneGeometry(2.7, 2.3, 18, 16); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, -Math.pow(Math.max(0, Math.hypot(x, z) - .35), 1.5) * .62 + Math.sin(x * 7) * .025 + Math.sin(z * 6) * .025); } g.computeVertexNormals(); return mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })); })(), candle = makeCandle(), booger = mesh(G_.sph(.13, 12, 10), mat(0x9ccc3c, { roughness: .3 }), .1, .1, .1), grab = group(); for (let i = 0; i < 7; i++) { const q = makeSeed(); q.position.set(rand(-.8, .8), rand(-.2, .2), rand(-.5, .5)); q.rotation.set(rand(3), rand(3), 0); grab.add(q); } tissue.visible = candle.visible = booger.visible = grab.visible = false; cage.add(tissue, candle); ham.hatSlot.add(booger); hand.root.add(grab); grab.position.set(0, -1.2, 2.6);
const spill = mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: 0x3f1f0e, roughness: .06 }), -26, -.66, -6, false); spill.rotation.x = -PI / 2; spill.visible = false; room.add(spill);
const blob = mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0x2b1d14, transparent: true, opacity: .35, depthWrite: false }), 0, .14, 0, false); blob.rotation.x = -PI / 2; blob.visible = false; scene.add(blob);
const P = { pos: V(0, 0, 0), vel: V(), yaw: 0, vy: 0, y: 0, state: 'free', dead: false, still: 0, stun: 0, idle: 0, fear: 0 };
const pickups = []; // {m, type, pos}
const poops = [], puddles = []; // chất thải trong chuồng
function addPickup(type, x, z, parent = cage) { const m = type === 'nut' ? makePeanut() : type === 'poo' ? makePellet() : makeSeed(); if (type === 'seed') m.scale.setScalar(1.7); m.position.set(x, .25, z); m.rotation.set(rand(-.3, .3), rand(6), 0); parent.add(m); const p = { m, type, t: rand(6) }; pickups.push(p); return p; }
function clearPickups() { pickups.splice(0).forEach(p => p.m.removeFromParent()); }
function dropPickup(p) { p.m.removeFromParent(); const i = pickups.indexOf(p); if (i >= 0) pickups.splice(i, 1); }

/* ---------- hạt bay ---------- */
const parts = [], pG = new THREE.PlaneGeometry(.3, .3), pC = new THREE.CircleGeometry(.2, 12);
function puff(pos, n = 8, color = 0xfff3d6, { up = 5, spread = 4, size = 1, grav = 12, life = .8, round = true } = {}) { for (let i = 0; i < n && parts.length < 160; i++) { const m = new THREE.Mesh(round ? pC : pG, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide })); m.position.copy(pos).add(V(rand(-.3, .3), rand(.3), rand(-.3, .3))); m.scale.setScalar(size * rand(.6, 1.3)); scene.add(m); parts.push({ m, v: V(rand(-spread, spread), rand(up * .4, up), rand(-spread, spread)), g: grav, l: life * rand(.7, 1.2), L: life }); } }
const spitSeeds = n => { for (let i = 0; i < Math.min(26, n); i++) { const m = makeSeed(); m.position.copy(P.pos).add(V(0, 1, 0)); scene.add(m); const a = P.yaw + rand(-.6, .6), f = rand(4, 11); parts.push({ m, v: V(Math.sin(a) * f, rand(3, 9), Math.cos(a) * f), g: 20, l: 2.2, L: 1, seed: 1 }); } };

/* ---------- điều khiển ---------- */
const keys = new Set(), hits = new Set(), inp = { x: 0, y: 0, act: false, sx: 0, sy: 0 };
const KM = { KeyE: 'act', Enter: 'act', Space: 'jump', KeyF: 'eat', KeyX: 'dead', KeyQ: 'poo', KeyR: 'fire' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^Arrow|Space/.test(e.code) && !$('title').contains(e.target) && $('sheet').hidden) e.preventDefault();
  if (!G.on) return; if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { pause(!G.paused); return; } if (G.paused) return;
  if (UI.open) { if (!e.repeat) UI.key(e); return; } keys.add(e.code); if (!e.repeat && KM[e.code]) hits.add(KM[e.code]);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); inp.touchAct = false; });
const cam = { yaw: 0, pitch: .42, dist: 11, mode: 'follow', pos: V(0, 8, 14), look: V(), tp: V(), tl: V(), k: 4, fov: 50 };
{
  let drag = null; canvas.addEventListener('pointerdown', e => { Snd.init(); if (M.on) { if (!G.paused) M.fire(e.clientX, e.clientY); return; } if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); if (UI.open) UI.next(); });
  canvas.addEventListener('pointermove', e => { M.mx = e.pointerType === 'mouse' ? e.clientX : -1; M.my = e.clientY; if (!drag || e.pointerId !== drag.id) return; cam.yaw -= (e.clientX - drag.x) * .006; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * .004, .12, 1.25); drag.x = e.clientX; drag.y = e.clientY; }); const up = e => { if (drag && e.pointerId === drag.id) drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clamp(cam.dist + e.deltaY * .01, 6, 19); }, { passive: false });
  const st = $('stick'), kn = st.firstElementChild; let sid = null; const mv = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48, l = Math.max(1, Math.hypot(x, y)); inp.sx = x / l; inp.sy = y / l; kn.style.transform = `translate(${inp.sx * 40}px,${inp.sy * 40}px)`; };
  st.addEventListener('pointerdown', e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); }); const end = () => { sid = null; inp.sx = inp.sy = 0; kn.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  for (const [id, a] of [['aE', 'act'], ['aJ', 'jump'], ['aX', 'dead'], ['aF', 'eat'], ['aQ', 'poo']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); hits.add(a); if (a === 'act') inp.touchAct = true; }); for (const u of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(u, () => { if (a === 'act') inp.touchAct = false; }); }
  const touch = () => document.body.classList.add('touch'); if (coarse) touch(); addEventListener('touchstart', touch, { once: true, passive: true });
}
function readInput() {
  const k = c => keys.has(c) ? 1 : 0; let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + inp.sx, y = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp') + inp.sy; const l = Math.max(1, Math.hypot(x, y)); inp.x = x / l; inp.y = y / l; inp.mag = Math.min(1, Math.hypot(inp.x, inp.y)); inp.act = keys.has('KeyE') || inp.touchAct;
  if (G.lock) { inp.x = inp.y = inp.mag = 0; inp.act = false; hits.clear(); }
}

/* ---------- hội thoại và giao diện ---------- */
const WHO = { sen: 'Sen', ham: () => G.s.name, nar: '', meo: 'Mèo hàng xóm', me: 'Mẹ của sen', vet: 'Bác sĩ thú y', prof: '' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const speaker = w => ({ sen, me: mom, vet, meo: cat })[w];
const UI = {
  open: false, full: '', n: 0, res: null, opts: null, auto: false,
  show(who, text, opts) { UI.open = true; UI.opts = opts; UI.full = text; UI.n = 0; UI.who = who; document.body.classList.add('dlg'); $('dlg').hidden = false; $('box').className = 'box ' + who; const w = WHO[who]; $('who').textContent = Tr(typeof w === 'function' ? w() : w); text = UI.full = Tr(text); $('txt').textContent = ''; $('ch').innerHTML = ''; $('nx').hidden = true; UI.at = performance.now(); },
  tick(dt) {
    if (!UI.open) return; const T = UI.full.length; if (UI.n < T) { const p = Math.floor(UI.n); UI.n = Math.min(T, UI.n + dt * 48); const q = Math.floor(UI.n); if (q !== p) { $('txt').textContent = UI.full.slice(0, q); if (q % 3 === 0) Snd.babble(UI.who); const sp = speaker(UI.who); if (sp) sp.talk = .16; else if (UI.who === 'ham') ham.talk = .16; } if (UI.n >= T) UI.done(); }
    if (UI.auto && UI.n >= T) UI.opts ? UI.choose(UI.autoPick ? UI.autoPick(UI.opts) : Math.floor(Math.random() * UI.opts.length)) : UI.next(true);
  },
  done() { $('txt').textContent = UI.full; if (UI.opts) { $('ch').innerHTML = UI.opts.map((o, i) => `<button data-i="${i}"><kbd class="kb">${i + 1}</kbd><span>${esc(Tr(o))}</span></button>`).join(''); UI.optAt = performance.now(); } else $('nx').hidden = false; },
  next(force) { if (!UI.open) return; if (UI.n < UI.full.length) { if (performance.now() - UI.at > 120) { UI.n = UI.full.length; UI.done(); } return; } if (UI.opts) return; if (!force && performance.now() - UI.at < 200) return; UI.close(0); },
  choose(i) { if (!UI.open || !UI.opts || i >= UI.opts.length) return; if (!UI.auto && performance.now() - UI.optAt < 180) return; Snd.pop(); UI.close(i); },
  close(v) { UI.open = false; document.body.classList.remove('dlg'); $('dlg').hidden = true; const r = UI.res; UI.res = null; keys.clear(); hits.clear(); r && r(v); },
  key(e) { if (/^(Digit|Numpad)[1-4]$/.test(e.code)) UI.choose(+e.code.at(-1) - 1); else if (KM[e.code] && !(e.target.closest && e.target.closest('#ch'))) { e.preventDefault(); UI.next(); } }
};
$('box').addEventListener('pointerdown', () => { Snd.init(); UI.next(); }); $('ch').addEventListener('click', e => { const b = e.target.closest('button'); if (b) UI.choose(+b.dataset.i); });

const waiters = [];
const until = fn => { const id = G.run; return new Promise(r => waiters.push({ fn, r, id })); };
const wait = s => { let a = 0; return until(dt => (a += dt) >= s); };
function dialog(who, text, opts) { const id = G.run, was = G.lock; G.lock = true; return new Promise(r => { UI.show(who, text, opts); UI.res = v => { if (id !== G.run) return; G.lock = was; r(v); }; }); }
const say = (who, text) => dialog(who, text), ask = (who, text, opts) => dialog(who, text, opts);
const barks = [];
function bark(who, text, d = 2.6) { text = Tr(text); const old = barks.findIndex(b => b.who === who); if (old >= 0) { barks[old].el.remove(); barks.splice(old, 1); } const el = document.createElement('div'); el.className = 'say3d ' + who; el.textContent = text; $('barks').append(el); barks.push({ who, el, l: d }); const n = Math.min(8, text.length / 4); for (let i = 0; i < n; i++) setTimeout(() => Snd.babble(who), i * 65); const sp = speaker(who); if (sp) sp.talk = Math.min(1.8, text.length * .05); else if (who === 'ham') ham.talk = .5; }
function toast(t, bad) { t = Tr(t); const d = document.createElement('div'); d.textContent = t; if (bad) d.className = 'bad'; $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
function hint(t) { const h = $('hint'); h.hidden = !t; if (t) h.innerHTML = t.map(([k, b, x]) => `<span><kbd class="kb">${Tr(k)}</kbd><b class="tc">${Tr(b)}</b> ${Tr(x)}</span>`).join(''); }
let bigT = 0; function big(t, d = 1) { t = Tr(t); const b = $('big'); b.textContent = t; b.hidden = false; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); bigT = d; }
function meter(title, rows) { title = title && Tr(title); const m = $('meter'); if (!title) { m.hidden = true; m.k = ''; return; } m.hidden = false; const k = title + rows.map(r => r[0]).join(); if (m.k !== k) { m.k = k; m.innerHTML = `<b>${esc(title)}</b><div class="m">${rows.map(r => `<span>${esc(Tr(r[0]))}</span><i${''}><s></s></i>`).join('')}</div>`; [...m.querySelectorAll('i')].forEach((e, i) => { if (rows[i][2]) e.firstChild.style.background = 'var(--coral)'; }); } m.querySelectorAll('s').forEach((s, i) => s.style.width = clamp(rows[i][1], 0, 1) * 100 + '%'); }
const flash = () => { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = REDUCED ? .3 : .7; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; })); };
const stat = (k, d) => { const s = G.s; if (k === 'stash') { s.stash = Math.max(0, s.stash + d); W.setStash(s.stash); } else if (['full', 'joy', 'fit', 'gut'].includes(k)) s[k] = clamp(s[k] + d, 0, 100); else s[k] += d; };
const bump = (k, n = 1) => { G.cnt[k] = (G.cnt[k] || 0) + n; };
const drawBars = () => { $('bars').innerHTML = [['full', 'No bụng'], ['joy', 'Độ vui'], ['fit', 'Sức lực'], ['gut', 'Độ mót']].map(([k, l]) => `<div class="bar" id="b_${k}"><span>${Tr(l)}</span><i><s></s></i></div>`).join(''); };
let hudT = 0, taskK = '';
function hud(dt) {
  if (M.on) M.hud(dt); hudT -= dt; if (hudT > 0) return; hudT = .12; const s = G.s; if (P.state !== 'wc') $('push').hidden = true; for (const k of ['full', 'joy', 'fit', 'gut']) { const b = $('b_' + k); b.querySelector('s').style.width = s[k] + '%'; b.classList.toggle('low', k === 'gut' ? s[k] > 75 : s[k] < 25); } $('nCheek').textContent = s.cheeks; $('nStash').textContent = s.stash; const dl = G.free ? Tr('Thả rông') : G.floorMode ? Tr('Xổng chuồng') : T_('Ngày {0}', s.day); if ($('dayL').textContent !== dl) $('dayL').textContent = dl;
  const k = G.tasks.map(t => t.text + Math.min(t.n, Math.floor(G.cnt[t.key] || 0))).join('|'); if (k !== taskK) { taskK = k; $('tasks').hidden = !G.tasks.length; $('tasks').innerHTML = G.tasks.map(t => { const c = Math.min(t.n, Math.floor(G.cnt[t.key] || 0)); return `<li class="${c >= t.n ? 'ok' : ''}">${esc(Tr(t.text))}${t.n > 1 ? ` (${c}/${t.n})` : ''}</li>`; }).join(''); }
}

/* ---------- chụp ảnh dìm hàng ---------- */
function snap(cap, now) { if (now) return shoot(cap); let a = 0; until(dt => (a += dt) > .32).then(() => shoot(cap)); }
function shoot(cap) {
  let img = ''; if (!G.noRender) { try { renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = 400; c.height = 300; const w = canvas.width, h = canvas.height, k = Math.min(w / 4, h / 3); c.getContext('2d').drawImage(canvas, (w - k * 4) / 2, (h - k * 3) / 2, k * 4, k * 3, 0, 0, 400, 300); img = c.toDataURL('image/jpeg', .74); } catch { } }
  if (!G.album.some(a => a.cap === cap)) { G.album.push({ img, cap, day: G.s.day }); if (G.album.length > 24) G.album.shift(); } Snd.shutter(); flash(); $('polpop').innerHTML = pol({ img, cap }); clearTimeout(shoot.t); shoot.t = setTimeout(() => $('polpop').innerHTML = '', 3400);
}
const pol = a => `<figure class="pol"><img src="${/^data:image\/jpeg;base64,[\w+/=]+$/.test(a.img) ? a.img : ''}" alt=""><figcaption>${esc(Tr(a.cap))}</figcaption></figure>`;

/* ---------- người chơi ---------- */
const ZONES = [
  { id: 'bowl', x: 0, z: 3.2, r: 3, label: () => W.pellets > 0 ? 'Nhét hạt vào má' : null, get hold() { return M.on ? .34 : .26; }, act() { if (G.s.cheeks >= (G.cap || 14)) { if (!P.fullT || G.t > P.fullT) { bark('ham', pick(['Ứm… đầy… ứ nuốt nổi…', 'Má hết chỗ rồi!', 'Phồng quá, không thấy đường.'])); P.fullT = G.t + 3; } return; } W.setBowl(W.pellets - 1); stat('cheeks', 1); bump('stuff'); ham.chew = .15; Snd.pop(); } },
  { id: 'house', x: -9.4, z: -1.8, r: 2.1, label: () => G.s.cheeks ? 'Nhả hạt vào kho' : 'Vào nhà ngủ', act() { if (G.s.cheeks) { const n = G.s.cheeks; G.s.cheeks = 0; stat('stash', n); bump('stash', n); Snd.spit(); toast(G.s.inPoo ? Lt`+${n} hạt vào kho (${G.s.inPoo} hạt hơi mềm)` : Lt`+${n} hạt vào kho mật`); G.s.inPoo = 0; stat('joy', 3); } else { P.state = 'house'; P.yaw = 0; } } },
  { id: 'wheel', x: 8.6, z: -2.9, r: 2.3, label: () => 'Leo lên bánh xe', act() { P.state = 'wheel'; ham.wheelV = 0; Snd.jump(); } },
  { id: 'water', x: 10.6, z: 3, r: 1.9, label: () => 'Uống nước', hold: .5, act() { bump('drink'); stat('fit', 5); stat('gut', 7); ham.chew = .3; Snd.pop(); puff(P.pos.clone().add(V(.6, 1.3, 0)), 2, 0x8fdcff, { up: 2, spread: 1 }); } },
  { id: 'wc', x: WCP.x - 1, z: WCP.z + .4, r: 2.5, label: () => G.s.gut > 12 ? 'Lên ngai vàng' : null, act() { P.state = 'wc'; P.push = 0; P.arm = false; P.armT = 0; P.wcT = 0; P.pushed = false; Snd.jump(); } },
  { id: 'poo', get x() { return P.nearPoo ? P.nearPoo.m.position.x : 99; }, get z() { return P.nearPoo ? P.nearPoo.m.position.z : 99; }, r: 1.7, label: () => P.nearPoo ? 'Nhặt “hạt” này' : null, act() { const p = P.nearPoo; if (!p || G.s.cheeks >= (G.cap || 14)) return; p.m.removeFromParent(); poops.splice(poops.indexOf(p), 1); P.nearPoo = null; stat('cheeks', 1); G.s.inPoo = (G.s.inPoo || 0) + 1; Snd.plop(); bark('ham', pick(['Hạt này… mềm ghê.', 'Hạt mới ra lò, còn ấm.', 'Loại này không có sọc. Chắc hàng nhập.']), 2.4); } }
];
let zone = null, zoneHold = 0;

/* ---------- vệ sinh ---------- */
function dropPoo(n, x, z, { pow = 1, wc = false, up = 3 } = {}) { for (let i = 0; i < n; i++) { const m = makePellet(); m.position.set(x, .6, z); m.rotation.set(rand(6), rand(6), rand(6)); cage.add(m); const a = rand(PI * 2), f = rand(.4, 1.6) * pow; poops.push({ m, v: V(Math.cos(a) * f, rand(.5, 1) * up, Math.sin(a) * f), live: true, wc }); if (poops.length > 70) poops.shift().m.removeFromParent(); } }
function puddle(x, z, r = 1) { const m = mesh(new THREE.CircleGeometry(1, 26), new THREE.MeshStandardMaterial({ color: 0xf2c51d, roughness: .08, transparent: true, opacity: .55, depthWrite: false }), x, .1 + puddles.length * .002, z, false); m.rotation.x = -PI / 2; m.scale.set(.1, .1 * rand(.7, 1), 1); m.tr = r; cage.add(m); puddles.push(m); if (puddles.length > 9) puddles.shift().removeFromParent(); }
function clearPoo() { poops.splice(0).forEach(p => p.m.removeFromParent()); puddles.splice(0).forEach(p => p.removeFromParent()); G.s.inPoo = 0; }
const smell = () => poops.filter(p => !p.wc).length + puddles.length * 2;
const cloud = (pos, n = 8, big_ = 1) => puff(pos, n, 0xa6c34a, { up: 2.2, spread: 1.8 * big_, size: 1.6 * big_, grav: -1.5, life: 1.5 });
const senSmell = () => { if (M.on) return M.smell(); if (sen.pose === 'away' || sen.pose === 'sleep' || !sen.root.visible || G.lock) return; const k = smell(); sen.peg.visible = k >= 9; bark('sen', k < 4 ? pick(['Ê… mùi gì vậy?', 'Tao nghe thấy tiếng “phụt”. Tao không hỏi.', 'Bồn cầu ở GÓC PHẢI kìa!']) : k < 9 ? pick(['Trời ơi cái phòng hay cái chuồng heo vậy?!', 'Tao mua bồn cầu 89 nghìn để làm cảnh hả?!', 'Mày nặng 40 gam mà mày ị 60 gam. Giải thích đi.']) : pick(['(giọng nghẹt mũi) Bùi dày dết dười rồi.', '(giọng nghẹt mũi) Hàng xóm vừa dán diấy cảnh cáo.', '(giọng nghẹt mũi) Dao khóc không phải vì buồn.']), 3); };
function relieve(accident) {
  const s = G.s; if (s.gut < 12) { bark('ham', pick(['Bể chứa trống rỗng.', 'Rặn cũng phải có nguyên liệu chứ.', 'Phụt… chỉ có gió.']), 1.8); Snd.fart(.2); cloud(P.pos.clone().add(V(0, .4, 0)), 2); return; }
  if (M.on) M.crime('poo', 80, 1.5, P.pos.clone().add(V(0, 2, 0)), clamp(Math.round(s.gut / 17), 1, 6)); const n = clamp(Math.round(s.gut / 17), 1, 6), bx = P.pos.x - Math.sin(P.yaw) * 1.2, bz = P.pos.z - Math.cos(P.yaw) * 1.2; P.busy = accident ? 1.1 : .85; Snd.fart(n / 6); dropPoo(n, bx, bz); cloud(V(bx, .6, bz), 3 + n); if (Math.random() < .5 || accident) puddle(bx, bz, rand(.8, 1.4)); s.gut = 0; s.poos += n; bump('poo'); stat('joy', accident ? -6 : 7); ham.sqv = 4;
  if (accident) { big('TOANG!', 1); G.shake = .3; bark('ham', pick(['Không ai thấy hết. KHÔNG AI THẤY HẾT.', 'Tôi nhịn từ hôm qua đấy!', 'Chuyện này sẽ không được ghi vào tiểu sử.']), 2.6); } else bark('ham', pick(['Phù. Nhẹ cả người.', 'Đánh dấu lãnh thổ. Hợp pháp.', Lt`Tác phẩm số ${s.poos}.`, 'Cho sen có việc làm.']), 2); let a = 0; until(dt => (a += dt) > 1.6).then(senSmell);
}
function wcDone(kind) {
  const s = G.s, at = V(WCP.x, 1.4, WCP.z); $('push').hidden = true; bump('wc'); P.wcKind = kind; s.poos++;
  if (kind === 'perfect') { P.wcT = 2.3; s.gut = 0; stat('joy', 16); stat('fit', 8); Snd.fart(.5); setTimeout(Snd.plop, 260); setTimeout(Snd.choir, 420); W.beam.visible = true; W.beamT = 2.3; puff(at, 12, 0xfff2b0, { up: 5, spread: 2, grav: 2, life: 1.6 }); toast('Tuyệt phẩm! 10/10, không chê vào đâu được'); bark('ham', pick(['Tôi thấy ánh sáng.', 'Đẹp. Muốn đóng khung.', 'Đây là thứ tử tế nhất tôi làm được hôm nay.']), 2.4); if (!G.gotSwirl) { G.gotSwirl = true; snap('Tuyệt phẩm trên ngai vàng'); } }
  else if (kind === 'weak') { P.wcT = 1.5; s.gut *= .5; Snd.fart(.1); setTimeout(Snd.plop, 200); toast('Tịt. Thả tay sớm quá', true); bark('ham', pick(['Ngồi nửa buổi được đúng một viên.', 'Chưa tới lúc. Nghệ thuật cần kiên nhẫn.', 'Đọc hết tờ báo rồi mà vẫn chưa ra.']), 2.2); }
  else { P.wcT = 0; s.gut = 0; stat('joy', 9); Snd.fart(1); Snd.slam(); G.shake = .9; cloud(at, 16, 1.6); dropPoo(8, WCP.x, WCP.z, { pow: 4, up: 9 }); P.state = 'free'; P.pos.set(WCP.x - .4, 1.4, WCP.z); P.vy = 14; P.vel.set(-9, 0, -4); P.fling = 1.1; big('NỔ!', 1); bark('ham', 'HOUSTON, TA CÓ VẤN ĐỀEEE!', 2.4); snap('Phóng thành công, hạ cánh thất bại'); let a = 0; until(dt => (a += dt) > 1.7).then(senSmell); }
  if (kind !== 'boom') { Snd.flush(1.1); let a = 0; until(dt => (a += dt) > 1.4).then(() => { if (!M.on && !G.wcSeen && !G.lock && sen.pose !== 'away') { G.wcSeen = true; sen.mood = 'love'; bark('sen', 'NÓ ĐI ĐÚNG CHỖ!!! MẸ ƠI NÓ BIẾT ĐI BỒN CẦU!!!', 3.4); let b = 0; until(dt => (b += dt) > 3).then(() => sen.mood = 'happy'); } }); }
}
function placeHam(x, z, yaw = 0, y) { P.pos.set(x, y ?? groundH(x, z), z); P.vel.set(0, 0, 0); P.vy = 0; P.yaw = yaw; P.state = 'free'; P.dead = false; P.inWheel = false; }
function resolve(p, cols, r) { let hit = null; for (const c of cols) { if (c.b) { const [x0, x1, z0, z1] = c.b, nx = clamp(p.x, x0, x1), nz = clamp(p.z, z0, z1), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d < r) { if (d > 1e-4) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { const e = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...e), i = e.indexOf(m); if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r; } hit = c; } } else { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-4, R = c.r + r; if (d < R) { p.x = c.x + dx / d * R; p.z = c.z + dz / d * R; hit = c; } } } return hit; }
function camDir() { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return { x: inp.x * c + inp.y * s, z: -inp.x * s + inp.y * c }; }
function player(dt) {
  const s = G.s, d = camDir(), mv = inp.mag > .12; P.still = mv || P.state !== 'free' ? 0 : P.still + dt; P.stun = Math.max(0, P.stun - dt); ham.cheeksN = s.cheeks;
  ham.root.visible = P.state !== 'gone'; ham.squash = 1; ham.tilt = 0; ham.headX = 0;
  if (P.state === 'free') {
    if (hits.has('dead') && P.vy === 0) { P.dead = !P.dead; if (P.dead) { Snd.splat(); bump('dead'); } }
    if (P.dead && (mv || hits.has('jump')) && !P.lockDead) P.dead = false;
    let sp = 8.4 * (s.fit < 15 ? .7 : 1) * (1 - Math.min(.38, s.cheeks * .012)); P.busy = Math.max(0, (P.busy || 0) - dt); P.fling = Math.max(0, (P.fling || 0) - dt); if (P.dead || P.stun > 0 || P.busy > 0 || P.stuck) sp = 0;
    const k = 1 - Math.exp(-(P.fling > 0 ? .5 : 11) * dt); P.vel.x += (d.x * sp - P.vel.x) * k; P.vel.z += (d.z * sp - P.vel.z) * k; const ox = P.pos.x, oz = P.pos.z; P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    const g1 = groundH(P.pos.x, P.pos.z); if (g1 > P.pos.y + .55) { P.pos.x = ox; P.pos.z = oz; }
    if (P.pos.y < 1.7) resolve(P.pos, CAGE_COL, .7); tube(dt, mv); if (G.pomCol) resolve(P.pos, [{ x: pom.position.x, z: pom.position.z, r: 1.2 }], .8);
    P.pos.x = clamp(P.pos.x, -CW + .85, CW - .85); P.pos.z = clamp(P.pos.z, -CD + .85, CD - .85);
    const g = groundH(P.pos.x, P.pos.z); if (hits.has('jump') && P.pos.y <= g + .02 && !P.dead && s.fit > 3) { P.vy = 9.5; ham.sqv = 5; Snd.jump(); bump('jump'); stat('fit', -.6); } P.vy -= 27 * dt; P.pos.y += P.vy * dt; if (P.pos.y <= g) { if (P.vy < -6) { puff(P.pos, 4, 0xf2d9a4, { up: 2, spread: 2, size: .6 }); Snd.step(); ham.sqv = -7; } if (P.fling > 0) { P.fling = 0; P.stun = .9; Snd.splat(); puff(P.pos, 10, 0xf2d9a4, { up: 5, spread: 5 }); } P.pos.y = g; P.vy = 0; } else if (P.vy < 0 && P.pos.y - g < .5 && Math.abs(P.vel.x) + Math.abs(P.vel.z) > 1 && P.vy > -3) P.pos.y = g;
    const sv = Math.hypot(P.vel.x, P.vel.z); if (mv && !P.dead) P.yaw = dampA(P.yaw, Math.atan2(d.x, d.z), 12, dt); ham.speed = P.vy === 0 ? sv : 2; if (sv > 2 && (P.stepT = (P.stepT || 0) - dt) < 0) { P.stepT = 1.1 / sv; Snd.step(); }
    ham.pose = P.dead ? 'dead' : P.busy > 0 ? 'squat' : (P.forcePose || (P.stuck ? 'wiggle' : s.gut > 85 && !mv ? 'wiggle' : 'idle')); ham.face = P.dead ? 'x' : P.gagT > 0 ? 'gag' : P.busy > 0 || P.stuck ? 'strain' : P.stun > .2 ? 'x' : (P.face || (P.fear > 0 || P.fling > 0 ? 'wide' : 'open')); ham.root.position.copy(P.pos); ham.root.rotation.set(P.fling > 0 ? G.t * 13 : 0, P.yaw, 0); P.fear = Math.max(0, P.fear - dt);
    // vùng tương tác
    zone = null; if (!G.lock && G.freeRules && !P.dead && P.pos.y < 1.2) { P.nearPoo = null; let bd = 1.7; for (const p of poops) if (!p.wc && !p.live) { const q = Math.hypot(p.m.position.x - P.pos.x, p.m.position.z - P.pos.z); if (q < bd) { bd = q; P.nearPoo = p; } } let best = 9; for (const z of (G.only || ZONES)) { const q = Math.hypot(P.pos.x - z.x, P.pos.z - z.z) / z.r + (z.id === 'poo' ? .35 : 0); if (q < 1 && q < best && z.label()) { best = q; zone = z; } } }
    if (zone) { if (hits.has('act')) { zone.act(); zoneHold = zone.hold || 0; } else if (zone.hold && inp.act) { zoneHold -= dt; if (zoneHold <= 0) { zoneHold = zone.hold; zone.act(); } } }
    if (hits.has('eat') && !P.dead && !P.busy) eat(); if (hits.has('poo') && !P.dead && !P.busy && !P.stuck && P.vy === 0) relieve(); if (s.gut >= 100 && !P.busy && !G.lock && !P.dead) relieve(true);
  } else if (P.state === 'wc') {
    ham.root.position.set(WCP.x, 1.22, WCP.z + .05); ham.root.rotation.set(0, 0, 0); P.pos.set(WCP.x, .3, WCP.z + 1); P.yaw = 0; ham.speed = 0; ham.pose = 'squat'; if (!G.lock) { const pt = innerWidth < innerHeight; shot(pt ? V(9.2, 5, 15) : V(8.2, 4, 12.6), V(pt ? 10.2 : 9.7, 1.7, 4.8), 5); } W.wc.paper.visible = !P.pushed; zone = null;
    if (P.wcT > 0) { ham.face = P.wcKind === 'perfect' ? 'closed' : 'open'; if ((P.wcT -= dt) <= 0) { placeHam(WCP.x - 2.6, WCP.z + .5, -PI / 2); W.wc.paper.visible = false; } }
    else { if ((P.armT = (P.armT || 0) + dt) > .5) P.arm = true; if (!inp.act) { if (P.pushed) wcDone(P.push > .6 && P.push < .84 ? 'perfect' : 'weak'); P.arm = true; } else if (P.arm) { if (!P.pushed) { P.pushed = true; } P.push += dt * .48; P.gr = (P.gr || 0) - dt; if (P.gr < 0) { P.gr = .28; Snd.strain(P.push); } if (P.push >= 1) wcDone('boom'); }
      if (P.state === 'wc' && P.wcT <= 0) { ham.face = P.pushed ? 'strain' : 'open'; const q = $('push'); q.hidden = false; q.querySelector('u').style.left = P.push * 100 + '%'; if (hits.has('jump') && !P.pushed) { q.hidden = true; W.wc.paper.visible = false; placeHam(WCP.x - 2.6, WCP.z + .5, -PI / 2); } } }
    if (P.state !== 'wc' && !G.lock) follow();
  } else if (P.state === 'house') { ham.root.position.set(-9.4, 0, -4.1); ham.root.rotation.set(0, 0, 0); ham.speed = 0; ham.pose = 'sleep'; ham.face = 'closed'; stat('fit', 7 * dt); bump('sleep', dt); zone = null; if (mv || hits.has('act') || hits.has('jump')) { placeHam(-9.4, -1.5, 0); } }
  else if (P.state === 'wheel') {
    const run = mv || inp.act; ham.wheelV = damp(ham.wheelV || 0, run && (s.fit > 1 || G.night) ? 11 : 0, run ? 3 : 5, dt); W.wheel.rotation.z += ham.wheelV * dt / 2.75; const up = Math.min(.5, ham.wheelV * .03); ham.root.position.set(8.6 + Math.sin(up) * 2.3, .5 + (1 - Math.cos(up)) * 2.4, -5.2); ham.root.rotation.set(0, PI / 2, 0); ham.speed = ham.wheelV; ham.tilt = -up; ham.pose = 'idle'; ham.face = ham.wheelV > 6 ? 'angry' : 'open'; P.pos.set(8.6, .5, -5.2); zone = { label: () => G.night ? 'Giữ để chạy' : 'Xuống', x: 8.6, z: -5.2 };
    if (ham.wheelV > 2) { P.wt = (P.wt || 0) - dt * ham.wheelV; if (P.wt < 0) { P.wt = 2.6; Snd.wheel(); } if (!G.night) { stat('fit', -1.6 * dt); stat('joy', 2.2 * dt); } bump('wheel', dt); }
    if (hits.has('jump') || (hits.has('act') && ham.wheelV < 3 && !G.night) || (G.night && hits.has('dead'))) placeHam(8.6, -2.6, 0);
  } else if (P.state === 'held') { ham.speed = 0; const w = V(); hand.hold.getWorldPosition(w); ham.root.position.copy(w); ham.root.rotation.set(P.heldTilt || -.5, P.heldYaw ?? PI, 0); ham.pose = P.dead ? 'dead' : (P.forcePose || 'idle'); ham.face = P.dead ? 'x' : (P.face || 'wide'); P.pos.copy(w); zone = null; }
  else if (P.state === 'ball') ballStep(dt, d, mv);
  else if (P.state === 'puppet') { zone = null; ham.pose = P.dead ? 'dead' : (P.forcePose || 'idle'); ham.face = P.dead ? 'x' : (P.face || 'open'); ham.root.position.copy(P.pos); ham.root.rotation.set(P.rx || 0, P.yaw, 0); ham.speed = P.pspd || 0; }
  if (P.gagT > 0) { P.gagT -= dt; if (P.gagT <= 0) ham.tintTo = 0; } hat.visible = !!G.hat || MS.hat === 'dau'; for (const k in hatObjs) hatObjs[k].visible = !G.hat && MS.hat === k;
  for (let i = pickups.length - 1; i >= 0; i--) { const p = pickups[i]; p.t += dt; p.m.position.y = .32 + Math.sin(p.t * 3) * .1; p.m.rotation.y += dt; const w = p.m.position; if ((P.state === 'free' || P.state === 'ball') && !P.dead && Math.hypot(w.x - P.pos.x, w.z - P.pos.z) < (P.state === 'ball' ? 2.3 : 1.35)) { if (P.state === 'free' && s.cheeks >= (G.cap || 14)) continue; dropPickup(p); const n = p.type === 'nut' ? 3 : 1; if (P.state === 'free') { stat('cheeks', n); bump('stuff', n); if (p.type === 'poo') { G.s.inPoo = (G.s.inPoo || 0) + 1; bump('gotPoo'); } } bump('got', 1); Snd.coin(); puff(w, 5, C.sun, { up: 4, spread: 2, size: .5 }); } }
}
function eatPoo() { stat('cheeks', -1); G.s.inPoo--; G.s.ate++; bump('eat'); bump('atePoo'); P.gagT = 2.2; P.busy = .9; ham.tintTo = 1; Snd.munch(); setTimeout(Snd.gag, 380); stat('full', 14); stat('fit', 12); stat('joy', -8); G.shake = .3; bark('ham', pick(['Khoan. KHOAN. Đây KHÔNG phải hạt.', 'Vị này… quen quen… Ọe.', 'Hậu vị kéo dài. Quá dài.', 'Tôi vừa ăn quá khứ của chính mình.']), 3); if (G.s.ate === 1) snap('Vị lạ mà quen'); toast('+12 sức lực: vitamin B tự sản tự tiêu'); }
function tube(dt, mv) { // ống chui: chỉ vào được hai đầu, thành ống là tường thật
  const T = TUBE, r = .68, lx = P.pos.x - T.x, lz = P.pos.z - T.z, al = Math.abs(lx), side = Math.sign(lx) || 1; if (P.pos.y > 2.6) { P.inTube = false; return; }
  if (P.inTube) { if (al > T.hl + .55) { P.inTube = false; return; } if (P.stuck) { P.pos.x = T.x + P.stuckS * (T.hl - .1); P.vel.x = 0; if (hits.has('act') || hits.has('jump')) { P.wrig = (P.wrig || 0) + 1; Snd.squeak(); ham.sqv = 5; G.shake = .12; if (P.wrig >= 6) { P.stuck = false; P.wrig = 0; P.inTube = false; const l = Math.min(4, G.s.cheeks); stat('cheeks', -l); G.s.inPoo = Math.min(G.s.inPoo || 0, G.s.cheeks); spitSeeds(l); Snd.cork(); G.shake = .4; P.pos.x = T.x + P.stuckS * (T.hl + 1.2); P.vel.set(P.stuckS * 13, 0, 0); P.fling = .5; P.vy = 6; big('BỤP!', .8); stat('joy', 8); $('push2').hidden = true; } } if (P.stuck) { $('push2').hidden = false; $('push2').querySelector('s').style.width = P.wrig / 6 * 100 + '%'; } }
    P.pos.z = T.z + clamp(lz, -.5, .5); if (!P.stuck && G.s.cheeks >= 13 && al < T.hl && al > T.hl - .5 && !G.noStuck) { P.stuck = true; P.stuckS = side; P.wrig = 0; P.yaw = side > 0 ? -PI / 2 : PI / 2; Snd.squeak(); bark('ham', 'Má to quá… KẸT RỒI!', 2.4); snap('Tham thì kẹt'); } if (Math.random() < dt * 3 && mv) Snd.tubeStep(); return; }
  if (al > T.hl + r || Math.abs(lz) > T.r + r) return;
  if (al > T.hl - .1 && Math.abs(lz) < 1.05) { P.pos.z = T.z + damp(lz, 0, 9, dt); if (Math.abs(lz) < .75) P.inTube = true; return; }
  resolve(P.pos, [{ b: [T.x - T.hl, T.x + T.hl, T.z - T.r, T.z + T.r] }], r);
}
function eat() { const s = G.s; if (s.cheeks < 1) { bark('ham', pick(['Má rỗng. Đời cũng rỗng.', 'Hết hạt. Chỉ còn không khí và nỗi buồn.'])); return; } if ((s.inPoo || 0) > 0 && Math.random() < Math.max(.4, s.inPoo / s.cheeks)) return eatPoo(); ham.eatT = .8; stat('gut', 9); stat('cheeks', -1); stat('full', 11); stat('joy', 2); bump('eat'); ham.chew = .5; Snd.munch(); puff(P.pos.clone().add(V(Math.sin(P.yaw), .9, Math.cos(P.yaw))), 4, 0x26201c, { up: 2.5, spread: 1.5, size: .4 }); }
function ballStep(dt, d, mv) {
  const v = P.vel, inv = P.stink > 0 ? -1 : 1; P.stink = Math.max(0, (P.stink || 0) - dt); if (P.stun <= 0) { v.x += d.x * 27 * dt * inv; v.z += d.z * 27 * dt * inv; } const f = Math.exp(-(mv ? .9 : 1.5) * dt); v.x *= f; v.z *= f; const sp = Math.hypot(v.x, v.z); if (sp > 15) { v.x *= 15 / sp; v.z *= 15 / sp; }
  const bx = P.pos.x, bz = P.pos.z; P.pos.x += v.x * dt; P.pos.z += v.z * dt; const ax = P.pos.x, az = P.pos.z, h = resolve(P.pos, FLOOR_COL, 1.75); let nx = P.pos.x - ax, nz = P.pos.z - az; const cx = clamp(P.pos.x, -FW + 1.8, FW - 1.8), cz = clamp(P.pos.z, -FD + 1.8, FD - 1.8); nx += cx - P.pos.x; nz += cz - P.pos.z; P.pos.x = cx; P.pos.z = cz; const nl = Math.hypot(nx, nz);
  if (nl > 1e-4) { nx /= nl; nz /= nl; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.75 * vn * nx; v.z -= 1.75 * vn * nz; if (vn < -4) { Snd.bump(); G.shake = Math.min(.5, -vn * .03); puff(P.pos, 5, 0xffffff, { size: .6 }); bump('bonk'); if (h && h.k === 'lego') { bark('ham', pick(['LEGO!!! Sen ơi mày khổ rồi.', 'Cạnh nhọn! Cạnh nhọn!'])); } } } }
  if (hits.has('jump') && P.pos.y <= 1.76) { P.vy = 8; Snd.jump(); } P.vy -= 24 * dt; P.pos.y += P.vy * dt; if (P.pos.y < 1.75) { P.pos.y = 1.75; P.vy = P.vy < -5 ? -P.vy * .35 : 0; }
  ball.position.copy(P.pos); const ds = V(P.pos.x - bx, 0, P.pos.z - bz), l = ds.length(); if (l > 1e-5) ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(ds.z / l, 0, -ds.x / l), l / 1.75)); if (sp > .8) P.yaw = dampA(P.yaw, Math.atan2(v.x, v.z), 8, dt); ham.root.position.set(P.pos.x, P.pos.y - 1.5, P.pos.z); ham.root.rotation.set(P.stun > 0 ? G.t * 14 : 0, P.yaw, 0); ham.speed = sp; ham.pose = 'idle'; ham.face = P.stun > 0 ? 'x' : P.stink > 0 ? 'x' : sp > 9 ? 'wide' : 'open'; zone = null;
}

/* ---------- camera ---------- */
const shot = (p, l, k = 3) => { cam.mode = 'shot'; cam.tp.copy(p); cam.tl.copy(l); cam.k = k; };
const follow = () => { cam.mode = 'follow'; cam.k = 5; };
const _v = V(), _w = V();
function camera_(dt) {
  if (cam.mode === 'follow') { const fl = P.state === 'ball', port = innerWidth < innerHeight ? 1.35 : 1, D = cam.dist * (fl ? 1.55 : 1) * port, near = fl ? 0 : Math.max(0, P.pos.z - 1), p = clamp(cam.pitch + near * .06, .12, 1.25); const L = _w.copy(P.pos).add(V(0, fl ? 1 : 2.1, -near * .22)); cam.tl.copy(L); cam.tp.set(L.x + Math.sin(cam.yaw) * Math.cos(p) * D, L.y + Math.sin(p) * D, L.z + Math.cos(cam.yaw) * Math.cos(p) * D); if (!fl) cam.tp.x = clamp(cam.tp.x, -28, 28); }
  dampV(cam.pos, cam.tp, cam.k, dt); dampV(cam.look, cam.tl, cam.k * 1.5, dt); G.shake = Math.max(0, G.shake - dt * 1.4); const sh = REDUCED ? 0 : G.shake; camera.position.copy(cam.pos).add(_v.set(rand(-sh, sh), rand(-sh, sh), 0)); camera.lookAt(cam.look); const zf = cam.zoom || 1; if (Math.abs(camera.zoom - zf) > .001) { camera.zoom = zf; camera.updateProjectionMatrix(); }
}
// zoom sốc: cắt cảnh cái đùng vào mặt ai đó rồi trả máy quay về
async function punch(who = 'ham', t = 1) {
  const old = [cam.mode, cam.tp.clone(), cam.tl.clone(), cam.k, cam.pos.clone(), cam.look.clone()]; let y, at, p;
  if (who === 'ham') { if (P.state === 'free') { // quay mặt hamster về hướng không bị vật gì che máy
      const cols = [...CAGE_COL, { b: [-3.3, 2.7, -7.2, -4] }, { b: [-12.7, -7.7, 3.3, 7.5] }, { x: 7.3, z: 4.5, r: .9 }]; if (G.pomCol) cols.push({ x: pom.position.x, z: pom.position.z, r: 1.5 });
      const free = a => [1.6, 2.6, 3.6, 4.4].every(d => { const q = { x: P.pos.x + Math.sin(a + .2) * d, z: P.pos.z + Math.cos(a + .2) * d }; return Math.abs(q.x) < CW + 1.5 && q.z < CD + 3 && q.z > -CD + .4 && !resolve(q, cols, .5); }), c = [P.yaw, 0, .7, -.7, 1.4, -1.4, 2.2, -2.2].find(free); P.yaw = c ?? 0; ham.root.rotation.y = P.yaw; }
    y = ham.root.rotation.y; at = ham.root.position.clone().add(V(Math.sin(y) * .7, P.dead ? .5 : .95, Math.cos(y) * .7)); p = at.clone().add(V(Math.sin(y + .22) * 4.1, .55, Math.cos(y + .22) * 4.1)); } else { const h = who === 'cat' ? cat.root.position.clone().add(cat.head.position) : (who === 'me' ? phone.position.clone().add(V(0, 2, 0)) : speaker(who).head.position.clone().add(speaker(who).root.position)); at = h; p = h.clone().add(V(1.4, .4, 17)); }
  shot(p, at, 60); snapCam(); cam.zoom = 1.12; Snd.boom(); let a = 0; await until(dt => { a += dt; cam.zoom = 1.12 + a * .16; return a >= t; }); cam.zoom = 1; [cam.mode, cam.tp, cam.tl, cam.k, cam.pos, cam.look] = old;
}
const snapCam = () => { cam.pos.copy(cam.tp); cam.look.copy(cam.tl); };
function toScreen(v) { _v.copy(v).project(camera); return { x: (_v.x * .5 + .5) * innerWidth, y: (-_v.y * .5 + .5) * innerHeight, ok: _v.z < 1 }; }
function overlays(dt) {
  if (bigT > 0 && (bigT -= dt) <= 0) $('big').hidden = true;
  const pr = $('prompt'); if (zone && !UI.open && !G.lock) { const l = Tr(zone.label()), p = toScreen(_w.copy(P.pos).add(V(0, 2.5, 0))); if (pr.k !== l) { pr.k = l; pr.innerHTML = `<kbd class="kb">E</kbd>${esc(l)}`; } pr.hidden = false; pr.style.left = clamp(p.x, 90, innerWidth - 90) + 'px'; pr.style.top = p.y + 'px'; } else pr.hidden = true;
  for (let i = barks.length - 1; i >= 0; i--) { const b = barks[i]; b.l -= dt; if (b.l <= 0) { b.el.remove(); barks.splice(i, 1); continue; } if (b.who === 'sen') _w.copy(sen.head.position).add(M.on ? V(sen.pose === 'sleep' ? 3 : 11, sen.pose === 'sleep' ? 7.5 : 1.5, 2) : V(0, 7, 2)); else if (b.who === 'me') _w.copy(phone.position).add(V(0, 11, 2)); else if (b.who === 'prof') _w.set(20, 13.5, -13); else if (b.who === 'meo') _w.copy(cat.root.position).add(cat.head.position).add(V(0, 6, 0)); else _w.copy(ham.root.position).add(V(0, zone ? 3.4 : 2.4, 0)); const p = toScreen(_w), hw = b.el.offsetWidth / 2 + 8; b.el.style.left = clamp(p.x, hw, innerWidth - hw) + 'px'; b.el.style.top = clamp(p.y, b.el.offsetHeight + 60, innerHeight - 40) + 'px'; const pip = b.who === 'sen' && !$('pip').hidden; b.el.classList.toggle('up', pip); if (pip) { const q = $('pip').getBoundingClientRect(); b.el.style.left = clamp((q.left + q.right) / 2, hw, innerWidth - hw) + 'px'; b.el.style.top = q.bottom + b.el.offsetHeight + 18 + 'px'; } }
}

/* ---------- vòng lặp ---------- */
let amb = 8;
const LOOKS = V();
function step(dt) {
  G.t += dt; readInput(); const s = G.s;
  if (G.on && !M.on && !G.lock && G.freeRules && !G.night) { stat('full', -.5 * dt); stat('gut', .5 * dt); stat('joy', -.22 * dt); if (P.state === 'free' && inp.mag < .12) stat('fit', 1.2 * dt); }
  player(dt); const lk = P.state === 'gone' ? LOOKS.set(0, 1, 8) : LOOKS.copy(ham.root.position); for (const h of [sen, vet]) h.look.lerp(h.lookAt || lk, 1 - Math.exp(-6 * dt)); mom.look.set(0, 0, 30); cat.look.copy(lk);
  ham.update(dt); sen.update(dt); hand.update(dt); if (vet.root.visible) vet.update(dt); if (cat.y > -20 || cat.root.visible) cat.update(dt); if (W.print.material.opacity > 0) W.print.material.opacity -= dt * .16; if (W.beamT > 0) { W.beamT -= dt; W.beam.material.opacity = Math.min(1, W.beamT) * .34; W.beam.visible = W.beamT > 0; }
  for (const p of poops) if (p.live) { p.v.y -= 22 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.v.z * dt * 2; const q = p.m.position; if (Math.abs(q.x) > CW - .4) { q.x = clamp(q.x, -CW + .4, CW - .4); p.v.x *= -.5; } if (Math.abs(q.z) > CD - .4) { q.z = clamp(q.z, -CD + .4, CD - .4); p.v.z *= -.5; } const g = groundH(q.x, q.z) + .18; if (q.y < g) { q.y = g; if (p.v.y < -2) { p.v.y *= -.4; p.v.x *= .6; p.v.z *= .6; } else { p.live = false; } } }
  for (const p of puddles) { const k = 1 - Math.exp(-3 * dt); p.scale.x += (p.tr - p.scale.x) * k; p.scale.y += (p.tr * .8 - p.scale.y) * k; }
  phone.position.y = damp(phone.position.y, phone.userData.y, 4, dt); phone.visible = phone.position.y > -24; if (phone.visible) mom.update(dt);
  if (P.state !== 'wheel') W.wheel.rotation.z += (ham.wheelV = damp(ham.wheelV || 0, 0, 1.2, dt)) * dt / 2.75;
  W.door.rotation.y = damp(W.door.rotation.y, W.doorOpen ? -2 : 0, 3, dt); W.doorHole.visible = !!W.doorOpen;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.v.y -= p.g * dt; p.m.position.addScaledVector(p.v, dt); if (p.seed) { p.m.rotation.x += dt * 9; if (p.m.position.y < .1) { p.m.position.y = .1; p.v.set(0, 0, 0); } } else { p.m.quaternion.copy(camera.quaternion); p.m.material.opacity = clamp(p.l / p.L, 0, 1); } if ((p.l -= dt) <= 0) { p.m.removeFromParent(); if (!p.seed) p.m.material.dispose(); parts.splice(i, 1); } }
  if (M.on) M.step(dt); for (const w of [...waiters]) { if (w.id !== G.run) { waiters.splice(waiters.indexOf(w), 1); continue; } if (w.fn(dt)) { const i = waiters.indexOf(w); if (i >= 0) waiters.splice(i, 1); w.r(); } }
  if (candle.visible) candle.flame.scale.set(1 + Math.sin(G.t * 21) * .12, 1 + Math.sin(G.t * 17) * .18, 1); lightStep(dt); const c = P.state === 'ball' ? P.pos : _w.set(0, 0, 0); sun.position.copy(SUNP).add(c); sun.target.position.copy(c); camera_(dt); UI.tick(dt); if (G.on) { hud(dt); overlays(dt); } hits.clear();
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 62 : 50; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
// khung nhỏ quay riêng mặt sen khi nó làm trò mà bạn đang mải chạy
const pipCam = new THREE.PerspectiveCamera(36, 4 / 3, .5, 160);
function draw() {
  renderer.render(scene, camera); const el = $('pip'), on = G.pip && G.on && !G.lock && sen.root.visible && P.state !== 'ball'; el.hidden = !on; if (!on) return;
  const b = el.getBoundingClientRect(), h = sen.head.position; pipCam.position.set(h.x + 2.5, h.y - .5, h.z + 27); pipCam.lookAt(h.x, h.y - 3.2, h.z); pipCam.aspect = b.width / b.height; pipCam.updateProjectionMatrix();
  const y = innerHeight - b.bottom, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); renderer.setScissor(b.left, y, b.width, b.height); renderer.setViewport(b.left, y, b.width, b.height); renderer.render(scene, pipCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.shadowMap.autoUpdate = sh;
}
let last = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); if (G.paused || document.hidden) return; step(dt); draw();
  if (raw < .4) { slow = lerp(slow || raw, raw, .04); if (++frames > 90 && slow > .034 && renderer.getPixelRatio() > .8) { renderer.setPixelRatio(Math.max(.75, renderer.getPixelRatio() * .8)); resize(); frames = 0; slow = 0; } }
}

/* ---------- tờ giấy lớn (menu, tổng kết) ---------- */
function sheet(html, cls = '') { const s = $('sheet'); s.className = cls; s.innerHTML = '<div>' + html + '</div>'; s.hidden = false; s.scrollTop = 0; return s; }
const closeSheet = () => { $('sheet').hidden = true; canvas.focus({ preventScroll: true }); };
function pause(v) { if (!G.on || (v && !$('sheet').hidden)) return; G.paused = v; keys.clear(); if (v) { Snd.hum(false); const s = sheet(`<h2>${Tr('Tạm nghỉ')}</h2><p>${Tr('Con sen cũng đứng hình theo. Tranh thủ ngắm nó im lặng đi, hiếm lắm.')}</p><div class="row"><button class="btn red" id="pGo">${Tr('Chơi tiếp')}</button><button class="btn pale" id="pMenu">${Tr('Về màn hình chính')}</button></div>`); s.querySelector('#pGo').onclick = () => pause(false); s.querySelector('#pMenu').onclick = () => { G.paused = false; toMenu(); }; s.querySelector('#pGo').focus(); } else { closeSheet(); if (G.humming) Snd.hum(true); } }
$('bPause').onclick = () => pause(true); $('bMute').onclick = () => { Snd.init(); Snd.setMute(!Snd.muted); $('wav').style.display = Snd.muted ? 'none' : ''; };
addEventListener('visibilitychange', () => { if (document.hidden) Snd.hum(false); });
