// Sân khấu: chuồng trên bàn học (cage) và sàn phòng (floor).
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const coarse = matchMedia('(pointer:coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = .96;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xffd98f); scene.fog = new THREE.Fog(0xffd98f, 60, 150);
const camera = new THREE.PerspectiveCamera(50, 1, .1, 260);

const hemi = new THREE.HemisphereLight(0xfff4dc, 0xb98a5a, 1.5), sun = new THREE.DirectionalLight(0xfff0cf, 2.6), lamp = new THREE.PointLight(0xffb45e, 0, 90, 1.1), rim = new THREE.DirectionalLight(0xbfe6ff, .5);
sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 5;
lamp.position.set(-21, 19, -6); rim.position.set(20, 14, -30); scene.add(hemi, sun, sun.target, lamp, rim);
const SUNP = V(-16, 34, 22);

const cage = group(), room = group(), floor = group(); scene.add(cage, room, floor); floor.visible = false;
const CW = 13, CD = 8; // nửa rộng, nửa sâu chuồng
const W = { seeds: [], pellets: 0 };

/* ---------- chuồng ---------- */
{
  const rimM = mat(C.coral, { roughness: .45 }), bed = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f2d9a4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = pick(['#e8c786', '#fbe9c2', '#d9b26c', '#f7e0ae']); c.save(); c.translate(rand(w), rand(h)); c.rotate(rand(6)); c.fillRect(0, 0, rand(6, 18), rand(2, 5)); c.restore(); } }, [4, 2.5]);
  const fl = mesh(new THREE.PlaneGeometry(CW * 2, CD * 2, 40, 24), new THREE.MeshStandardMaterial({ map: bed, roughness: 1 })); fl.rotation.x = -PI / 2; fl.castShadow = false; const p = fl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.7) * Math.cos(p.getY(i) * 1.3) * .06); fl.geometry.computeVertexNormals(); cage.add(fl);
  // mùn cưa
  const n = coarse ? 500 : 1000, sh = new THREE.InstancedMesh(new THREE.TorusGeometry(.2, .035, 4, 7, 2.4), new THREE.MeshStandardMaterial({ roughness: 1 }), n), d = new THREE.Object3D(), c = new THREE.Color(); sh.geometry.scale(1, 1, 2.6);
  for (let i = 0; i < n; i++) { d.position.set(rand(-CW + .4, CW - .4), rand(0, .09), rand(-CD + .4, CD - .4)); d.rotation.set(rand(6), rand(6), rand(6)); d.scale.setScalar(rand(.6, 1.3)); d.updateMatrix(); sh.setMatrixAt(i, d.matrix); sh.setColorAt(i, c.set(pick(['#f6dca6', '#eec584', '#fff0cf', '#dfb673']))); } sh.receiveShadow = true; sh.castShadow = false; cage.add(sh);
  for (const [w, dd, x, z] of [[CW * 2 + 1.2, .6, 0, CD + .3], [CW * 2 + 1.2, .6, 0, -CD - .3], [.6, CD * 2, CW + .3, 0], [.6, CD * 2, -CW - .3, 0]]) cage.add(mesh(G_.box(w, 1.7, dd, .25), rimM, x, .15, z));
  cage.add(mesh(G_.box(CW * 2 + 1.2, .5, CD * 2 + 1.2, .2), rimM, 0, -.4, 0));
  const glass = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: .085, roughness: .05, depthWrite: false, side: THREE.DoubleSide }), H = 7.5;
  const pane = (w, x, z, ry) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, H), glass); g.position.set(x, 1 + H / 2, z); g.rotation.y = ry; cage.add(g); return g; };
  pane(CW * 2, 0, -CD - .3, 0); pane(CW * 2, 0, CD + .3, 0); pane(CD * 2, -CW - .3, 0, PI / 2); W.doorPane = pane(CD * 2, CW + .3, 0, PI / 2);
  const post = mat(0xffffff, { roughness: .4 }); for (const x of [-1, 1]) for (const z of [-1, 1]) cage.add(mesh(G_.cyl(.2, .2, H, 14), post, x * (CW + .3), 1 + H / 2, z * (CD + .3)));
  for (const x of [-1, 1]) { const b = mesh(G_.cyl(.2, .2, CD * 2 + .6, 14), post, x * (CW + .3), 1 + H, 0); b.rotation.x = PI / 2; cage.add(b); }
  // cửa chuồng mở (ngày 7)
  W.door = group(mesh(G_.box(.3, 4.2, 4, .12), mat(C.sun), 0, 2.1, 2)); W.door.position.set(CW + .4, .9, -1); cage.add(W.door); W.doorHole = mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xfff6c9, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }), CW + .1, 2.6, 1, false); W.doorHole.rotation.y = PI / 2; W.doorHole.visible = false; cage.add(W.doorHole);

  // nhà gỗ
  const wt = woodTex('#d99a5b', '#7a4618', [1, 1], 5), wm = new THREE.MeshStandardMaterial({ map: wt, roughness: .85 }), H1 = 3.4, house = group(); house.position.set(-9.4, 0, -5);
  const front = new THREE.Shape(); front.moveTo(-2.6, 0); front.lineTo(2.6, 0); front.lineTo(2.6, H1); front.lineTo(0, H1 + 1.9); front.lineTo(-2.6, H1); front.closePath(); const back = front.clone(), hole = new THREE.Path(); hole.absarc(0, 1.35, 1.35, 0, PI, false); hole.lineTo(-1.35, .02); hole.lineTo(1.35, .02); front.holes.push(hole);
  const ex = (s, z) => { const g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 5, u.getY(i) / 5); const m = mesh(g, wm, 0, 0, z); return m; };
  house.add(ex(front, 2.1), ex(back, -2.4)); for (const s of [-1, 1]) { house.add(mesh(G_.box(.3, H1, 4.4, .05), wm, s * 2.45, H1 / 2, 0)); const r = mesh(G_.box(3.75, .35, 5.6, .12), mat(C.teal, { roughness: .6 }), s * 1.5, H1 + 1.02, 0); r.rotation.z = -s * .63; house.add(r); }
  house.add(mesh(new THREE.PlaneGeometry(4.6, 4.2), mat(0x3b2415), 0, .08, 0)); house.children[house.children.length - 1].rotation.x = -PI / 2;
  const sign = mesh(new THREE.PlaneGeometry(2.7, .8), new THREE.MeshStandardMaterial({ map: canvasTex(270, 80, (c, w, h) => { c.fillStyle = '#fff3d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b1d14'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#2b1d14'; c.font = '700 40px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Cấm sen vào', w / 2, h / 2 + 3); }) }), 0, 3.5, 2.44, false); house.add(sign); cage.add(house);
  W.stash = new THREE.InstancedMesh(seedGeo, seedMat, 60); W.stash.frustumCulled = false; W.stash.castShadow = W.stash.receiveShadow = true; W.stash.count = 0; W.stash.position.set(-9.4, .1, -5.3); cage.add(W.stash); for (let i = 0; i < 60; i++) { const s = makeSeed(), a = i * 2.4, r = Math.sqrt(i % 24) * .32; s.position.set(Math.cos(a) * r, Math.floor(i / 24) * .3 + .12, Math.sin(a) * r * .8 - .4); s.rotation.set(rand(3), rand(6), 0); s.updateMatrix(); W.stash.setMatrixAt(i, s.matrix); } W.setStash = n => { W.stash.count = clamp(n, 0, 60); };

  // bánh xe
  const wh = group(), spin = group(), pl = mat(C.sun, { roughness: .4 }), R = 2.75; wh.position.set(8.6, R + .35, -5.2);
  for (const z of [-.95, .95]) { spin.add(mesh(G_.tor(R, .13, PI * 2, 50), pl, 0, 0, z)); } for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2, b = mesh(G_.box(.34, .1, 1.9, .04), pl, Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a + PI / 2; spin.add(b); }
  for (let i = 0; i < 3; i++) { const b = mesh(G_.box(R * 2, .2, .12, .05), mat(0xffffff), 0, 0, -1); b.rotation.z = i * PI / 3; spin.add(b); } wh.add(spin); for (const s of [-1, 1]) wh.add(seg(V(0, 0, -1.25), V(s * 2.1, -R - .3, -1.35), .15, mat(C.coral))); const ax = mesh(G_.cyl(.25, .25, .5, 16), mat(C.coral), 0, 0, -1.15); ax.rotation.x = PI / 2; wh.add(ax); cage.add(wh); W.wheel = spin; W.wheelPos = V(8.6, .5, -5.2);

  // bát hạt
  const bowl = mesh(new THREE.LatheGeometry([[0, .1], [1.1, .1], [1.35, .35], [1.6, 1], [1.45, 1.02], [1.2, .5], [0, .32]].map(a => new THREE.Vector2(...a)), 40), mat(0xffffff, { roughness: .25 }), 0, 0, 3.2); cage.add(bowl); const st = mesh(G_.tor(1.52, .09, PI * 2, 40), mat(C.teal), 0, .72, 3.2); st.rotation.x = PI / 2; cage.add(st);
  W.bowl = new THREE.InstancedMesh(seedGeo, seedMat, 40); W.bowl.frustumCulled = false; W.bowl.castShadow = W.bowl.receiveShadow = true; W.bowl.position.set(0, .45, 3.2); cage.add(W.bowl); for (let i = 0; i < 40; i++) { const s = makeSeed(), a = i * 2.4, r = Math.sqrt(i / 40) * 1.15; s.position.set(Math.cos(a) * r, rand(.02, .16) + (1 - r / 1.2) * .3, Math.sin(a) * r); s.rotation.set(rand(-.5, .5), rand(6), rand(-.4, .4)); s.updateMatrix(); W.bowl.setMatrixAt(i, s.matrix); }
  W.setBowl = n => { W.pellets = clamp(Math.round(n), 0, 40); W.bowl.count = W.pellets; }; W.setBowl(30);

  // bình nước
  const wat = group(mesh(G_.cyl(.95, .95, 3.6, 28), new THREE.MeshStandardMaterial({ color: 0x9fe3ff, transparent: true, opacity: .5, roughness: .05 }), 0, 0, 0), mesh(G_.cyl(.86, .86, 2.5, 28), new THREE.MeshStandardMaterial({ color: 0x3bb4ee, transparent: true, opacity: .6, roughness: .1 }), 0, -.45, 0), mesh(G_.cyl(1.02, .9, .7, 28), mat(C.coral), 0, -2, 0)); const tube = seg(V(0, -2.2, 0), V(-.9, -3.5, 0), .16, mat(0xc9ccd1, { metalness: .8, roughness: .25 })); wat.add(tube, mesh(G_.sph(.19), mat(0xe8eaee, { metalness: .9, roughness: .15 }), -.95, -3.58, 0)); wat.position.set(12, 5, 3); cage.add(wat);

  // ống chui
  const tubeM = new THREE.MeshStandardMaterial({ color: 0x39c3b4, transparent: true, opacity: .42, roughness: .15, side: THREE.DoubleSide, depthWrite: false }), tn = new THREE.Mesh(G_.cyl(1.55, 1.55, 6, 36, true), tubeM); tn.rotation.z = PI / 2; tn.position.set(-.3, 1.3, -5.6); cage.add(tn); for (const s of [-1, 1]) { const r = mesh(G_.tor(1.58, .17, PI * 2, 36), mat(C.teal), -.3 + s * 3, 1.3, -5.6); r.rotation.y = PI / 2; cage.add(r); }

  // góc vệ sinh: khay cát trắng, bồn cầu mini, biển báo
  const sandT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = pick(['#e9dfc8', '#fff', '#ddd0b2']); c.fillRect(rand(w), rand(h), 2, 2); } }, [2, 2]);
  cage.add(mesh(G_.box(6.4, .34, 4.3, .12), mat(C.teal, { roughness: .4 }), 9.7, .05, 5.75)); const sd = mesh(new THREE.PlaneGeometry(6, 3.9), new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 }), 9.7, .235, 5.75, false); sd.rotation.x = -PI / 2; cage.add(sd);
  W.wc = makeToilet(); W.wc.position.set(10.3, .2, 5.5); cage.add(W.wc); const sg = group(seg(V(0, 0, 0), V(0, 2.5, 0), .09, mat(0x9a6a3a)), mesh(new THREE.PlaneGeometry(1.9, .95), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(240, 120, (c, w, h) => { c.fillStyle = '#ff5a4d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 60px "Baloo 2",sans-serif'; c.fillText('WC', w / 2, 62); c.font = '600 25px "Baloo 2",sans-serif'; c.fillText('5 hạt / lượt', w / 2, 98); }) }), 0, 2.4, .1, false)); sg.position.set(7.3, .1, 4.5); sg.rotation.y = -.15; cage.add(sg);
  W.beam = mesh(new THREE.CylinderGeometry(.9, 2.3, 16, 30, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 10.3, 8, 5.5, false); W.beam.visible = false; cage.add(W.beam);
  // dấu chân mèo trên kính
  W.print = mesh(new THREE.PlaneGeometry(3.8, 3.8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(255,240,235,.95)'; c.beginPath(); c.ellipse(64, 80, 26, 21, 0, 0, 7); c.fill(); [[28, 48], [51, 30], [77, 30], [100, 48]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 11, 14, 0, 0, 7); c.fill(); }); }) }), 0, 4.6, -8.2, false); cage.add(W.print);

  // bục + dốc
  const pf = mesh(G_.box(5, .35, 4.2, .12), wm, -10.2, 1.95, 5.4); cage.add(pf); for (const [x, z] of [[-12.2, 3.8], [-8.2, 3.8], [-12.2, 7], [-8.2, 7]]) cage.add(mesh(G_.cyl(.22, .22, 1.9, 12), wm, x, .95, z)); const rp = mesh(G_.box(4.6, .25, 2.6, .08), wm, -5.75, 1, 5.4); rp.rotation.z = -Math.atan2(2.05, 4); cage.add(rp); for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, b = mesh(G_.box(.14, .12, 2.4, .04), mat(0xa8662c), lerp(-7.7, -3.8, t), lerp(2.1, .15, t) + .06, 5.4); cage.add(b); }
}
const groundH = (x, z) => { if (z > 3.3 && z < 7.6) { if (x < -7.7) return 2.12; if (x < -3.7 && z > 4.1 && z < 6.7) return lerp(2.12, 0, (x + 7.7) / 4); } return 0; };
const WCP = { x: 10.3, z: 5.5 }, TUBE = { x: -.3, z: -5.6, hl: 3, r: 1.62 };
const CAGE_COL = [{ x: 0, z: 3.2, r: 1.75 }, { x: WCP.x, z: WCP.z - .3, r: 1.05 }, { b: [-12.4, -6.6, -7.9, -2.4], door: true }, { b: [6.2, 11.4, -7.4, -4] }];

/* ---------- phòng phía sau ---------- */
{
  const dt = woodTex('#c98a55', '#6d3d18', [3, 2], 0), desk = mesh(G_.box(76, 2, 44, .5), new THREE.MeshStandardMaterial({ map: dt, roughness: .6 }), 0, -1.7, 4); room.add(desk);
  const wall = mesh(new THREE.PlaneGeometry(240, 110), mat(0xffb84d, { roughness: 1 }), 0, 30, -62, false); room.add(wall); room.add(mesh(new THREE.BoxGeometry(240, 3, 1), 0xfff3d6, 0, -13, -61));
  const stripe = mesh(new THREE.PlaneGeometry(240, 28), mat(0xff8f5e, { roughness: 1 }), 0, 0, -61.8, false); room.add(stripe);
  // cửa sổ
  W.sky = new THREE.MeshBasicMaterial({ color: 0x9fdcff, fog: false }); const win = group(new THREE.Mesh(new THREE.PlaneGeometry(26, 28), W.sky)); const wf = mat(0xffffff, { roughness: .5 }); for (const x of [-13, 0, 13]) win.add(mesh(G_.box(1.4, 30, 1.2, .3), wf, x, 0, .4)); for (const y of [-14.5, 0, 14.5]) win.add(mesh(G_.box(28, 1.4, 1.2, .3), wf, 0, y, .4)); win.add(mesh(G_.box(31, 1.4, 4, .3), wf, 0, -15.5, 1.5)); W.moon = mesh(new THREE.CircleGeometry(2.6, 30), new THREE.MeshBasicMaterial({ color: 0xfff6cf, fog: false }), 6, 7, .2, false); win.add(W.moon); win.position.set(-32, 27, -61); room.add(win);
  for (const s of [-1, 1]) { const cu = mesh(new THREE.PlaneGeometry(9, 36, 24, 1), new THREE.MeshStandardMaterial({ color: C.teal, roughness: 1, side: THREE.DoubleSide }), -32 + s * 17.5, 25, -58.5); const p = cu.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.6) * .8); cu.geometry.computeVertexNormals(); room.add(cu); } const rod = mesh(G_.cyl(.4, .4, 48, 12), 0x5a3012, -32, 43.5, -58.5); rod.rotation.z = PI / 2; room.add(rod);
  // poster, giấy nhớ
  const poster = (w, h, x, y, rz, draw) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(256, Math.round(256 * h / w), draw), roughness: .9 }), x, y, -61.2, false); m.rotation.z = rz; room.add(m); };
  const txt = (c, s, x, y, f, col) => { c.fillStyle = col; c.font = f; c.textAlign = 'center'; c.fillText(s, x, y); };
  poster(15, 20, 16, 30, .03, (c, w, h) => { c.fillStyle = '#1fa79a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc629'; c.beginPath(); c.arc(w / 2, h * .42, 78, 0, 7); c.fill(); c.fillStyle = '#2b1d14'; c.beginPath(); c.arc(w / 2, h * .42, 38, 0, 7); c.fill(); txt(c, 'MAI TÍNH', w / 2, h * .8, '800 48px "Baloo 2",sans-serif', '#fff'); txt(c, 'châm ngôn sống', w / 2, h * .9, '500 24px "Baloo 2",sans-serif', '#fff'); });
  [['deadline\nhôm qua', '#ffe26b'], ['mua cám\nchuột', '#ffb0b0'], ['ngủ', '#bff0dc']].forEach(([s, col], i) => poster(5, 5, 30 + i * 6.4, 33 - i * 2.2, -.08 + i * .1, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); s.split('\n').forEach((l, k, a) => txt(c, l, w / 2, h / 2 + 14 + (k - (a.length - 1) / 2) * 52, '700 46px "Baloo 2",sans-serif', '#2b1d14')); }));
  // giường
  room.add(mesh(G_.box(52, 9, 24, 2), mat(0xfff3d6), 44, -7, -46), mesh(G_.box(38, 5, 25, 2.2), mat(0x3f77c9, { roughness: 1 }), 51, -2, -45), mesh(G_.box(11, 4, 16, 1.9), mat(0xffffff, { roughness: 1 }), 24, -1, -46));
  // đồ trên bàn
  const mug = group(mesh(G_.cyl(3, 2.8, 7, 34), mat(0xffffff, { roughness: .25 }), 0, 2.8, 0), mesh(G_.cyl(2.7, 2.7, .1, 30), mat(0x4a2512, { roughness: .1 }), 0, 6.2, 0)); const hd = mesh(G_.tor(1.8, .45, PI * 2, 26), mat(0xffffff, { roughness: .25 }), 3.6, 2.8, 0); mug.add(hd); const face = mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ map: canvasTex(200, 120, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ff5a4d'; c.font = '800 52px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.fillText('SEN', w / 2, 54); c.font = '600 27px "Baloo 2",sans-serif'; c.fillText('xuất sắc nhất năm', w / 2, 94, 190); }), transparent: true }), 0, 3, 3, false); mug.add(face); mug.position.set(-22, -.6, -7); room.add(mug); W.mug = mug;
  [[0x3f77c9, 12, 0], [C.coral, 11, .2], [0xfff3d6, 10.4, -.15], [C.teal, 11.5, .1]].forEach(([c, w, r], i) => { const b = mesh(G_.box(w, 1.5, 8, .2), c, -23, .1 + i * 1.5, -17); b.rotation.y = r; room.add(b); });
  const lap = group(mesh(G_.box(18, .6, 12, .25), mat(0xb8bcc4, { metalness: .5, roughness: .4 }), 0, -.3, 0)), scr = group(mesh(G_.box(18, 12, .5, .25), mat(0x2a2c31, { roughness: .4 }), 0, 6, 0)); W.screen = canvasTex(512, 330, () => { }); W.screenC = W.screen.image.getContext('2d'); scr.add(mesh(new THREE.PlaneGeometry(17, 11), new THREE.MeshBasicMaterial({ map: W.screen }), 0, 6, .3, false)); scr.position.set(0, 0, -5.8); scr.rotation.x = -.25; lap.add(scr); lap.position.set(20.4, -.4, -11.6); lap.rotation.y = -.95; room.add(lap); W.lap = lap;
  W.clock = makeClock(); W.clock.position.set(-19.4, 7.9, -15); W.clock.rotation.y = .35; W.clock.visible = false; room.add(W.clock);
  // giáo sư trên màn hình họp
  W.drawProf = m => { const c = W.screenC; c.fillStyle = '#2d5d6b'; c.fillRect(0, 0, 512, 330); c.fillStyle = '#e9b892'; c.beginPath(); c.ellipse(256, 178, 88, 104, 0, 0, 7); c.fill(); c.fillStyle = '#e6e6e6'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(256 + s * 88, 140, 34, 52, 0, 0, 7); c.fill(); } c.beginPath(); c.ellipse(256, 262, 58, 44, 0, 0, PI); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 8; for (const s of [-1, 1]) { c.beginPath(); c.arc(256 + s * 42, 164, 31, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(256 + s * 42, 166, m ? 6 : 11, 0, 7); c.fill(); c.lineWidth = 11; c.strokeStyle = '#d8d8d8'; c.beginPath(); c.moveTo(256 + s * 74, m ? 104 : 118); c.lineTo(256 + s * 18, m ? 126 : 118); c.stroke(); c.strokeStyle = '#222'; c.lineWidth = 8; } c.fillStyle = '#7a2430'; c.beginPath(); c.ellipse(256, 240, m ? 26 : 34, m ? 22 : 5, 0, 0, 7); c.fill(); c.fillStyle = '#ff5a4d'; c.fillRect(0, 0, 512, 40); c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = '700 27px "Baloo 2",sans-serif'; c.fillText(t2('Họp với GS. Nghiêm', 'Call with Prof. Stern'), 18, 30); W.screen.needsUpdate = true; };
  W.setScreen = (lines, bg = '#ffffff', col = '#2b1d14') => { const c = W.screenC; c.fillStyle = bg; c.fillRect(0, 0, 512, 330); c.fillStyle = '#ff5a4d'; c.fillRect(0, 0, 512, 40); c.fillStyle = col; c.textAlign = 'left'; c.font = '700 34px "Baloo 2",sans-serif'; lines.forEach((l, i) => c.fillText(Tr(l), 26, 98 + i * 50, 460)); W.screen.needsUpdate = true; };
  W.setScreen(['luan_van_CUOI.docx', 'luan_van_CUOI_that.docx', 'luan_van_THE_THOI_NHE.docx', 'Số từ: 14']);
  const lp = group(mesh(G_.cyl(2.6, 3, .8, 26), mat(C.coral), 0, 0, 0), seg(V(0, 0, 0), V(-2.6, 11, 0), .35, mat(C.coral)), seg(V(-2.6, 11, 0), V(3.6, 18, 2), .35, mat(C.coral))); const sh = mesh(G_.cyl(1.2, 3.4, 4, 28, true), new THREE.MeshStandardMaterial({ color: C.coral, side: THREE.DoubleSide, roughness: .5 }), 4.6, 17.2, 2.4); sh.rotation.z = .4; W.bulb = mesh(G_.sph(1.3), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 4.9, 16.2, 2.4, false); lp.add(sh, W.bulb); lp.position.set(-29, -.3, -13); room.add(lp);
}

/* ---------- sàn phòng: màn quả bóng ---------- */
const FW = 40, FD = 28, FLOOR_COL = [];
{
  const f = mesh(new THREE.PlaneGeometry(130, 100), new THREE.MeshStandardMaterial({ map: woodTex('#d8a066', '#7d4a20', [5, 4], 6), roughness: .55 }), 0, 0, 0, false); f.rotation.x = -PI / 2; floor.add(f);
  const rug = mesh(new THREE.CircleGeometry(13, 60), mat(C.teal, { roughness: 1 }), -4, .03, 4, false); rug.rotation.x = -PI / 2; const rug2 = mesh(new THREE.RingGeometry(9.5, 11, 60), mat(0xfff3d6, { roughness: 1 }), -4, .05, 4, false); rug2.rotation.x = -PI / 2; floor.add(rug, rug2);
  floor.add(mesh(new THREE.BoxGeometry(130, 60, 2), 0xffb84d, 0, 30, -FD - 1.5), mesh(new THREE.BoxGeometry(130, 5, 1), 0xfff3d6, 0, 2.5, -FD - .4)); for (const s of [-1, 1]) floor.add(mesh(new THREE.BoxGeometry(2, 5, 100), 0xfff3d6, s * (FW + 1), 2.5, 0)); floor.add(mesh(new THREE.BoxGeometry(130, 1.6, 2), 0xfff3d6, 0, .8, FD + 1));
  const circ = (x, z, r, k) => FLOOR_COL.push({ x, z, r, k });
  // gầm giường
  floor.add(mesh(G_.box(34, 9, 22, 1.5), mat(0x3f77c9, { roughness: 1 }), 22, 13.5, -18), mesh(G_.box(35, 2, 23, .6), mat(0xa8662c), 22, 8.5, -18)); for (const [x, z] of [[7, -8.6], [36, -8.6], [7, -26], [36, -26]]) { floor.add(mesh(G_.cyl(1.3, 1.1, 9, 20), 0xa8662c, x, 4, z)); circ(x, z, 1.4); }
  // dép
  const slip = (x, z, ry) => { const g = group(mesh(ell(3, .7, 6, 28, 16), mat(0xff9fb3), 0, .5, 0), mesh(ell(3.1, 2.4, 3, 28, 18), mat(0xff7da0, { roughness: 1 }), 0, 1, 2.2)); for (const s of [-1, 1]) g.add(mesh(ell(.7, 2.2, .4, 14, 12), mat(0xffd0dc), s * 1.1, 3.8, 2.2), mesh(G_.sph(.28), 0x111111, s * .9, 1.7, 5)); g.position.set(x, 0, z); g.rotation.y = ry; floor.add(g); circ(x + Math.sin(ry) * 2.4, z + Math.cos(ry) * 2.4, 3.2); circ(x - Math.sin(ry) * 3, z - Math.cos(ry) * 3, 2.6); }; slip(-24, 12, .7); slip(-30, 4, .25);
  // LEGO
  [[10, 10, 0], [13, 14, 1], [6, 16, 2], [16, 8, 3], [-12, -12, 0], [-16, -16, 2], [-8, -17, 1]].forEach(([x, z, k]) => { const c = [C.coral, C.sun, 0x3f77c9, 0x3fa34d][k], g = group(mesh(G_.box(2.6, 1.3, 1.6, .08), mat(c, { roughness: .3 }), 0, .65, 0)); for (const a of [-.65, .65]) for (const b of [-.4, .4]) g.add(mesh(G_.cyl(.3, .3, .25, 14), mat(c, { roughness: .3 }), a, 1.4, b)); g.position.set(x, 0, z); g.rotation.y = rand(3); floor.add(g); circ(x, z, 1.4, 'lego'); });
  // tất thối
  W.socks = [[-18, -4], [20, 19], [24, -14]].map(([x, z]) => { const m = mat(0xf2efe4, { roughness: 1 }), a = mesh(G_.cap(1.1, 3), m, 0, .8, 0), b = mesh(G_.cap(1.1, 2), m, 1.2, .8, 2.4); a.rotation.x = PI / 2; b.rotation.set(PI / 2, 0, -1.1); const st = mesh(G_.cyl(1.16, 1.16, .5, 20), mat(C.coral), 0, .8, -1.6); st.rotation.x = PI / 2; const g = group(a, b, st), fum = group(); for (let i = 0; i < 3; i++) { const w = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 1, 2, 3].map(k => V(Math.sin(k * 2) * .35, k * .9, 0))), 16, .1, 6), new THREE.MeshBasicMaterial({ color: 0x9bbf3a, transparent: true, opacity: .75 }), (i - 1) * 1, 2, .5, false); fum.add(w); } g.add(fum); g.fum = fum; g.position.set(x, 0, z); g.rotation.y = rand(6); floor.add(g); return g; });
  // sách, balo, cốc mì
  [[-32, -16, 5, 3], [30, 8, 4.2, 0]].forEach(([x, z, r]) => { for (let i = 0; i < 4; i++) { const b = mesh(G_.box(8, 1.4, 5.5, .15), pick([0x3f77c9, C.coral, C.sun, 0xfff3d6]), x, .7 + i * 1.4, z); b.rotation.y = rand(-.3, .3); floor.add(b); } circ(x, z, r); });
  const cup = group(mesh(G_.cyl(2.3, 1.7, 4.6, 30), mat(0xffffff, { roughness: .5 }), 0, 2.3, 0), mesh(G_.cyl(2.33, 2.1, 1.7, 30), mat(C.coral), 0, 2.9, 0)); cup.rotation.z = PI / 2 - .1; cup.position.set(-6, 2, 20); floor.add(cup); circ(-8, 20, 2.6);
  W.floorItems = group(); floor.add(W.floorItems);
}

/* ---------- ánh sáng theo giờ ---------- */
const TIMES = {
  day: { bg: 0xffd08a, sun: 0xfff0cf, si: 2.6, hs: 0xfff4dc, hg: 0xc99a6a, hi: 1.75, lamp: 0, sky: 0x9fdcff }, evening: { bg: 0xe8895a, sun: 0xff9d5c, si: 1.9, hs: 0xffd0b0, hg: 0x8a5a5a, hi: 1.05, lamp: 260, sky: 0xff9a6b },
  night: { bg: 0x2a3570, sun: 0x9db4ff, si: 1.5, hs: 0x8b9cf0, hg: 0x4a3f7a, hi: 1.7, lamp: 0, sky: 0x141c4a }, lampnight: { bg: 0x2a2850, sun: 0x7f9dff, si: .8, hs: 0xa0a0e0, hg: 0x5a4462, hi: 1.25, lamp: 420, sky: 0x141c4a }
};
const _c = new THREE.Color();
function setTime(n, now) { W.time = n; if (now) lightStep(99); }
function lightStep(dt) {
  if (W.bolt > 0) W.bolt -= dt;
  const T = TIMES[W.time || 'day'], k = 1 - Math.exp(-2.2 * dt), L = (c, h) => c.lerp(_c.set(h), k); L(scene.background, T.bg); L(scene.fog.color, T.bg); L(sun.color, T.sun); L(hemi.color, T.hs); L(hemi.groundColor, T.hg); L(W.sky.color, T.sky); sun.intensity = lerp(sun.intensity, T.si, k); renderer.toneMappingExposure = W.bolt > 0 && !(W.bolt > .1 && W.bolt < .16) ? 3.4 : W.dark ? .55 : W.time === 'night' ? 1.12 : .96; hemi.intensity = lerp(hemi.intensity, T.hi, k); lamp.intensity = lerp(lamp.intensity, T.lamp, k); W.bulb.visible = T.lamp > 0; W.moon.visible = W.time === 'night' || W.time === 'lampnight';
}
setTime('day', true);
