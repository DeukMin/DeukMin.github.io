import * as THREE from 'three';
import { State } from './state.js';
import { SCENE, SCENES } from './scenes.js';
import { VISUALS } from './visuals.js';
import { Engine } from './engine.js';
import { Music } from './audio.js';
import { Show } from './show.js';
import { UI, store } from './ui.js';
import { keep } from './host.js';
import { Tuner } from './tune.js';
import { Film } from './film.js';

const $ = (s) => document.querySelector(s), start = $('#start'), say = (t) => (start.querySelector('span').textContent = t);
const fail = (t) => { say(t); start.disabled = true; $('#intro').classList.remove('gone'); };

async function boot() {
  const canvas = $('#stage'), test = document.createElement('canvas').getContext('webgl2'); if (!test) return fail('Trình duyệt chưa bật WebGL 2');
  const dbg = test.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? test.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''; test.getExtension('WEBGL_lose_context')?.loseContext(); const phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820, weak = /swiftshader|llvmpipe|basic render/i.test(gpu), mid = /intel|mali|adreno|powervr|apple gpu/i.test(gpu) && !/arc|iris xe max/i.test(gpu);
  let level = store.get('quality', null) || (weak ? 'low' : phone ? 'low' : mid && !/apple m/i.test(gpu) ? 'mid' : 'high'); if (window.LEVEL) level = window.LEVEL;
  await Promise.race([Promise.all(['900 40px Archivo', '400 40px "Black Han Sans"', '900 40px "Big Shoulders Display"', '800 40px "Be Vietnam Pro"'].map((f) => document.fonts.load(f, 'BYEOL 별 Ấ').catch(() => {}))), new Promise((r) => setTimeout(r, 2500))]);
  const state = new State(), engine = new Engine(canvas, state, level), music = new Music(), show = new Show(state, engine, music); state.holdOn = false; state.apply(SCENE.space.look, { by: 'cue' }); show.scene = 'space'; state.apply({ perf: { members: 7, dancers: 48, dance: 'pop' } }, { by: 'cue' });
  const app = { state, engine, music, show, THREE, safe: store.get('safe', matchMedia('(prefers-reduced-motion:reduce)').matches) }; app.film = new Film(engine, show, music); engine.led.film = app.film; const ui = new UI(app); window.byeol = { ...app, ui };
  const safe = $('#safe'); safe.checked = ui.safe; const setSafe = () => { ui.safe = engine.safe = safe.checked; store.set('safe', ui.safe); }; safe.onchange = setSafe; setSafe();
  ui.startApp = (playNow) => { if (show.started) return; show.started = true; engine.camera.lobby = false; $('#intro').classList.add('gone'); if (playNow) ui.togglePlay(); };
  engine.camera.lobby = true; ui.setQuality = (q) => { store.set('quality', q); engine.setQuality(q); tuner.hold(); };
  start.onclick = async () => { start.disabled = true; say('Đang tải nhạc'); await music.unlock(); const ok = await ui.pickSong(show.track, true); if (!ok) { start.disabled = false; say('Thử lại'); show.started = false; $('#intro').classList.remove('gone'); } };

  const view = $('#view'), size = () => engine.resize(view.clientWidth, view.clientHeight, devicePixelRatio || 1); new ResizeObserver(size).observe(view); size();
  // state survives a page update
  keep(() => ({ v: state.snapshot(), scene: show.scene, auto: show.auto }), (d) => { if (d.v) { state.apply(d.v, { by: 'cue' }); show.scene = d.scene; } });

  // compile what the opening needs, then the rest in the background
  const first = ['wormhole', 'galaxy', 'ribbons', 'stripes', 'cam']; if (!window.__STILL) { let n = 0; await engine.precompile(first, (p) => say('Đang dựng sân khấu ' + Math.round(p * 60) + '%')); await engine.warmScene((p) => say('Đang dựng sân khấu ' + Math.round(60 + p * 40) + '%')); }
  start.disabled = false; say('Mở màn'); $('#start').classList.add('ok');

  let last = performance.now(); const tuner = new Tuner(engine, !!store.get('quality', null));
  const frame = (now) => {
    requestAnimationFrame(frame); const gap = (now - last) / 1000, dt = Math.min(0.1, gap); last = now; if (document.hidden) return; show.tick(dt); ui.film.tick(dt); engine.update(dt, show.clock); tuner.draw(() => engine.render()); ui.tick(now); const fps = tuner.frame(gap, size); if (fps !== null) { ui.fps = fps; if (ui.tab === 'cam') ui.dirty = true; }
  };
  if (window.__STILL) { window.step = (dt, n = 1) => { for (let i = 0; i < n; i++) { show.tick(dt); ui.film.tick(dt); engine.update(dt, show.clock); } engine.render(); ui.tick(performance.now()); }; window.ready = true; return; }
  requestAnimationFrame((t) => { last = t; frame(t); }); window.ready = true;
  await engine.precompile(VISUALS.map((v) => v.id).filter((v) => !first.includes(v)));
}
boot().catch((e) => { console.error(e); fail('Không dựng được sân khấu. Tải lại trang để thử lại.'); });
