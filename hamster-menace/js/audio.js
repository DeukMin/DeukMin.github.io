// Âm thanh tổng hợp bằng WebAudio, không cần file.
const Snd = (() => {
  let ac, master, musicG, muted = false, mode = 'day', nextT = 0, beat = 0, noiseBuf, humN;
  const init = () => {
    if (ac) { ac.resume?.(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination); musicG = ac.createGain(); musicG.gain.value = .3; musicG.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      nextT = ac.currentTime + .1;
    } catch (e) { ac = null; }
  };
  const tone = (f, d = .15, { type = 'sine', v = .3, to, at = 0, out, a = .005 } = {}) => {
    if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out || master); o.start(t); o.stop(t + d + .03);
  };
  const noise = (d = .1, { f = 2000, q = 1, v = .3, at = 0, to } = {}) => {
    if (!ac || muted) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  };
  const S = {
    munch: () => { noise(.06, { f: 1800, v: .35 }); noise(.06, { f: 1400, v: .3, at: .09 }); }, pop: () => tone(520, .09, { to: 980, v: .22 }), step: () => noise(.03, { f: 900, v: .07 }),
    squeak: () => tone(1500 + rand(500), .11, { to: 2300, v: .13, type: 'triangle' }), angry: () => { for (let i = 0; i < 3; i++) tone(1900, .07, { to: 1200, at: i * .08, v: .14, type: 'square' }); }, wheel: () => tone(rand(620, 700), .12, { to: 900, v: .09, type: 'sawtooth' }),
    slam: () => { tone(95, .28, { to: 38, v: .7 }); noise(.15, { f: 300, v: .45 }); }, bump: () => tone(170, .1, { to: 80, v: .35 }), jump: () => tone(300, .16, { to: 620, v: .16 }), coin: () => { tone(880, .09, { v: .16, type: 'triangle' }); tone(1320, .2, { v: .16, at: .08, type: 'triangle' }); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .24, { at: i * .1, v: .22, type: 'triangle' })), lose: () => [392, 370, 349, 262].forEach((f, i) => tone(f, i === 3 ? .7 : .24, { at: i * .24, v: .18, type: 'sawtooth' })),
    alert: () => { tone(740, .12, { v: .25, type: 'square' }); tone(740, .16, { at: .16, v: .25, type: 'square' }); }, meow: () => { tone(420, .35, { to: 820, v: .2, type: 'sawtooth' }); tone(800, .4, { to: 380, v: .18, at: .33, type: 'sawtooth' }); }, hiss: () => noise(.6, { f: 5200, v: .4 }),
    shutter: () => { noise(.04, { f: 4500, v: .5 }); noise(.05, { f: 2600, v: .4, at: .09 }); }, kiss: () => { noise(.08, { f: 900, to: 3000, v: .4 }); tone(700, .1, { to: 1500, v: .2 }); }, spit: () => { for (let i = 0; i < 9; i++) tone(rand(500, 900), .07, { to: 300, at: i * .06, v: .15 }); },
    snore: () => { noise(.8, { f: 160, to: 280, v: .3, q: 3 }); noise(.7, { f: 700, to: 300, v: .05, q: 2, at: .9 }); }, sob: () => { for (let i = 0; i < 3; i++) tone(rand(300, 360), .2, { to: 230, at: i * .24, v: .15, type: 'triangle' }); }, ring: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 990 : 784, .1, { at: i * .11, v: .15, type: 'square' }); }, whoosh: () => noise(.35, { f: 400, to: 2200, v: .22 }), tick: () => tone(1200, .04, { v: .15, type: 'square' }), spit1: () => { noise(.09, { f: 1500, to: 3600, v: .32 }); tone(420, .1, { to: 1100, v: .2 }); }, thwack: () => { tone(330, .07, { to: 120, v: .4, type: 'triangle' }); noise(.05, { f: 2400, v: .35 }); }, gulp: () => { tone(300, .12, { to: 130, v: .4 }); tone(180, .16, { to: 420, v: .35, at: .16 }); }, goat: () => { for (let i = 0; i < 9; i++) tone(430 + (i % 2) * 60, .07, { at: i * .07, v: .13, type: 'sawtooth' }); }, alarm: () => { for (let i = 0; i < 16; i++) tone(i % 2 ? 2100 : 1700, .05, { at: i * .06, v: .12, type: 'square' }); }, glass: () => { tone(1900, .16, { to: 1500, v: .16 }); tone(2700, .2, { v: .08, at: .02 }); }, splat: () => noise(.2, { f: 700, to: 200, v: .5 }),
    fart: (k = .5) => { const d = .18 + k * .9, n = Math.floor(d / .034); for (let i = 0; i < n; i++) { const u = i / n; tone((92 + k * 26 - u * 34) * rand(.86, 1.16), .045, { at: i * .034 * rand(.9, 1.1), v: .26 * (1 - u * .5), type: 'sawtooth', to: 55 }); if (i % 2) noise(.04, { f: 260 + rand(160), at: i * .034, v: .16, q: 2 }); } if (k > .7) tone(420, .22, { at: d, to: 900, v: .07, type: 'square' }); },
    plop: () => { tone(260, .06, { to: 900, v: .35 }); noise(.09, { f: 1100, v: .18, at: .05 }); }, flush: (at = 0) => { noise(1.3, { f: 900, to: 260, v: .3, q: .6, at }); noise(.9, { f: 400, to: 1500, v: .12, q: 1.5, at: at + .6 }); }, strain: p => tone(300 + p * 520, .2, { to: 340 + p * 700, v: .09, type: 'sawtooth' }),
    choir: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, 1.9, { v: .1, a: .25, type: 'triangle' }); tone(f * 1.006, 1.9, { v: .07, a: .3, type: 'sine', at: i * .03 }); }), boom: () => { tone(74, 1.15, { to: 30, v: .95 }); tone(148, .5, { to: 44, v: .4, type: 'triangle' }); noise(.12, { f: 180, v: .6 }); },
    cork: () => { tone(180, .07, { to: 1100, v: .5 }); noise(.05, { f: 1400, v: .4 }); }, tubeStep: () => tone(rand(240, 300), .07, { to: 200, v: .09, type: 'triangle' }), gag: () => { tone(210, .3, { to: 95, v: .28, type: 'sawtooth' }); noise(.3, { f: 500, to: 220, v: .2, at: .1 }); tone(170, .35, { to: 70, v: .25, type: 'sawtooth', at: .36 }); },
    scrape: () => { for (let i = 0; i < 9; i++) tone(rand(1500, 2100) - i * 60, .09, { at: i * .085, v: .07, type: 'sawtooth', to: 1300 }); }, bubble: () => { tone(500, .05, { to: 1500, v: .3 }); noise(.04, { f: 3000, v: .3, at: .03 }); }, sneeze: () => { noise(.5, { f: 900, to: 2600, v: .16, q: 1 }); noise(.4, { f: 2400, to: 500, v: .75, q: .5, at: .62 }); tone(300, .3, { to: 120, v: .35, type: 'sawtooth', at: .62 }); }, drum: () => { tone(200, .09, { to: 120, v: .4 }); tone(170, .09, { to: 100, v: .4, at: .14 }); noise(.45, { f: 6500, v: .3, at: .34, q: .4 }); },
    brush: () => { for (let i = 0; i < 6; i++) noise(.07, { f: i % 2 ? 3200 : 2500, v: .16, at: i * .11 }); }, thunder: () => { noise(1.4, { f: 160, to: 60, v: .8, q: .5 }); tone(60, 1.2, { to: 28, v: .4 }); }, down: () => tone(440, .7, { to: 60, v: .25, type: 'sawtooth' })
  };
  const VO = { sen: [140, 45, 'sawtooth', .07], me: [265, 70, 'sawtooth', .06], ham: [1150, 420, 'triangle', .08], meo: [480, 120, 'sawtooth', .05], prof: [98, 18, 'sawtooth', .09], vet: [115, 26, 'sawtooth', .08], nar: [0, 0, 'sine', 0] };
  S.babble = who => { const [f, r, ty, v] = VO[who] || VO.nar; if (v) { const b = f + rand(-r, r); tone(b, .075, { to: b * rand(.85, 1.2), type: ty, v }); } };
  S.hum = on => { if (!ac) return; if (on && !humN) { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 88; o2.type = 'sawtooth'; o2.frequency.value = 176.5; g.gain.value = .05; o.connect(g); o2.connect(g); g.connect(master); o.start(); o2.start(); humN = { o, o2, g }; } else if (!on && humN) { humN.o.stop(); humN.o2.stop(); humN = null; } };
  S.humVol = v => { if (humN) humN.g.gain.value = v; };
  const CH = { day: [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [67, 71, 74, 79]], night: [[57, 64, 69, 72], [53, 60, 65, 69], [50, 57, 62, 65], [52, 59, 64, 68]], panic: [[57, 60, 64, 69], [58, 62, 65, 70], [57, 60, 64, 69], [56, 59, 64, 68]], sad: [[57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [52, 56, 59, 64]] }, hz = m => 440 * 2 ** ((m - 69) / 12);
  setInterval(() => {
    if (!ac || muted || mode === 'off' || document.hidden) { if (ac) nextT = ac.currentTime + .1; return; }
    const sp = { day: .24, night: .42, panic: .145, sad: .44 }[mode]; if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .3) {
      const c = CH[mode][Math.floor(beat / 8) % 4], i = beat % 8, at = nextT - ac.currentTime, o = { at, out: musicG };
      if (mode === 'sad') { if (i % 2 === 0) tone(hz(c[(i / 2) % 4]), .7, { ...o, v: .2, type: 'sawtooth', a: .12 }); if (i === 0) tone(hz(c[0] - 12), 3, { ...o, v: .25, type: 'triangle', a: .2 }); }
      else { const pat = [0, 2, 1, 3, 2, 1, 3, 2]; if (mode !== 'night' || i % 2 === 0 || Math.random() < .3) tone(hz(c[pat[i]] + (mode === 'night' ? 12 : 0)), mode === 'night' ? .9 : .28, { ...o, v: .26, type: 'triangle' }); if (i % 4 === 0) tone(hz(c[0] - 24 + (i ? 7 : 0)), .3, { ...o, v: .45 }); if (mode !== 'night' && i % 2) tone(hz(c[1] + 12), .05, { ...o, v: .1, type: 'square' }); if (mode === 'day' && Math.random() < .22) tone(hz(pick(c) + 12), .22, { ...o, v: .2 }); }
      beat++; nextT += sp;
    }
  }, 90);
  return Object.assign(S, { init, wake: () => { if (ac && ac.state !== 'running') ac.resume?.(); }, sleep: () => ac?.suspend?.(), music: m => mode = m, setMute: m => { muted = m; if (master) master.gain.value = m ? 0 : .5; if (m) S.hum(false); }, get muted() { return muted; } });
})();
