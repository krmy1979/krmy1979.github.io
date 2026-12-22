// תצוגת העיר בתלת־ממד. דגמים: KayKit City Builder Bits ו־Kenney Starter Kits (רישיון CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const TS = 2;                                   // גודל משבצת בעולם
const wx = x => x * TS, wz = y => y * TS;
const C3 = (window.C3 = { ready: false, failed: false });
const loader = new GLTFLoader();
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const parse = (buf, path) => new Promise((res, rej) => loader.parse(buf, path, res, rej));
function glbFrom(j, bin) {                         // בונה קובץ GLB בזיכרון מ-JSON ומידע בינרי
  j = { ...j, buffers: [{ byteLength: bin.length }] };
  let js = new TextEncoder().encode(JSON.stringify(j)); const jp = (4 - js.length % 4) % 4, bp = (4 - bin.length % 4) % 4;
  const total = 12 + 8 + js.length + jp + 8 + bin.length + bp, out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, js.length + jp, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20); out.fill(32, 20 + js.length, 20 + js.length + jp);
  const o = 20 + js.length + jp; dv.setUint32(o, bin.length + bp, true); dv.setUint32(o + 4, 0x004E4942, true); out.set(bin, o + 8);
  return out.buffer;
}
let pack = null; const M = {};
const CHARS = ['female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f', 'male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f', 'male-g', 'worker'];
const CH = i => (S.chars || [])[i] || ['female-f', 'male-a', 'female-b', 'male-f'][i];
// דמות: מחזיק, דגם שאפשר להחליף, ואנימציות
function makePerson(parent) { const P = { holder: new THREE.Group(), kind: null, mixer: null, act: {}, cur: '', h: .78, ry: 0, last: new THREE.Vector3() }; parent.add(P.holder); return P; }
function setKind(P, kind) { if (P.kind === kind) return; const src = M['c_' + kind] || M['c_male-a']; P.holder.clear(); const o = skClone(src.scene);
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } }); P.holder.add(o);
  P.mixer = new THREE.AnimationMixer(o); P.act = {}; src.animations.forEach(a => { P.act[a.name] = P.mixer.clipAction(a); }); P.cur = ''; P.kind = kind; }
function play(P, name, dt, speed) { if (!P.act[name]) name = 'idle'; if (P.cur !== name) { P.act[name].reset().fadeIn(.18).play(); if (P.act[P.cur]) P.act[P.cur].fadeOut(.18); P.cur = name; } P.mixer.update(dt * (speed || 1)); }
const load = name => { const e = pack[name], dir = 'assets/' + name.split('/')[0] + '/'; return parse(e.g ? b64(e.g).buffer : glbFrom(e.j, b64(e.b)), dir); };
const firstMesh = g => { let m = null; g.scene.traverse(o => { if (!m && o.isMesh) m = o; }); return m; };

let renderer, scene, camera, sun, hemi, sky = new THREE.Color('#9fd4f0');
let people = [], carObjs = [], labels = [], bObjs = [], ring, arrow, sea, clock = new THREE.Clock();
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(); let camInit = false;
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function labelSprite(text, mine) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 44px Rubik, Arial';
  g.font = f; const w = Math.ceil(g.measureText(text).width) + 56; c.width = w; c.height = 84;
  g.font = f; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = mine ? '#0e8f73' : 'rgba(255,250,241,.97)'; g.beginPath(); g.roundRect(3, 3, w - 6, 78, 39); g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(28,39,51,.25)'; g.stroke();
  g.fillStyle = mine ? '#fff' : '#1c2733'; g.fillText(text, w / 2, 45);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.userData.aspect = w / 84; s.renderOrder = 10; return s;
}
function instanced(geo, mat, list, cast) {            // list: [{x,y,z,ry,s}]
  const im = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
  list.forEach((p, i) => { d.position.set(p.x, p.y || 0, p.z); d.rotation.set(0, p.ry || 0, 0); d.scale.setScalar(p.s || 1); if (p.sy) d.scale.y = p.sy; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.receiveShadow = true; im.castShadow = !!cast; scene.add(im); return im;
}
function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#7fc45a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#89cc63', '#76bb52', '#92d36b', '#6fb24c'][i % 4]; g.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; return t;
}

async function init() {
  const canvas = document.getElementById('gl');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = sky; scene.fog = new THREE.Fog(sky, 38, 120);
  camera = new THREE.PerspectiveCamera(40, 1, .5, 400);
  hemi = new THREE.HemisphereLight(0xe6f4ff, 0x7c9a63, 1.25); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target);
  resize(); addEventListener('resize', resize);

  pack = await (await fetch('assets/models.json')).json();
  const A = 'city/', K = 'kcity/';
  const names = ['building_A', 'building_B', 'building_C', 'building_D', 'building_E', 'building_F', 'building_G', 'building_H', 'base', 'road_straight', 'road_junction', 'road_straight_crossing',
    'car_sedan', 'car_taxi', 'car_hatchback', 'car_stationwagon', 'car_police', 'bench', 'streetlight', 'bush', 'firehydrant'];
  const kn = ['pavement-fountain', 'building-small-a', 'building-small-b', 'building-small-c', 'building-small-d', 'building-garage'];
  const fn = ['couch_pillows','bed_double_A','table_low','table_small','table_medium','rug_oval_A','rug_rectangle_A','lamp_standing','pictureframe_large_A','pictureframe_medium','shelf_B_large_decorated','shelf_A_big','book_set','chair_A','chair_stool','armchair_pillows','cactus_medium_A','cabinet_medium_decorated','bed_single_A','bed_single_B'];
  const rn = ['fridge_A','kitchencounter_straight_A','kitchencounter_sink','stove_multi','extractorhood','table_round_A_decorated','chair_A','wall','wall_doorway','wall_window_open','door_A','crate_tomatoes','crate_carrots','crate_cheese','crate_lettuce','crate_potatoes','crate_onions','crate_buns','kitchentable_A_large','food_burger','pot_A_stew','pan_A','plate','stew_bowl','food_dinner','food_vegetableburger','food_ingredient_tomato','food_ingredient_lettuce','food_ingredient_cheese','food_ingredient_carrot','food_ingredient_ham','jar_A_medium','ketchup','food_ingredient_lettuce_chopped','food_ingredient_tomato_slices','cuttingboard'];
  await Promise.all([...fn.map(async n => { M['f_' + n] = await load('furn/' + n); }), ...rn.map(async n => { M['r_' + n] = await load('rest/' + n); }), ...names.map(async n => { M[n] = await load(A + n); }), ...kn.map(async n => { M[n] = await load(K + n); }), ...CHARS.map(async n => { M['c_' + n] = await load('mini/' + n); })]);
  const cityMat = firstMesh(M.base).material; cityMat.side = THREE.FrontSide;
  Object.values(M).forEach(g => g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }));

  // ---- ground ----
  const size = N * TS;
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ map: grassTexture() }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.set(size / 2, -.01, size / 2 - 150); gnd.receiveShadow = true; scene.add(gnd);
  const lists = { walk: [], plaza: [], park: [], sand: [], roadX: [], roadZ: [], junc: [], crossX: [], crossZ: [] };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = map[y][x], p = { x: wx(x + .5), z: wz(y + .5) };
    if (t === T.ROAD) { const rx = isRoad(y), rz = isRoad(x); if (rx && rz) lists.junc.push(p); else { const near = rx ? (isRoad(x - 1) || isRoad(x + 1)) : (isRoad(y - 1) || isRoad(y + 1)); (near ? (rx ? lists.crossX : lists.crossZ) : (rx ? lists.roadX : lists.roadZ)).push(p); } }
    else if (t === T.WALK) lists.walk.push(p); else if (t === T.PLAZA) lists.plaza.push(p);
    else if (t === T.PARK) lists.park.push(p); else if (t === T.SAND) lists.sand.push(p);
  }
  const geo = n => firstMesh(M[n]).geometry;
  B.forEach(b => { if (b.deco || b.kind === 'play' || b.kind === 'sport') return; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) lists.walk.push({ x: wx(x + .5), z: wz(y + .5) }); });
  instanced(geo('base'), cityMat, lists.walk);
  const plazaMat = cityMat.clone(); plazaMat.color = new THREE.Color('#ffe9c4'); instanced(geo('base'), plazaMat, lists.plaza);
  instanced(geo('road_straight'), cityMat, lists.roadZ); instanced(geo('road_straight'), cityMat, lists.roadX.map(p => ({ ...p, ry: Math.PI / 2 })));
  instanced(geo('road_straight_crossing'), cityMat, lists.crossZ); instanced(geo('road_straight_crossing'), cityMat, lists.crossX.map(p => ({ ...p, ry: Math.PI / 2 })));
  instanced(geo('road_junction'), cityMat, lists.junc);
  const flat = new THREE.BoxGeometry(TS, .08, TS);
  instanced(flat, new THREE.MeshLambertMaterial({ color: '#9bdc74' }), lists.park.map(p => ({ ...p, y: .03 })));
  instanced(flat, new THREE.MeshLambertMaterial({ color: '#f2e0a6' }), lists.sand.map(p => ({ ...p, y: .02 })));
  sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshPhongMaterial({ color: '#3fa9d6', shininess: 90, specular: 0x99ddff, transparent: true, opacity: .93 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(size / 2, .05, wz(22) + 150); scene.add(sea);
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, .1, 24), sea.material); pond.position.set(wx(17), .06, wz(17)); scene.add(pond);

  // ---- buildings ----
  const BM = { home: ['building-small-a', 4], gan: ['building_A', 2], school: ['building_D', 2], rest: ['building_B', 2], bank: ['building_G', 2], super: ['building_E', 2], mall: ['building_C', 2], hotel: ['building_H', 2.15], market: ['building_F', 2], hosp: ['building_H', 2], tech: ['building_C', 2], logi: ['building-garage', 4], city: ['building_D', 2] };
  const deco = ['building-small-b', 'building-small-c', 'building-small-d', 'building-small-a'];
  B.forEach((b, i) => {
    const g = new THREE.Group(); g.position.set(wx(b.x + b.w / 2), 0, wz(b.y + b.h / 2)); let H = 3;
    if (b.kind === 'atm') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.5, .6), new THREE.MeshStandardMaterial({ color: b.col, roughness: .5 })); body.position.y = .75;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(.5, .4), new THREE.MeshStandardMaterial({ color: '#dffaf2', emissive: '#7fe9d0', emissiveIntensity: .6 })); scr.position.set(0, 1.05, .31);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .2), new THREE.MeshStandardMaterial({ color: '#1c2733' })); pad.position.set(0, .7, .36);
      g.add(body, scr, pad); body.castShadow = true; H = 1.6;
    } else if (b.kind === 'play') {
      const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 });
      const sandp = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .1, 28), mat('#f0d99b')); sandp.position.y = .08; sandp.receiveShadow = true; g.add(sandp);
      const post = (x, z, h, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, h, 8), mat(c)); m.position.set(x, h / 2, z); m.castShadow = true; g.add(m); return m; };
      post(-1.2, -.5, 1.6, '#3f88c5'); post(-.2, -.5, 1.6, '#3f88c5'); const bar = post(0, 0, 1.1, '#3f88c5'); bar.rotation.z = Math.PI / 2; bar.position.set(-.7, 1.6, -.5);
      C3.swings = [-.95, -.45].map(x => { const pv = new THREE.Group(); pv.position.set(x, 1.6, -.5); g.add(pv); const seat = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, .16), mat('#e2574c')); seat.position.y = -1.05; seat.castShadow = true; pv.add(seat);
        [-.12, .12].forEach(dx => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.05, 6), mat('#555')); r.position.set(dx, -.525, 0); pv.add(r); }); return { pv, x: g.position.x + x, z: g.position.z - .5 }; });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.1, .7), mat('#f2a61e')); tower.position.set(.8, .55, .3); tower.castShadow = true; g.add(tower);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, 1.7), mat('#e2574c')); slide.position.set(.8, .58, 1.3); slide.rotation.x = .62; slide.castShadow = true; g.add(slide);
      const f = M['pavement-fountain'].scene.clone(); f.scale.setScalar(1.8); f.position.set(wx(15.5) - g.position.x, .05, wz(13.6) - g.position.z); scene.add(f); f.position.add(g.position);
      H = 2;
    } else if (b.kind === 'sport') {
      const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }), W = b.w * TS - .3, D = b.h * TS - .3, add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
      add(new THREE.Mesh(new THREE.BoxGeometry(W, .08, D), mat(b.col)), 0, .1, 0);
      const line = (w, d, x, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, .02, d), mat('#ffffff')), x, .15, z).castShadow = false;
      line(W - .3, .06, 0, -D / 2 + .2); line(W - .3, .06, 0, D / 2 - .2); line(.06, D - .4, -W / 2 + .15, 0); line(.06, D - .4, W / 2 - .15, 0); line(W - .3, .06, 0, 0);
      if (b.id === 'foot') { const ring2 = new THREE.Mesh(new THREE.RingGeometry(.5, .56, 28), mat('#ffffff')); ring2.rotation.x = -Math.PI / 2; ring2.position.y = .16; g.add(ring2);
        [-1, 1].forEach(sd => { const z = sd * (D / 2 - .25); add(new THREE.Mesh(new THREE.BoxGeometry(1.5, .07, .07), mat('#ffffff')), 0, .85, z); [-.72, .72].forEach(x => add(new THREE.Mesh(new THREE.BoxGeometry(.07, .8, .07), mat('#ffffff')), x, .5, z)); });
        const ball = add(new THREE.Mesh(new THREE.IcosahedronGeometry(.14, 1), mat('#ffffff')), .4, .28, .5); }
      else { add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2, 8), mat('#59626e')), 0, 1.1, -D / 2 + .3); add(new THREE.Mesh(new THREE.BoxGeometry(.9, .6, .06), mat('#ffffff')), 0, 2, -D / 2 + .4);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(.22, .03, 8, 20), mat('#f08a24')); hoop.rotation.x = Math.PI / 2; add(hoop, 0, 1.8, -D / 2 + .68); add(new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 1), mat('#f08a24')), .3, .3, .6); }
      H = 1.2;
    } else {
      const [mn, sc] = b.deco ? [deco[i % 4], 3.6] : BM[b.id]; const m = M[mn].scene.clone(true);
      m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); } });
      m.scale.setScalar(sc); g.add(m); H = new THREE.Box3().setFromObject(m).max.y;
      if (mn.startsWith('building-')) m.rotation.y = 0;
    }
    g.userData.b = b; scene.add(g); bObjs.push({ g, b, H, op: 1 });
    if (!b.deco || b.nbr) { const mine = () => JOBS[S.p[0].job].b === b.id; const L = { b, y: H + .7, sp: null, mine: null, g }; labels.push(L); }
  });

  // ---- trees, street props ----
  const trunk = new THREE.CylinderGeometry(.09, .13, .9, 6), top1 = new THREE.IcosahedronGeometry(.62, 0), top2 = new THREE.IcosahedronGeometry(.42, 0);
  const tl = TREES.map(t => ({ x: wx(t.x + .5), z: wz(t.y + .5), s: t.s * 1.25, ry: t.x * 1.7 }));
  instanced(trunk, new THREE.MeshLambertMaterial({ color: '#7a5536' }), tl.map(p => ({ ...p, y: .45 * p.s })), true);
  instanced(top1, new THREE.MeshLambertMaterial({ color: '#3f9a4e', flatShading: true }), tl.map(p => ({ ...p, y: 1.25 * p.s })), true);
  instanced(top2, new THREE.MeshLambertMaterial({ color: '#58b560', flatShading: true }), tl.map(p => ({ ...p, y: 1.85 * p.s, x: p.x + .12 })), true);
  const lamps = [], bushes = [], hyd = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (map[y][x] === T.WALK && !blk[y][x]) { const h = hash(x * 3, y * 5) % 9;
    const side = isRoad(x + 1) ? [.8, 0, -Math.PI / 2] : isRoad(x - 1) ? [-.8, 0, Math.PI / 2] : isRoad(y + 1) ? [0, .8, Math.PI] : isRoad(y - 1) ? [0, -.8, 0] : null; if (!side) continue;
    if (h === 0) lamps.push({ x: wx(x + .5) + side[0], z: wz(y + .5) + side[1], ry: side[2], s: 2.1, y: .1 });
    else if (h === 1) bushes.push({ x: wx(x + .5) - side[0], z: wz(y + .5) - side[1], s: 1.9, y: .1 });
    else if (h === 2 && (x + y) % 5 === 0) hyd.push({ x: wx(x + .5) + side[0] * .9, z: wz(y + .5) + side[1] * .9, s: 2, y: .1 }); }
  instanced(geo('streetlight'), cityMat, lamps, true); instanced(geo('bush'), cityMat, bushes, true); instanced(geo('firehydrant'), cityMat, hyd, true);
  [[13.6, 16.4, 0], [14.6, 16.4, 0], [15.9, 15.6, 0]].forEach(([x, y, r]) => { const o = M.bench.scene.clone(); o.scale.setScalar(2.6); o.position.set(wx(x), .08, wz(y)); o.rotation.y = r; scene.add(o); });

  // ---- cars ----
  const cm = ['car_sedan', 'car_taxi', 'car_hatchback', 'car_stationwagon', 'car_police', 'car_sedan', 'car_hatchback'];
  cars.forEach((c, i) => { const o = M[cm[i % cm.length]].scene.clone(); o.scale.setScalar(1.55); scene.add(o); carObjs.push(o); });
  { const h = B.find(b => b.id === 'home'), o = M.car_stationwagon.scene.clone(); o.scale.setScalar(1.55); o.position.set(wx(h.x + h.w + .45), .06, wz(h.y + 1.2)); o.visible = false; scene.add(o); C3.famCar = o; }

  // ---- people ----
  for (let i = 0; i < 5; i++) people.push(makePerson(scene));
  C3.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5 })); C3.ball.castShadow = true; C3.ball.visible = false; scene.add(C3.ball);
  C3.rope = new THREE.Mesh(new THREE.TorusGeometry(1.05, .03, 6, 28), new THREE.MeshStandardMaterial({ color: '#e2574c' })); C3.rope.visible = false; scene.add(C3.rope);
  ring = new THREE.Mesh(new THREE.RingGeometry(.55, .75, 32), new THREE.MeshBasicMaterial({ color: '#f08a24', transparent: true, opacity: .9, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; scene.add(ring);
  arrow = new THREE.Mesh(new THREE.ConeGeometry(.22, .45, 4), new THREE.MeshBasicMaterial({ color: '#f08a24', depthTest: false })); arrow.rotation.x = Math.PI; arrow.renderOrder = 6; scene.add(arrow);
  initRooms();
  C3.bObjs = bObjs; C3.scene = scene; C3.camera = camera; C3.THREE = THREE; C3.ready = true;
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 46 : 36; camera.updateProjectionMatrix(); }

function setPerson(P, kind, fx, fy, sc, walk, vis, dt, anim) {
  P.holder.visible = vis; if (!vis) return; setKind(P, kind);
  const x = wx(fx), z = wz(fy), dx = x - P.last.x, dz = z - P.last.z;
  if (dx * dx + dz * dz > 1e-6 && dx * dx + dz * dz < 4) { const t = Math.atan2(dx, dz); let d = t - P.ry; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; P.ry += d * Math.min(1, dt * 12); }
  P.holder.position.set(x, .1, z); P.holder.rotation.y = P.ry; P.holder.scale.setScalar(sc); P.last.set(x, 0, z);
  play(P, anim || (walk ? 'walk' : 'idle'), dt, walk ? 1.25 : 1);
}

C3.render = function () {
  const dt = Math.min(.05, clock.getDelta()), now = performance.now() / 1000; if (C3.famCar) C3.famCar.visible = !!(S && S.dreams && S.dreams.car);
  const hr = S ? S.min / 60 : 12, px = wx(pl.fx), pz = wz(pl.fy), ctr = N * TS / 2;
  // light by hour
  const day = THREE.MathUtils.clamp(Math.min((hr - 5) / 1.2, (20.3 - hr) / 1.5), 0, 1), warm = THREE.MathUtils.clamp(1 - Math.min(Math.abs(hr - 5.6), Math.abs(hr - 19)) / 1.3, 0, 1);
  sky.set('#16224a').lerp(new THREE.Color('#9fd4f0'), day).lerp(new THREE.Color('#ffb98a'), warm * .45); scene.fog.color.copy(sky);
  sun.intensity = .25 + 2.6 * day; sun.color.set('#9fb4ff').lerp(new THREE.Color('#fff1d6'), day).lerp(new THREE.Color('#ffb070'), warm * .6);
  hemi.intensity = .6 + .8 * day;
  const ang = (hr - 6) / 13 * Math.PI, sx = Math.cos(ang) * 30, sy = 14 + Math.sin(Math.max(.15, Math.min(Math.PI - .15, ang))) * 26;
  sun.target.position.set(mapMode ? ctr : px, 0, mapMode ? ctr : pz); sun.position.set(sun.target.position.x + sx, sy, sun.target.position.z + 16);
  const sc = mapMode ? 34 : 26; if (sun.shadow.camera.right !== sc) { Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc }); sun.shadow.camera.updateProjectionMatrix(); }
  // people
  const base = 1.5; setPerson(people[0], CH(0), pl.fx, pl.fy, base, pl.walk, true, dt);
  const run = (i, r) => { const a = now * (1 + i * .13) + i * 1.9; return [17 + Math.cos(a) * r, 14 + Math.sin(a) * r * .8]; };
  S.kids.forEach((k, i) => { if (k.place === 'park') { const q = run(i, .75); setPerson(people[1 + i], CH(2 + i), q[0], q[1], base * KS[i], true, true, dt, 'sprint'); } else setPerson(people[1 + i], CH(2 + i), kd[i].fx, kd[i].fy, base * KS[i], kd[i].walk, k.place === 'with', dt); });
  [0, 1].forEach(i => { const q = run(i + 2, .55); setPerson(people[3 + i], ['female-e', 'female-a'][i], q[0], q[1], base * KS[i], true, nbrHere(), dt, 'sprint'); });
  // סצנות משחק בפארק: רואים את הילדים משחקים
  let playTgt = null;
  if (FX.play) { const k = FX.play.kind, t = (performance.now() - FX.play.t0) / 1000, sc = base * 1.05;
    const put3 = (P, kind, x, y, z, s2, ry, anim, sp) => { P.holder.visible = true; setKind(P, kind); P.holder.position.set(x, y, z); P.holder.rotation.set(0, ry, 0); P.holder.scale.setScalar(s2); P.last.set(x, 0, z); play(P, anim, dt, sp || 1); };
    const who = []; S.kids.forEach((kid, i) => { if (kid.place === 'with') who.push([people[1 + i], CH(2 + i), KS[i]]); }); if (nbrHere()) { who.push([people[3], 'female-e', KS[0]], [people[4], 'female-a', KS[1]]); }
    C3.ball.visible = k === 'foot' || k === 'bask'; C3.rope.visible = k === 'rope';
    if (k === 'foot') { const cx = 34, cz = 28, bp = u => [cx + Math.sin(u * 1.7) * 1.3, cz + Math.cos(u * 1.25) * 1.2]; const b = bp(t); playTgt = [cx, cz];
      C3.ball.material.color.set('#ffffff'); C3.ball.position.set(b[0], .3 + Math.abs(Math.sin(t * 6)) * .18, b[1]);
      who.forEach(([P, kind, ks], i) => { const q = bp(t - .32 * (i + 1)), q2 = bp(t - .32 * (i + 1) + .05), ox = Math.cos(i * 2.1) * .35, oz = Math.sin(i * 2.1) * .35; put3(P, kind, q[0] + ox, .14, q[1] + oz, sc * ks, Math.atan2(q2[0] - q[0], q2[1] - q[1]), (Math.floor(t * 1.2 + i) % 4 === 0) ? 'attack-kick-right' : 'sprint', 1.3); }); }
    else if (k === 'bask') { const cx = 27, cz = 32, hz = cz - 1.85 + .68, u = (t % 1.7) / 1.7, sh = Math.floor(t / 1.7) % Math.max(1, who.length); playTgt = [cx, cz];
      who.forEach(([P, kind, ks], i) => { const x = cx - .6 + (i % 2) * 1.2, z = cz + .2 + Math.floor(i / 2) * .8; put3(P, kind, x, .14, z, sc * ks, Math.PI, i === sh && u < .35 ? 'jump' : (Math.floor(t * 2 + i) % 5 === 0 ? 'jump' : 'idle'), 1.4);
        if (i === sh) { const v = Math.min(1, u / .6); C3.ball.material.color.set('#f08a24'); C3.ball.position.set(x + (cx - x) * v, 1.2 + (1.95 - 1.2) * v + Math.sin(v * Math.PI) * 1.1 - (u > .6 ? (u - .6) * 4.2 : 0), z + (hz - z) * v); } }); }
    else if (k === 'rope') { const cx = 30 - 2.6, cz = 30 + 1.2; playTgt = [cx + .8, cz]; C3.rope.position.set(cx, 1.05, cz); C3.rope.rotation.set(t * 6.5, Math.PI / 2, 0);
      who.forEach(([P, kind, ks], i) => { if (i === 0) put3(P, kind, cx, .14, cz, sc * ks, 0, 'jump', 2.1); else put3(P, kind, cx + 1.2 + (i - 1) * .9, .14, cz + .3, sc * ks, -Math.PI / 2, Math.floor(t * 1.5 + i) % 3 ? 'idle' : 'emote-yes', 1); }); }
    else { playTgt = [30, 30.4]; const a = Math.sin(t * 2.4) * .65;
      who.forEach(([P, kind, ks], i) => { if (i < 2 && C3.swings) { const sw = C3.swings[i], aa = i ? -a : a; sw.pv.rotation.x = aa; put3(P, kind, sw.x, 1.6 - Math.cos(aa) * 1.05 - .42 * sc * ks, sw.z + Math.sin(aa) * 1.05 - .05, sc * ks * .92, 0, 'sit', 1); }
        else { const u = ((t + i * 1.1) % 2.8) / 2.8; if (u < .5) { const v = u / .5; put3(P, kind, 30.8, 1.0 - v * .85, 30.6 + v * 1.7, sc * ks, 0, 'sit', 1); } else { const v = (u - .5) / .5; put3(P, kind, 30.8 - Math.sin(v * Math.PI) * 1.1, .14, 32.3 - v * 2.4, sc * ks, Math.PI, 'sprint', 1.2); } } }); }
  } else { if (C3.ball) C3.ball.visible = false; if (C3.rope) C3.rope.visible = false; if (C3.swings) C3.swings.forEach(sw => { sw.pv.rotation.x *= .9; }); }
  // cars
  cars.forEach((c, i) => { const o = carObjs[i], lane = (c.r + .5 + (c.d > 0 ? .2 : -.2)); if (c.ax === 'x') { o.position.set(wx(c.p), .18, wz(lane)); o.rotation.y = c.d > 0 ? Math.PI / 2 : -Math.PI / 2; } else { o.position.set(wx(c.r + .5 + (c.d > 0 ? -.2 : .2)), .18, wz(c.p)); o.rotation.y = c.d > 0 ? 0 : Math.PI; } });
  // buildings that hide the player fade out
  bObjs.forEach(o => { if (o.b.kind) return; const dz = o.g.position.z - pz, dx = Math.abs(o.g.position.x - px), want = (!mapMode && dz > .5 && dz < 11 && dx < 3.6 + dz * .25) ? .16 : 1;
    if (Math.abs(o.op - want) > .01) { o.op += (want - o.op) * Math.min(1, dt * 8); o.g.traverse(m => { if (m.isMesh) { const tr = o.op < .98; if (m.material.transparent !== tr) { m.material.transparent = tr; m.material.needsUpdate = true; } m.material.opacity = o.op; m.material.depthWrite = o.op > .5; m.castShadow = o.op > .5; } }); } });
  // labels
  labels.forEach(L => { const mine = JOBS[S.p[0].job].b === L.b.id; if (L.mine !== mine) { if (L.sp) { scene.remove(L.sp); L.sp.material.map.dispose(); } L.sp = labelSprite(L.b.name + (mine ? ' · העבודה שלי' : ''), mine); L.mine = mine; scene.add(L.sp); }
    const k = mapMode ? 2.1 : .62; L.sp.visible = !FX.play; L.sp.scale.set(k * L.sp.userData.aspect, k, 1); L.sp.position.set(L.g.position.x, L.y + (mapMode ? 1.5 : 0), L.g.position.z); });
  if (marker) { ring.visible = true; ring.position.set(wx(marker.x + .5), .16, wz(marker.y + .5)); ring.scale.setScalar(1 + Math.sin(now * 6) * .12); } else ring.visible = false;
  arrow.position.set(px, people[0].h * base + .75 + Math.sin(now * 4) * .12, pz); arrow.rotation.y = now * 2; arrow.scale.setScalar(mapMode ? 4 : 1);
  // camera
  const portrait = innerWidth < innerHeight, tgt = mapMode ? new THREE.Vector3(ctr, 0, ctr + 2) : playTgt ? new THREE.Vector3(playTgt[0], .8, playTgt[1]) : new THREE.Vector3(px, 1.1, pz);
  const off = mapMode ? new THREE.Vector3(0, portrait ? 96 : 60, portrait ? 52 : 34) : playTgt ? new THREE.Vector3(0, portrait ? 8.5 : 5.5, portrait ? 8 : 7) : new THREE.Vector3(0, portrait ? 15 : 8.6, portrait ? 13.5 : 10.5);
  const want = tgt.clone().add(off); if (!camInit) { camPos.copy(want); camTgt.copy(tgt); camInit = true; }
  camPos.lerp(want, Math.min(1, dt * 4.5)); camTgt.lerp(tgt, Math.min(1, dt * 6)); camera.position.copy(camPos); camera.lookAt(camTgt);
  scene.fog.near = mapMode ? 150 : 40; scene.fog.far = mapMode ? 400 : 125;
  sea.material.opacity = .9 + Math.sin(now * 1.3) * .04;
  renderer.render(scene, camera);
};
C3.pick = function (cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  const hits = ray.intersectObjects(bObjs.filter(o => !o.b.deco && (o.op > .5 || o.b.kind)).map(o => o.g), true);
  if (hits.length) { let o = hits[0].object; while (o && !o.userData.b) o = o.parent; if (o) return { b: o.userData.b }; }
  for (const L of labels) { if (!L.sp) continue; const v = L.sp.position.clone().project(camera), sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight; if (Math.abs(sx - cx) < 60 && Math.abs(sy - cy) < 22) return { b: L.b }; }
  const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(ground, p)) return null;
  return { x: Math.floor(p.x / TS), y: Math.floor(p.z / TS) };
};
C3.screen = function (fx, fy, h) { const v = new THREE.Vector3(wx(fx), h, wz(fy)).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };


/* ================= פנים הבניינים ================= */
let rScene, rCam, rSun, rHemi, rPeople = [], rGroups = {}, rPicks = [], rLab = [];
const RX = px => (px - 200) / 25;                           // קואורדינטת חדר (0..400) -> עולם (-8..8)
const NPCS = { super: [3.6, -2.7, 'female-c'], bank: [-3.2, -3, 'male-d'], school: [3.6, -3, 'female-d'], rest: [.85, -1.5, 'male-e'], tech: [4.7, -2.1, 'female-f'] };
const RCOL = { home: ['#fff1d8', '#c99b6a'], super: ['#e9f7ea', '#d7dde2'], bank: ['#e3ebf5', '#b9c3cd'], school: ['#fff3d0', '#d9b98a'], rest: ['#ffe2cc', '#a8734f'], hotel: ['#fdf3df', '#d9c39a'], tech: ['#e6f0f7', '#aab4bd'] };
function put(g, name, x, y, z, ry, s) { const o = M[name].scene.clone(true); o.position.set(x, y, z); o.rotation.y = ry || 0; o.scale.setScalar(s || 1); g.add(o); return o; }
function boardTexture() { const c = document.createElement('canvas'); c.width = 768; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#2f5d50'; g.fillRect(0, 0, 768, 320);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData.draw = txt => { g.fillStyle = '#2f5d50'; g.fillRect(0, 0, 768, 320); g.fillStyle = '#f4f4ec'; g.textAlign = 'center'; g.direction = 'ltr';
    if (txt) { g.font = '700 110px Rubik, Arial'; g.fillText(txt, 384, 195); } else { g.font = '700 96px Rubik, Arial'; g.fillText('7 × 8 = ?', 384, 140); g.font = '600 50px Rubik, Arial'; g.fillStyle = '#cfe6d8'; g.fillText('apple = תפוח', 384, 250); } t.needsUpdate = true; };
  t.userData.draw(''); return t; }
function buildRoom(id) {
  const g = new THREE.Group(), [wc0, fc] = RCOL[id], wc = id === 'home' && S.wall && WALLS[S.wall] ? WALLS[S.wall][2] : wc0, std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85 }, o || {}));
  const floor = new THREE.Mesh(new THREE.BoxGeometry(17, .3, 30), std(fc)); floor.position.set(0, -.15, 10.7); floor.receiveShadow = true; g.add(floor);
  for (let i = -8; i <= 8; i += 2) { const l = new THREE.Mesh(new THREE.BoxGeometry(.04, .02, 15), std('#000', { transparent: true, opacity: .08 })); l.position.set(i, .01, 3.2); g.add(l); }
  const upper = new THREE.Mesh(new THREE.BoxGeometry(17, 7, .5), std(wc)); upper.position.set(0, 7.5, -4.1); g.add(upper);
  const types = { home: ['wall', 'wall_window_open', 'wall', 'wall_doorway'], super: ['wall', 'wall', 'wall', 'wall_doorway'], bank: ['wall', 'wall', 'wall_window_open', 'wall_doorway'], school: ['wall', 'wall', 'wall_window_open', 'wall_doorway'], rest: ['wall_window_open', 'wall', 'wall', 'wall_doorway'], hotel: ['wall_window_open', 'wall', 'wall_window_open', 'wall_doorway'], tech: ['wall_window_open', 'wall', 'wall', 'wall_doorway'] }[id];
  const tint = o => o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color = new THREE.Color(wc); } });
  types.forEach((t, i) => tint(put(g, 'r_' + t, -6 + i * 4, 0, -4)));
  [-1, 1].forEach(sd => { [-2, 2, 6].forEach(z => tint(put(g, 'r_wall', sd * 8.2, 0, z, Math.PI / 2))); const u = new THREE.Mesh(new THREE.BoxGeometry(.5, 7, 13), std(wc)); u.position.set(sd * 8.2, 7.5, 2.2); g.add(u); });
  put(g, 'r_door_A', 5.2, 0, -4, -.9);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: '#9fd4f0' })); sky.position.set(0, 4, -9); g.add(sky); g.userData.sky = sky;
  const P = (n, x, z, ry, s, y) => put(g, n, x, y || 0, z, ry, s);
  if (id === 'home') {
    P('f_bed_single_A', -6.9, 4.4); P('f_bed_single_B', -4.9, 4.4);
    g.userData.fridge = P('r_fridge_A', -6.2, -3, 0); P('r_stove_multi', -3.9, -3); P('r_extractorhood', -3.9, -3.9);
    g.userData.inFridge = ['food_ingredient_tomato', 'food_ingredient_lettuce', 'food_ingredient_cheese', 'jar_A_medium', 'food_ingredient_carrot', 'ketchup', 'food_ingredient_ham'].map((n, i) => P('r_' + n, -6.55 + (i % 2) * .7, -2.75, 0, .62, [.5, .5, 1.3, 1.3, 2.05, 2.05, 2.7][i]));
    const ck = g.userData.cook = { pot: P('r_pot_A_stew', -3.9, -3, 0, .85, 1.2), pan: P('r_pan_A', -3.9, -3.1, 0, .85, 1.2), board: P('r_cuttingboard', -3.9, -2.9, 0, 1, 1.2), veg: P('r_food_ingredient_lettuce', -4.1, -2.9, 0, .7, 1.25), veg2: P('r_food_ingredient_tomato', -3.6, -2.8, 0, .7, 1.25), steam: [], food: [] };
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5 })); g.add(sp); ck.steam.push(sp); }
    const tb = P('f_table_medium', 4.6, 4.3); ck.top = new THREE.Box3().setFromObject(tb).max.y;
    P('f_chair_A', 3.9, 3.1); P('f_chair_A', 5.3, 3.1); P('f_chair_A', 2.9, 4.3, Math.PI / 2); P('f_chair_A', 6.3, 4.3, -Math.PI / 2);
    ck.seats = [[3.9, 3.15, 0], [5.3, 3.15, 0], [2.95, 4.3, Math.PI / 2], [6.25, 4.3, -Math.PI / 2]];
    ['stew_bowl', 'food_dinner', 'food_burger', 'plate'].forEach(n => { const arr = [[4.1, 3.95], [5.1, 3.95], [3.9, 4.55], [5.3, 4.55]].map(([x, z]) => { const o = P('r_' + n, x, z, 0, .5, ck.top); o.visible = false; return o; }); ck.food.push(arr); });
    ck.salad = [[4.1, 3.95], [5.1, 3.95], [3.9, 4.55], [5.3, 4.55]].map(([x, z]) => { const o = P('r_food_ingredient_lettuce_chopped', x, z, 0, .55, ck.top + .06); o.visible = false; return o; });
    P('f_couch_pillows', 1.15, -2.7); P('f_rug_oval_A', -.2, 2.9, 0, 1.6); P('f_lamp_standing', -7.2, 1.4);
    P('f_table_low', -1.6, -3.1, 0, .72); const tvb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, .14), std('#16181d', { roughness: .4 })); tvb.position.set(-1.6, 1.05, -3.1); g.add(tvb);
    const tvs = new THREE.Mesh(new THREE.PlaneGeometry(1.72, .97), new THREE.MeshBasicMaterial({ color: '#0b0d12' })); tvs.position.set(-1.6, 1.05, -3.02); g.add(tvs);
    const tvl = new THREE.PointLight('#9fd0ff', 0, 9); tvl.position.set(-1.6, 1.4, -1.8); g.add(tvl); g.userData.tv = { tvs, tvl, tvb }; P('f_bed_double_A', 5.9, -1.2, -Math.PI / 2, .95).position.x = 4.2; P('f_pictureframe_large_A', 1.15, -3.75, 0, 1.3, 2.9); P('f_cactus_medium_A', 7.2, 2.2);
    const hid = arr => { arr.forEach(o => { o.visible = false; }); return arr; }, box = (w, h, d, c, x, y, z, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(c)); m.position.set(x, y, z); m.castShadow = true; (par || g).add(m); return m; };
    const bike = (x, z, c) => { const b = new THREE.Group(), wm = std('#2a2f38'); [-.42, .42].forEach(dx => { const w = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 8, 20), wm); w.position.set(dx, .35, 0); w.castShadow = true; b.add(w); });
      box(.9, .07, .07, c, 0, .62, 0, b).rotation.z = .25; box(.07, .5, .07, c, -.2, .62, 0, b); box(.3, .08, .16, '#1c2733', -.2, .9, 0, b); box(.07, .6, .07, c, .38, .7, 0, b).rotation.z = -.3; box(.08, .07, .5, '#1c2733', .3, 1, 0, b); b.position.set(x, 0, z); b.rotation.y = .5; g.add(b); return b; };
    const desk = P('f_table_small', -2.7, 4.6, 0, 1.15), dt0 = new THREE.Box3().setFromObject(desk).max.y;
    g.userData.deco = { plant: hid([P('f_cactus_medium_A', -7.3, -1.3, 0, 1.7)]), pic: hid([P('f_pictureframe_large_A', -1.6, -3.75, 0, 1.25, 3.05)]), rug: hid([P('f_rug_rectangle_A', 1.15, -.9, 0, 1.25)]), shelf: hid([P('f_shelf_A_big', -3.9, -3.75, 0, 1.05, 3.6), P('f_book_set', -4.1, -3.5, 0, 1.15, 3.95)]),
      chair: hid([P('f_armchair_pillows', -7.1, .2, Math.PI / 2)]), cab: hid([P('f_cabinet_medium_decorated', 7.2, -3.3)]) };
    g.userData.dream = { bikes: hid([bike(.4, 4.9, '#e2574c'), bike(1.6, 4.9, '#3f88c5')]), pc: hid([desk, box(.9, .58, .07, '#1c2733', -2.7, dt0 + .45, 4.5), box(.1, .2, .1, '#3a4450', -2.7, dt0 + .1, 4.5), box(.6, .04, .22, '#e9eef2', -2.7, dt0 + .03, 4.85)]) };
    const pcs = new THREE.Mesh(new THREE.PlaneGeometry(.8, .48), new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#4aa8e8', emissiveIntensity: .7 })); pcs.position.set(-2.7, dt0 + .45, 4.54); pcs.visible = false; g.add(pcs); g.userData.dream.pc.push(pcs);
    const dog = new THREE.Group(), dc = '#c98b4a'; box(.95, .42, .42, dc, 0, .52, 0, dog); box(.4, .4, .4, dc, .58, .82, 0, dog); box(.22, .16, .2, '#f3e2c7', .84, .74, 0, dog); box(.08, .08, .08, '#1c2733', .96, .78, 0, dog);
    [-.14, .14].forEach(z => box(.1, .22, .1, '#8a5a2c', .52, 1.06, z, dog)); [[-.35, -.14], [-.35, .14], [.35, -.14], [.35, .14]].forEach(([x, z]) => box(.12, .34, .12, dc, x, .17, z, dog));
    const tail = new THREE.Group(); tail.position.set(-.48, .68, 0); box(.1, .4, .1, dc, 0, .2, 0, tail); tail.rotation.z = .6; dog.add(tail); dog.userData.tail = tail; dog.scale.setScalar(.95); dog.visible = false; g.add(dog); g.userData.dog = dog;
  } else if (id === 'super') {
    const pr = ['tomatoes', 'cheese', 'carrots', 'lettuce', 'buns', 'onions', 'potatoes'];
    for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) { P('f_shelf_A_big', -6.6 + i * 2.2, -3.75, 0, 1.05, 2 + r * 1.15); P('r_crate_' + pr[(i * 2 + r) % 7], -6.6 + i * 2.2, -3.45, 0, .42, 2.1 + r * 1.15); }
    ['tomatoes', 'carrots', 'cheese', 'lettuce', 'potatoes', 'onions', 'buns'].forEach((n, i) => P('r_crate_' + n, -7 + i * 1.45, -2.9 + (i % 2) * .15, 0, .68));
    P('r_kitchentable_A_large', 3.6, -1.4); const reg = new THREE.Mesh(new THREE.BoxGeometry(.8, .6, .6), std('#e9eef2')); reg.position.set(4.3, 1.3, -1.4); reg.castShadow = true; g.add(reg);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.55, .3), std('#8fd0a8', { emissive: '#4fb37c', emissiveIntensity: .5 })); scr.position.set(4.3, 1.35, -1.09); g.add(scr);
    g.userData.su = { items: ['r_food_ingredient_tomato', 'r_food_ingredient_cheese', 'r_ketchup', 'r_food_ingredient_carrot'].map((n, i) => { const m = P(n, 2.55 + i * .36, -1.25, 0, .8, 1.02); m.visible = false; return m; }), bag: P('r_crate_buns', 3.75, -1.35, 0, .42, 1.02) }; g.userData.su.bag.visible = false;
  } else if (id === 'bank') {
    [-5.2, -3.2, -1.2].forEach(x => P('r_kitchencounter_straight_A', x, -1.7));
    const glass = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, .08), new THREE.MeshStandardMaterial({ color: '#bfe3f2', transparent: true, opacity: .28, roughness: .1 })); glass.position.set(-3.2, 1.9, -1.2); g.add(glass);
    const atm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.1, 1), std('#0e8f73', { roughness: .5 })); atm.position.set(2.4, 1.55, -3.2); atm.castShadow = true; g.add(atm);
    const as = new THREE.Mesh(new THREE.PlaneGeometry(1, .7), std('#dffaf2', { emissive: '#7fe9d0', emissiveIntensity: .6 })); as.position.set(2.4, 2.2, -2.69); g.add(as);
    const kp = new THREE.Mesh(new THREE.BoxGeometry(1, .12, .4), std('#1c2733')); kp.position.set(2.4, 1.45, -2.6); g.add(kp);
    P('f_cactus_medium_A', 4.2, -3.2, 0, 1.3); P('f_armchair_pillows', -7, 1.2, Math.PI / 2); P('f_pictureframe_large_A', -3.2, -3.75, 0, 1.4, 3); P('f_pictureframe_medium', -6.4, -3.75, 0, 1.3, 2.9);
  } else if (id === 'school') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.6, .15), std('#8a5f3c')); board.position.set(-2.6, 2.5, -3.72); g.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.3), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: .9 })); face.position.set(-2.6, 2.5, -3.63); g.add(face); g.userData.st = { txt: '', draw: face.material.map.userData.draw };
    [-5.6, -3.2, -.8].forEach(x => { P('f_table_small', x, -.9, 0, 1.25); P('f_chair_stool', x, -2, 0, 1.1); });
    P('f_table_medium', 3.6, -1.6); P('f_book_set', 3.2, -1.6, .3, 1, 1.25); P('f_shelf_A_big', 2.2, -3.75, 0, 1.1, 2.9); P('f_book_set', 2, -3.5, 0, 1.2, 3.25);
  } else if (id === 'rest') {
    const sh = g.userData.sh = { tx: [-6.2, -3.2], plates: [], steam: [], veg: [] };
    sh.tx.forEach(x => { P('f_rug_rectangle_A', x, -.6, 0, 1); P('r_table_round_A_decorated', x, -.8, 0, .8); P('r_chair_A', x - 1.5, -.8, Math.PI / 2, 1.15); P('r_chair_A', x + 1.5, -.8, -Math.PI / 2, 1.15);
      const o = { stew: P('r_stew_bowl', x + .35, -.8, 0, .6, .82), burger: P('r_food_burger', x + .35, -.8, 0, .6, .82), salad: P('r_food_ingredient_lettuce_chopped', x + .35, -.8, 0, .7, .86) }; Object.values(o).forEach(m => { m.visible = false; }); sh.plates.push(o); });
    g.userData.fridge = P('r_fridge_A', -.2, -3); P('r_stove_multi', 1.9, -3); P('r_extractorhood', 1.9, -3.9); P('r_kitchencounter_straight_A', 3.9, -3); P('r_cuttingboard', 3.9, -2.9, 0, 1, 1.02);
    sh.pot = P('r_pot_A_stew', 1.9, -3, 0, .85, 1.2); sh.veg = [P('r_food_ingredient_lettuce', 3.7, -2.9, 0, .7, 1.08), P('r_food_ingredient_tomato', 4.2, -2.85, 0, .7, 1.08)];
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5 })); g.add(sp); sh.steam.push(sp); }
    sh.dish = P('r_plate', 0, 0, 0, .55); sh.dish.visible = false; P('f_pictureframe_large_A', -4.7, -3.75, 0, 1.3, 2.9);
  } else if (id === 'tech') {
    const w = g.userData.wk = { desks: [-1.7, .8, 3.3], scr: [] };
    w.desks.forEach(x => { P('f_table_medium', x, -3); P('f_chair_A', x - .35, -1.9, Math.PI, 1.1);
      const st = new THREE.Mesh(new THREE.BoxGeometry(.12, .4, .12), std('#3a4450')); st.position.set(x + .45, 1.42, -3.15); g.add(st);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, .72, .08), std('#1c2733')); b.position.set(x + .45, 1.95, -3.15); b.castShadow = true; g.add(b);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.03, .6), new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#4aa8e8', emissiveIntensity: .7 })); sc.position.set(x + .45, 1.95, -3.105); g.add(sc); w.scr.push(sc);
      const kb = new THREE.Mesh(new THREE.BoxGeometry(.8, .05, .28), std('#e9eef2')); kb.position.set(x - .2, 1.27, -2.7); g.add(kb); });
    P('f_rug_rectangle_A', -5.6, -1.4, 0, 1.5); P('f_table_medium', -5.6, -1.5, 0, 1.2); [-6.8, -5.6, -4.4].forEach(x => P('f_chair_A', x, -2.8, 0, 1.1)); P('f_chair_A', -3.4, -1.5, -Math.PI / 2, 1.1);
    P('f_pictureframe_large_A', -5.6, -3.75, 0, 1.3, 3.1); P('f_cactus_medium_A', 5.6, 1.2, 0, 1.3); P('f_lamp_standing', -7.5, -3.2); P('f_pictureframe_medium', .8, -3.75, 0, 1.3, 3.4);
  } else if (id === 'hotel') {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(5.4, .22, 3.4), std('#f4f1ea')); rim.position.set(-4.4, .11, -1.9); g.add(rim);
    const water = new THREE.Mesh(new THREE.BoxGeometry(4.9, .06, 2.9), new THREE.MeshPhongMaterial({ color: '#35b6e6', shininess: 100, specular: 0xbbeeff, transparent: true, opacity: .92 })); water.position.set(-4.4, .21, -1.9); g.add(water); g.userData.water = water;
    [[-6.4, 1.4], [-4.4, 1.6], [-2.6, 1.4]].forEach(([x, z], i) => { const b2 = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, 1.9), std(['#e2574c', '#f2c14e', '#3f88c5'][i])); b2.position.set(x, .32, z); b2.castShadow = true; g.add(b2); const lg = new THREE.Mesh(new THREE.BoxGeometry(.8, .25, 1.7), std('#f7f3ea')); lg.position.set(x, .14, z); g.add(lg); });
    P('r_table_round_A_decorated', .3, -2.3, 0, .8); P('r_chair_A', -1.5, -2.3, Math.PI / 2, 1.1); P('r_chair_A', 2, -2.3, -Math.PI / 2, 1.1);
    P('f_bed_double_A', 5.9, -1.2, -Math.PI / 2, .95).position.x = 4.2; P('f_pictureframe_large_A', 4.2, -3.75, 0, 1.3, 2.9); P('f_cactus_medium_A', 7.2, 2.2); P('f_rug_rectangle_A', .3, 2.6, 0, 1.5); P('f_armchair_pillows', 7, .2, -Math.PI / 2);
  }
  g.traverse(o => { if (o.isMesh && o !== sky && o !== floor && o !== upper) { o.castShadow = true; o.receiveShadow = true; } });
  // אזורי לחיצה ותוויות
  ROOMS[id].spots.concat(DOOR).forEach(s => { const cx = s.box[0] + s.box[2] / 2, low = s.box[1] > 380, w = Math.max(1.6, s.box[2] / 25);
    const z0 = s.pk ? s.pk[0] : (low ? 2.9 : -2.4), dp = s.pk ? s.pk[1] : (low ? 2.2 : 3.4), hh = s.pk ? s.pk[2] : (low ? .5 : 4.6);
    const pk = new THREE.Mesh(new THREE.BoxGeometry(w, hh, dp), new THREE.MeshBasicMaterial({ visible: false })); pk.position.set(RX(cx), hh / 2, z0); pk.userData.spot = s; g.add(pk);
    g.userData.labels = g.userData.labels || []; g.userData.labels.push({ s, x: RX(cx), y: s.pk ? s.pk[2] + .5 : low ? .9 : (s === DOOR ? 4.5 : 4.45), z: s.pk ? s.pk[0] : low ? 3.3 : -3.3, low, sp: null, t: null, pk }); });
  rScene.add(g); return g;
}
function initRooms() {
  rScene = new THREE.Scene(); rScene.background = new THREE.Color('#2a211c');
  rCam = new THREE.PerspectiveCamera(36, 1, .5, 200);
  rHemi = new THREE.HemisphereLight(0xfff4e0, 0x8a7460, 1.25); rScene.add(rHemi);
  rSun = new THREE.DirectionalLight(0xfff0d8, 2.1); rSun.position.set(-6, 14, 12); rSun.castShadow = true; rSun.shadow.mapSize.set(2048, 2048);
  Object.assign(rSun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -8, near: 1, far: 50 }); rSun.shadow.bias = -.0005; rSun.shadow.normalBias = .05; rScene.add(rSun);
  for (let i = 0; i < 8; i++) rPeople.push(makePerson(rScene));
}
function rPerson(P, kind, x, z, sc, walk, dir, vis, dt, anim) {
  P.holder.visible = vis; if (!vis) return null; setKind(P, kind);
  const tr = walk ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : 0; P.ry += (tr - P.ry) * Math.min(1, dt * 12);
  P.holder.position.set(x, 0, z); P.holder.rotation.set(0, P.ry, 0); P.holder.scale.setScalar(sc);
  play(P, anim || (walk ? 'walk' : 'idle'), dt, walk ? 1.25 : 1);
  return new THREE.Vector3(x, P.h * sc + .5, z);
}
C3.whoPos = {};
C3.renderRoom = function (night) {
  const dt = Math.min(.05, clock.getDelta()), id = room.id, portrait = innerWidth < innerHeight;
  if (!rGroups[id]) rGroups[id] = buildRoom(id);
  Object.entries(rGroups).forEach(([k, g]) => { g.visible = k === id; }); const g = rGroups[id];
  g.userData.sky.material.color.set(night ? '#16224a' : '#9fd4f0'); rSun.intensity = night ? 1.5 : 2.1; rSun.color.set(night ? '#ffd9a0' : '#fff0d8'); rHemi.intensity = night ? 1.05 : 1.25;
  const A = 2.5, pos = {}, px = RX(room.px);
  const ck = id === 'home' ? g.userData.cook : null, cook = ck && FX.cook ? FX.cook : null, eating = cook && cook.eat, tt = performance.now() / 1000;
  if (ck) { const d = cook ? cook.dish : '', cooking = !!cook && !eating; ck.pot.visible = cooking && d === 'stew'; ck.pan.visible = cooking && (d === 'dinner' || d === 'burger'); ck.board.visible = ck.veg.visible = ck.veg2.visible = cooking && d === 'salad';
    ck.steam.forEach((sp, i) => { const u = (tt * .7 + i / 6) % 1; sp.visible = cooking && d !== 'salad'; sp.position.set(-3.9 + Math.sin(i * 2.3 + tt) * .25, 1.7 + u * 1.5, -3 + Math.cos(i * 1.7) * .15); sp.scale.setScalar(.6 + u); sp.material.opacity = .55 * (1 - u); });
    const di = { stew: 0, dinner: 1, burger: 2, salad: 3 }[d]; ck.food.forEach((arr, j) => arr.forEach((o, q) => { o.visible = !!eating && j === di && q < cook.n; })); ck.salad.forEach((o, q) => { o.visible = !!eating && d === 'salad' && q < cook.n; });
    g.userData.inFridge.forEach((o, i) => { o.visible = i < S.food; }); }
  if (g.userData.deco) { Object.entries(g.userData.deco).forEach(([k, a]) => a.forEach(o => { o.visible = !!S.deco[k]; })); Object.entries(g.userData.dream).forEach(([k, a]) => a.forEach(o => { o.visible = !!S.dreams[k]; }));
    const big = S.dreams.tv ? 1.5 : 1, tv = g.userData.tv; [tv.tvb, tv.tvs].forEach(o => { o.scale.set(big, big, 1); o.position.y = 1.05 + (big - 1) * .6; });
    const dog = g.userData.dog; dog.visible = !!S.pet; if (S.pet) { FX.pet = Math.max(0, (FX.pet || 0) - dt); const jump = FX.pet > 0, u = Math.sin(tt * .5), x = 2.6 + (jump ? 0 : u * .9), dir = Math.cos(tt * .5) >= 0 ? 0 : Math.PI;
      dog.position.set(x, jump ? Math.abs(Math.sin(tt * 9)) * .45 : Math.abs(Math.sin(tt * 6)) * .04, 2.3); dog.rotation.y = jump ? -Math.PI / 2 : dir; dog.userData.tail.rotation.x = Math.sin(tt * (jump ? 22 : 9)) * .5; } }
  if (!rScene.userData.carry) { const c = M.r_crate_tomatoes.scene.clone(true); c.scale.setScalar(.5); rScene.add(c); rScene.userData.carry = c; }
  const F = id === 'rest' ? FX.shift : null, sh = g.userData.sh, busy = F && F.busy, intv = FX.intv && (id === 'rest' || id === 'tech');
  const Wk = FX.shift && FX.shift.job !== 'cook' ? FX.shift : null, wa = Wk ? (Wk.job === 'support' ? 'sit' : (Wk.busy || Wk.fx > 0) ? 'interact-right' : 'idle') : null;
  if (!sh) for (let i = 5; i < rPeople.length; i++) rPeople[i].holder.visible = false;
  const carry = (FX.carry && id === 'super') || !!(F && F.hold && F.hold.stage !== 'ready' && !busy); rScene.userData.carry.visible = carry; if (carry) rScene.userData.carry.position.set(px + (pl.walk ? room.dir * .75 : 0), 1.05, 1.7 + (pl.walk ? 0 : .75));
  if (sh) { sh.pot.visible = !!(busy && busy.st === 'stove'); sh.veg.forEach(v => { v.visible = !!(busy && busy.st === 'board'); });
    sh.steam.forEach((sp, i) => { const u = (tt * .7 + i / 5) % 1; sp.visible = sh.pot.visible; sp.position.set(1.9 + Math.sin(i * 2.3 + tt) * .25, 1.7 + u * 1.5, -3 + Math.cos(i * 1.7) * .15); sp.scale.setScalar(.6 + u); sp.material.opacity = .55 * (1 - u); });
    sh.plates.forEach((o, i) => { const t = F && F.tables[i]; Object.entries(o).forEach(([d, m]) => { m.visible = !!(t && t.st === 'eating' && t.dish === d); }); });
    const ready = !!(F && F.hold && F.hold.stage === 'ready'); sh.dish.visible = ready; if (ready) sh.dish.position.set(px + (pl.walk ? room.dir * .7 : 0), 1.25, 1.7 + (pl.walk ? 0 : .7));
    [0, 1].forEach(i => { const P = rPeople[5 + i], t = F && F.tables[i]; if (!t || t.st === 'empty') { P.holder.visible = false; return; }
      const sx = sh.tx[i] + 1.5, moving = t.st === 'coming' || t.st === 'leaving'; let x = sx, z = -.8;
      if (moving) { const u = Math.min(1, t.t / 1.6), v = t.st === 'coming' ? u : 1 - u; x = 5.6 + (sx - 5.6) * v; z = 1.3 + (-.8 - 1.3) * v; }
      rPerson(P, t.kind, x, z, A, false, 1, true, dt, moving ? 'walk' : 'sit'); P.holder.position.y = moving ? 0 : .42; P.holder.rotation.set(0, moving ? (t.st === 'coming' ? -Math.PI / 2 : Math.PI / 2) : -Math.PI / 2, 0);
      pos['c' + i] = new THREE.Vector3(sh.tx[i] + .3, 3.1, -.8); }); }
  const seat = (P, i) => { const st = ck.seats[i]; P.holder.position.set(st[0], .42, st[1]); P.holder.rotation.set(0, st[2], 0); };
  const ps = (id === 'home' || id === 'hotel') ? FX.pose : null;
  pos[0] = rPerson(rPeople[0], CH(0), ps ? ps.x : px, ps ? ps.z : 1.7, A, (ps || cook || Wk) ? false : pl.walk, room.dir, true, dt, wa ? wa : ps ? (ps.lie ? 'idle' : 'sit') : cook ? (eating ? 'sit' : 'interact-right') : intv ? 'sit' : busy ? 'interact-right' : ((carry || (sh && sh.dish.visible)) && !pl.walk ? 'holding-both' : null)); rPeople[0].holder.position.y = ps ? ps.y - .45 : 0;
  if (ps && ps.lie) { rPeople[0].holder.rotation.set(0, 0, -Math.PI / 2); rPeople[0].holder.position.x = ps.x - 1; }
  if (cook && !eating) { rPeople[0].holder.position.set(-3.9, 0, -1.7); rPeople[0].holder.rotation.set(0, Math.PI, 0); }
  if (eating) seat(rPeople[0], 0);
  if (busy) rPeople[0].holder.rotation.set(0, Math.PI, 0), rPeople[0].holder.position.z = -1.6;
  if (intv && sh) { rPeople[0].holder.position.set(sh.tx[0] + 1.5, .42, -.8); rPeople[0].holder.rotation.set(0, -Math.PI / 2, 0); }
  if (g.userData.fridge) g.userData.fridge.traverse(o => { if (/door/.test(o.name)) o.rotation.y += ((FX.fridge ? -1.35 : 0) - o.rotation.y) * Math.min(1, dt * 7); });
  if (g.userData.tv) { const t = performance.now() / 1000, on = FX.tv; g.userData.tv.tvs.material.color.setHSL(on ? (t * .23) % 1 : .62, on ? .65 : .2, on ? .5 + .12 * Math.sin(t * 9) : .04); g.userData.tv.tvl.intensity = on ? 5 + 2 * Math.sin(t * 11) : 0; }
  S.kids.forEach((k, i) => { const P = rPeople[1 + i], kk = CH(2 + i);
    if (k.place === 'with') pos[2 + i] = rPerson(P, kk, RX(room.kx[i]), 2.5 + i * .6, A * KS[i], eating ? false : kd[i].walk, room.dir, true, dt, eating ? 'sit' : null);
    else if (id === 'home' && k.place === 'bed') { rPerson(P, kk, -6.9 + i * 2, 4.4 + .95, A * KS[i], false, 1, true, dt); P.holder.rotation.set(-Math.PI / 2, 0, 0); P.holder.position.y = .8; }
    else if (id === 'home' && k.place === 'home') pos[2 + i] = rPerson(P, kk, RX(170 + i * 50), 3.1, A * KS[i], false, 1, true, dt, eating || i ? 'sit' : 'idle');
    else if (id === 'school' && i === 0 && k.place === 'school') pos[2] = rPerson(P, kk, -5.6, -.1, A * KS[0], false, 1, true, dt);
    else rPerson(P, kk, 0, 0, 1, false, 1, false, dt);
    if (eating && (k.place === 'home' || k.place === 'with')) seat(P, 2 + i); });
  pos[1] = rPerson(rPeople[3], CH(1), -1.9, -1.2, A, false, 1, id === 'home' && partnerHome(), dt, eating ? 'sit' : null); if (eating && rPeople[3].holder.visible) seat(rPeople[3], 1);
  const n = NPCS[id]; pos[4] = rPerson(rPeople[4], intv ? 'male-d' : n ? n[2] : 'worker', n ? n[0] : 0, n ? n[1] : 0, A, false, 1, !!n, dt, intv ? 'sit' : (F && Math.floor(tt / 3) % 2 ? 'interact-right' : null));
  if (intv && sh) { rPeople[4].holder.position.set(sh.tx[0] - 1.5, .42, -.8); rPeople[4].holder.rotation.set(0, Math.PI / 2, 0); } else if (F) rPeople[4].holder.rotation.set(0, Math.PI, 0);
  const sitAt = (P, x, z, ry) => { P.holder.position.set(x, .42, z); P.holder.rotation.set(0, ry, 0); }, standAt = (P, x, z, ry) => { P.holder.position.set(x, 0, z); P.holder.rotation.set(0, ry, 0); }, head = (x, z, y) => new THREE.Vector3(x, y || 3.1, z);
  if (id === 'super') { const su = g.userData.su, c = Wk && Wk.c, at = !!(c && c.st === 'at'); su.items.forEach((m, i) => { m.visible = at && i < c.items.length && i >= c.n; }); su.bag.visible = at && c.n > 0;
    if (c) { const u = Math.min(1, c.t / 1.6), v = c.st === 'coming' ? u : c.st === 'leaving' ? 1 - u : 1, x = 6.4 + (2.2 - 6.4) * v, z = 1.8 + (.2 - 1.8) * v;
      rPerson(rPeople[5], c.kind, x, z, A, false, 1, true, dt, at ? 'idle' : 'walk'); rPeople[5].holder.rotation.set(0, at ? 2.2 : c.st === 'coming' ? -1.9 : 1.2, 0); pos.c0 = head(x, z); }
    if (Wk) { standAt(rPeople[0], 3.3, -2.6, 0); standAt(rPeople[4], 1.3, -2.2, .5); pos[4] = head(1.3, -2.2, 2.6); } }
  if (id === 'school') { const T = Wk, on = !!T || (S.min >= 480 && S.min < 960), st = g.userData.st, bt = (T && T.board) || '';
    if (bt !== st.txt) { st.txt = bt; st.draw(bt); }
    STU.forEach((q, i) => { const P = rPeople[5 + i], x = [-5.6, -3.2, -.8][i], up = T && T.stu === i && T.ph === 'hand'; rPerson(P, q[1], x, -2, A * .82, false, 1, on, dt, up ? 'emote-yes' : 'sit'); if (on) { sitAt(P, x, -1.95, 0); P.holder.position.y = .85; pos['s' + i] = head(x, -2, 3.2); } });
    if (T) { const wr = T.ph === 'writing'; standAt(rPeople[0], wr ? .4 : 1.4, wr ? -3.1 : -2.4, wr ? Math.PI : -.5); } }
  if (id === 'tech') { const w = g.userData.wk, T = Wk;
    if (FX.intv) { [['male-d', -5.6], ['female-a', -6.8], ['male-g', -4.4]].forEach((q, i) => { const P = rPeople[4 + i]; rPerson(P, q[0], q[1], -2.8, A, false, 1, true, dt, 'sit'); sitAt(P, q[1], -2.8, 0); pos['i' + i] = head(q[1], -2.8, 3.2); }); sitAt(rPeople[0], -3.4, -1.5, -Math.PI / 2); }
    else { ['male-b', 'female-e'].forEach((k, i) => { const P = rPeople[5 + i], x = w.desks[i] - .35; rPerson(P, k, x, -1.9, A, false, 1, true, dt, 'sit'); sitAt(P, x, -1.9, Math.PI); pos['w' + i] = head(x, -1.9, 3); });
      rPeople[4].holder.rotation.set(0, -1.2, 0); if (T) { sitAt(rPeople[0], w.desks[2] - .35, -1.9, Math.PI); pos[0] = head(w.desks[2] + .45, -3.1, 3); } }
    w.scr.forEach((sc, i) => { const ring = T && T.ph === 'ring' && i === 2; sc.material.emissive.set(ring ? '#ff7a2a' : '#4aa8e8'); sc.material.color.set(ring ? '#ffd0a8' : '#9fd8ff'); sc.material.emissiveIntensity = ring ? .7 + .5 * Math.sin(tt * 14) : .7; }); }
  // labels
  g.userData.labels.forEach(L => { const t = spotLabel(L.s); if (t !== L.t) { if (L.sp) { g.remove(L.sp); L.sp.material.map.dispose(); L.sp = null; } if (t) { L.sp = labelSprite(t, false); L.sp.position.set(L.x, L.y, L.z); g.add(L.sp); } L.t = t; }
    if (L.sp) { const k = (portrait ? .78 : .62) * (L.low ? .7 : 1); L.sp.scale.set(k * L.sp.userData.aspect, k, 1); } });
  // camera
  const Wv = portrait ? 9.6 : Math.min(17, 9.5 * innerWidth / innerHeight); rCam.aspect = innerWidth / innerHeight; rCam.fov = portrait ? 40 : 36; rCam.updateProjectionMatrix();
  const hf = 2 * Math.atan(Math.tan(rCam.fov * Math.PI / 360) * rCam.aspect), d = (Wv / 2) / Math.tan(hf / 2), lim = Math.max(0, 8.3 - Wv / 2), cxw = THREE.MathUtils.clamp(px, -lim, lim);
  rCam.userData.x = rCam.userData.x === undefined ? cxw : rCam.userData.x + (cxw - rCam.userData.x) * Math.min(1, dt * 5);
  const ty = portrait ? 1.7 : 2.5; rCam.position.set(rCam.userData.x, ty + d * .3, d * .95); rCam.lookAt(rCam.userData.x, ty, -1);
  rSun.target.position.set(0, 0, 0);
  renderer.render(rScene, rCam);
  C3.whoPos = {}; Object.entries(pos).forEach(([k, v]) => { if (v) { const q = v.clone().project(rCam); C3.whoPos[k] = { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; } });
};
C3.rebuild = id => { const g = rGroups[id]; if (g) { rScene.remove(g); delete rGroups[id]; } };
C3.roomPick = function (cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), rCam);
  const g = rGroups[room.id]; if (!g) return null;
  for (const L of g.userData.labels) { if (!L.sp) continue; const v = L.sp.position.clone().project(rCam), sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight; if (Math.abs(sx - cx) < 70 && Math.abs(sy - cy) < 24) return { spot: L.s }; }
  const hits = ray.intersectObjects(g.userData.labels.filter(L => L.t).map(L => L.pk), false);
  if (hits.length) return { spot: hits[0].object.userData.spot };
  const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(ground, p)) return null; return { px: p.x * 25 + 200 };
};

init().catch(e => { C3.failed = true; console.error('3D city failed to load', e); });
