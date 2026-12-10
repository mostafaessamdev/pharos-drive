// Campus geometry: one merged mesh per facade style, instanced props. Built for low draw calls.
import * as THREE from '../vendor/three.module.min.js';
import { groundTexture, GROUND, facadeTexture, signTexture, skyTexture } from './textures.js';

const UV_U = 4.0;    // one texture bay every 4 m
const UV_V = 3.5;    // one floor every 3.5 m

export const PLAN = {
  buildings: [
    { x: -80, z: 18, w: 62, d: 44, h: 26, style: 'lab', name: 'كلية الهندسة' },
    { x: 76, z: 14, w: 54, d: 38, h: 22, style: 'lab', name: 'كلية الصيدلة' },
    { x: 0, z: -56, w: 46, d: 34, h: 17, style: 'hall', name: 'القاعة الكبرى' },
    { x: 72, z: -84, w: 34, d: 28, h: 19, style: 'lab', name: 'المكتبة المركزية' },
    { x: -76, z: -74, w: 40, d: 30, h: 20, style: 'brick', name: 'كلية إدارة الأعمال' },
    { x: -124, z: -40, w: 26, d: 22, h: 14, style: 'lab', name: '' },
    { x: -38, z: 62, w: 24, d: 17, h: 8, style: 'villa', name: 'الكافيتيريا' },
    { x: 108, z: 34, w: 30, d: 24, h: 13, style: 'lab', name: 'الصالة الرياضية' },
    { x: -118, z: 96, w: 26, d: 18, h: 10, style: 'villa', name: 'مبنى الإدارة' },
    { x: 0, z: -112, w: 64, d: 20, h: 12, style: 'lab', name: 'المدينة الجامعية' },
  ],
};

class Builder {
  constructor() { this.styles = {}; this.roofs = { pos: [], nor: [], uv: [], col: [] }; this.colliders = []; this.tint = [1, 1, 1]; }
  buf(style) {
    if (!this.styles[style]) this.styles[style] = { pos: [], nor: [], uv: [], col: [] };
    return this.styles[style];
  }
  quad(style, p0, p1, p2, p3, n, horiz) {
    const b = this.buf(style);
    const u = (p) => (horiz === 'x' ? p[0] : p[2]) / UV_U;
    const v = (p) => p[1] / UV_V;
    for (const p of [p0, p1, p2, p0, p2, p3]) {
      b.pos.push(p[0], p[1], p[2]);
      b.nor.push(n[0], n[1], n[2]);
      b.uv.push(u(p), v(p));
      b.col.push(this.tint[0], this.tint[1], this.tint[2]);
    }
  }
  box(x, z, w, d, h, style = 'lab', { y0 = 0, collide = true, roof = true } = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y0 + h;
    this.quad(style, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 'x');
    this.quad(style, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 'x');
    this.quad(style, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 'z');
    this.quad(style, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 'z');
    if (roof) {
      const r = this.roofs;
      for (const p of [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z1], [x1, y1, z0], [x0, y1, z0]]) {
        r.pos.push(p[0], p[1], p[2]); r.nor.push(0, 1, 0); r.uv.push(p[0] / 8, p[2] / 8);
        r.col.push(this.tint[0], this.tint[1], this.tint[2]);
      }
    }
    if (collide) this.colliders.push({ x, z, w, d, h: y1 });
    return this;
  }
  geometry(b) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  build(scene) {
    for (const [style, b] of Object.entries(this.styles)) {
      if (!b.pos.length) continue;
      const m = new THREE.Mesh(this.geometry(b), new THREE.MeshLambertMaterial({ map: facadeTexture(style), vertexColors: true }));
      m.matrixAutoUpdate = false; m.updateMatrix();
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
    }
    if (this.roofs.pos.length) {
      const m = new THREE.Mesh(this.geometry(this.roofs), new THREE.MeshLambertMaterial({ color: 0xb9b1a0, vertexColors: true }));
      m.matrixAutoUpdate = false; m.updateMatrix();
      m.receiveShadow = true;
      scene.add(m);
    }
  }
}

function instanced(scene, geo, mat, placements) {
  const mesh = new THREE.InstancedMesh(geo, mat, placements.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const e = new THREE.Euler();
  placements.forEach((pl, i) => {
    p.set(pl.x, pl.y || 0, pl.z);
    e.set(0, pl.rot || 0, 0);
    q.setFromEuler(e);
    const sc = pl.s || 1;
    s.set(sc, pl.sy || sc, sc);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

const isMobile = (typeof window !== 'undefined') && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);

// Seven drooping fronds baked into one geometry so a whole palm canopy is one instance.
function palmCanopyGeometry() {
  const pos = [], nor = [], uv = [];
  const FRONDS = 7, LEN = 3.1, WID = 0.62, DROP = 1.25, Y = 7.0;
  for (let i = 0; i < FRONDS; i++) {
    const a = (i / FRONDS) * Math.PI * 2 + 0.4;
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = -dz, pz = dx;
    const tipX = dx * LEN, tipZ = dz * LEN, tipY = Y - DROP;
    const midX = dx * LEN * 0.5, midZ = dz * LEN * 0.5, midY = Y + 0.12;
    const lx = midX + px * WID, lz = midZ + pz * WID;
    const rx = midX - px * WID, rz = midZ - pz * WID;
    const quad = [
      [0, Y, 0], [lx, midY, lz], [tipX, tipY, tipZ],
      [0, Y, 0], [tipX, tipY, tipZ], [rx, midY, rz],
    ];
    for (const v of quad) {
      pos.push(v[0], v[1], v[2]);
      nor.push(0, 1, 0);
      uv.push(v[0] / 4, v[2] / 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function buildCampus(scene) {
  const B = new Builder();
  const landmarks = {};
  const carSpawns = [];
  const collectibles = [];

  // ---------- ground ----------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND.x1 - GROUND.x0, GROUND.z1 - GROUND.z0),
    new THREE.MeshLambertMaterial({ map: groundTexture(PLAN) })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((GROUND.x0 + GROUND.x1) / 2, 0, (GROUND.z0 + GROUND.z1) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: 0xb0a58d }));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.06; scene.add(far);

  // ---------- buildings ----------
  const TINTS = [
    [1.00, 0.98, 0.94], [0.94, 0.97, 1.00], [1.00, 0.95, 0.88], [0.96, 0.94, 0.90],
    [0.92, 0.97, 0.96], [1.00, 0.92, 0.88], [0.95, 0.95, 0.99], [0.99, 0.96, 0.90],
  ];
  let bi = 0;
  for (const b of PLAN.buildings) {
    B.tint = TINTS[bi++ % TINTS.length];
    B.box(b.x, b.z, b.w, b.d, b.h, b.style);
    B.box(b.x, b.z, b.w + 1.1, b.d + 1.1, 1.3, 'plinth', { roof: true });
    B.box(b.x, b.z, b.w + 1.0, b.d + 1.0, 0.7, 'cornice', { y0: b.h, roof: true });
    if (b.h > 10) {
      B.box(b.x - b.w * 0.22, b.z - b.d * 0.15, 5, 4, 2.2, 'villa', { y0: b.h, collide: false });
      B.box(b.x + b.w * 0.26, b.z + b.d * 0.18, 4, 4, 1.8, 'villa', { y0: b.h, collide: false });
    }
    const doorW = Math.min(9, b.w * 0.3);
    B.box(b.x, b.z + b.d / 2 + 0.25, doorW, 0.5, 3.6, 'shop', { collide: false, roof: false });
    if (b.h > 10) {
      B.box(b.x, b.z + b.d / 2 + 3, doorW + 5, 6, 0.55, 'glass', { y0: 5.0, collide: false });
      for (const sx of [-1, 1]) {
        B.box(b.x + sx * (doorW / 2 + 1.8), b.z + b.d / 2 + 5.4, 0.55, 0.55, 5.0, 'cornice', { collide: false });
      }
    }
    B.tint = [1, 1, 1];
    // name sign over the door
    if (b.name) {
      const sw = Math.min(20, b.w * 0.62);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.22),
        new THREE.MeshBasicMaterial({ map: signTexture([{ text: b.name, y: 0.5 }], { bg: '#123a5e' }), side: THREE.DoubleSide }));
      sign.position.set(b.x, Math.min(b.h - 1.6, 9.2), b.z + b.d / 2 + 0.14);
      scene.add(sign);
    }
  }

  // great hall dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: facadeTexture('hall') }));
  dome.position.set(0, 17, -56); scene.add(dome);
  const domeRing = new THREE.Mesh(new THREE.CylinderGeometry(15.4, 15.4, 1.2, 16), new THREE.MeshLambertMaterial({ color: 0xe8dcc4 }));
  domeRing.position.set(0, 17, -56); scene.add(domeRing);

  // ---------- main gate ----------
  const gateZ = 120;
  B.box(-14, gateZ, 7, 8, 11, 'hall');
  B.box(14, gateZ, 7, 8, 11, 'hall');
  B.box(0, gateZ, 21, 3.2, 2.4, 'hall', { y0: 9.4, collide: false });
  const signMat = new THREE.MeshBasicMaterial({
    map: signTexture([{ text: 'جامعة فاروس', y: 0.36, size: 58 }, { text: 'PHAROS UNIVERSITY', size: 40, y: 0.76, color: '#ffd166' }]),
    side: THREE.DoubleSide,
  });
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.4), signMat);
  gateSign.position.set(0, 12.2, gateZ + 2.3); scene.add(gateSign);
  const gateSign2 = gateSign.clone();
  gateSign2.position.z = gateZ - 2.3; gateSign2.rotation.y = Math.PI; scene.add(gateSign2);
  B.box(21, gateZ - 6, 6, 5, 4, 'villa');   // guard booth
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(9, 0.32, 0.32), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }));
  barrier.position.set(-6, 1.7, gateZ - 2); barrier.rotation.z = 0.09; scene.add(barrier);
  landmarks.gate = { x: 0, z: gateZ - 8 };

  // ---------- perimeter wall ----------
  const seg = (x, z, w, d) => B.box(x, z, w, d, 4.2, 'villa');
  seg(0, -131, 340, 3);
  seg(-171, 0, 3, 262);
  seg(171, 0, 3, 262);
  seg(-88, 131, 164, 3); seg(88, 131, 164, 3);

  // ---------- Green Plaza across the street ----------
  B.box(30, 196, 130, 42, 20, 'glass');
  const mallSign = new THREE.Mesh(new THREE.PlaneGeometry(34, 7),
    new THREE.MeshBasicMaterial({ map: signTexture([{ text: 'Green Plaza', y: 0.55 }], { bg: '#22303d', accent: '#4cc9f0' }) }));
  mallSign.position.set(30, 14, 174.6); mallSign.rotation.y = Math.PI; scene.add(mallSign);

  // city skyline ring
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.3;
    const r = 300 + (i % 5) * 34;
    B.box(Math.cos(a) * r, Math.sin(a) * r, 26 + (i % 4) * 14, 22 + (i % 3) * 16, 14 + ((i * 7) % 5) * 9, 'lab', { collide: false });
  }

  B.build(scene);

  // ---------- plaza fountain ----------
  const fountain = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: 0xdad3c2 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.8, 1.1, 20), stone);
  basin.position.y = 0.55; fountain.add(basin);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.15, 20),
    new THREE.MeshLambertMaterial({ color: 0x3fa9d6, transparent: true, opacity: 0.9 }));
  water.position.y = 1.1; fountain.add(water);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 3.2, 10), stone);
  column.position.y = 2.6; fountain.add(column);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.2, 0.7, 12), stone);
  bowl.position.y = 4.1; fountain.add(bowl);
  scene.add(fountain);
  B.colliders.push({ x: 0, z: 0, w: 15, d: 15, h: 1.4 });
  landmarks.plaza = { x: 0, z: 0 };

  // ---------- palms ----------
  const palms = [];
  const palmSpots = [
    [-150, -120], [-150, -80], [-150, -40], [-150, 0], [-150, 40], [-150, 80],
    [150, -120], [150, -80], [150, -40], [150, 0], [150, 40], [150, 80],
    [-124, 120], [-60, 120], [60, 120], [124, 120],
    [-46, 34], [46, 34], [-46, -18], [46, -18],
    [-70, 50], [-70, 84], [-150, 56], [-150, 84],
    [40, -104], [96, -104], [-40, -104],
    [96, 18], [96, 44], [56, 56], [-56, 56],
    [-130, -100], [130, -100], [-130, -66], [130, -66],
    [-20, -20], [20, -20], [-20, 20], [20, 20],
    [-140, 40], [140, 40], [-140, 8], [140, 8],
  ];
  for (const [x, z] of palmSpots) palms.push({ x, z, rot: Math.random() * 6.28, s: 0.85 + Math.random() * 0.5 });
  const trunkGeo = new THREE.CylinderGeometry(0.34, 0.66, 7.2, 6, 1); trunkGeo.translate(0, 3.6, 0);
  const frondGeo = palmCanopyGeometry();
  const trunks = instanced(scene, trunkGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), palms);
  const fronds = instanced(scene, frondGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), palms);
  const cTrunk = new THREE.Color(), cFrond = new THREE.Color();
  palms.forEach((pl, i) => {
    cTrunk.setHSL(0.09, 0.28 + Math.random() * 0.12, 0.30 + Math.random() * 0.10);
    trunks.setColorAt(i, cTrunk);
    cFrond.setHSL(0.26 + Math.random() * 0.06, 0.38 + Math.random() * 0.16, 0.24 + Math.random() * 0.10);
    fronds.setColorAt(i, cFrond);
  });
  trunks.instanceColor.needsUpdate = true; fronds.instanceColor.needsUpdate = true;
  trunks.castShadow = fronds.castShadow = true;

  const leafy = [];
  for (const [x, z] of [[-118, -100], [-118, -66], [118, -100], [118, -66], [-24, 78], [24, 78], [-64, -30], [64, 40], [-104, 100], [104, 106], [-4, -96], [40, -96]]) {
    leafy.push({ x, z, rot: Math.random() * 6.28, s: 0.9 + Math.random() * 0.4 });
  }
  const bTrunk = new THREE.CylinderGeometry(0.28, 0.42, 3.4, 5); bTrunk.translate(0, 1.7, 0);
  const bCanopy = new THREE.IcosahedronGeometry(2.9, 1); bCanopy.translate(0, 4.6, 0); bCanopy.scale(1, 0.92, 1);
  const bt = instanced(scene, bTrunk, new THREE.MeshLambertMaterial({ color: 0x6f5637 }), leafy);
  const bc = instanced(scene, bCanopy, new THREE.MeshLambertMaterial({ color: 0xffffff }), leafy);
  leafy.forEach((pl, i) => { cFrond.setHSL(0.27 + Math.random() * 0.05, 0.42, 0.26 + Math.random() * 0.08); bc.setColorAt(i, cFrond); });
  bc.instanceColor.needsUpdate = true;
  bt.castShadow = bc.castShadow = true;
  for (const p of leafy) B.colliders.push({ x: p.x, z: p.z, w: 1.2, d: 1.2, h: 5 });
  for (const p of palms) B.colliders.push({ x: p.x, z: p.z, w: 1.4, d: 1.4, h: 7 });

  // ---------- street lamps (kept off the central axis) ----------
  const lamps = [];
  for (let x = -140; x <= 140; x += 35) {
    if (Math.abs(x) > 8) { lamps.push({ x, z: 100 }); lamps.push({ x, z: -12 }); }
  }
  for (let z = -100; z <= 60; z += 40) { lamps.push({ x: -26, z }); lamps.push({ x: 26, z }); }
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) lamps.push({ x: Math.cos(a) * 52, z: Math.sin(a) * 52 });
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 7, 5); poleGeo.translate(0, 3.5, 0);
  instanced(scene, poleGeo, new THREE.MeshLambertMaterial({ color: 0x5b6470 }), lamps);
  const headGeo = new THREE.BoxGeometry(1.5, 0.35, 0.7); headGeo.translate(0, 7, 0);
  instanced(scene, headGeo, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), lamps);

  // ---------- benches ----------
  const benches = [];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) benches.push({ x: Math.cos(a) * 50, z: Math.sin(a) * 50, rot: -a + Math.PI / 2 });
  for (const b of benches) B.colliders.push({ x: b.x, z: b.z, w: 2.4, d: 1.2, h: 1 });
  const benchGeo = new THREE.BoxGeometry(2.6, 0.5, 0.9); benchGeo.translate(0, 0.45, 0);
  instanced(scene, benchGeo, new THREE.MeshLambertMaterial({ color: 0x8c6b4a }), benches);

  // ---------- bollards at the gate ----------
  const bollards = [];
  for (let i = -5; i <= 5; i++) bollards.push({ x: i * 4.5, z: 112 });
  const bolGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.1, 6); bolGeo.translate(0, 0.55, 0);
  instanced(scene, bolGeo, new THREE.MeshLambertMaterial({ color: 0x9aa4ae }), bollards);

  // ---------- hedges ----------
  const hedges = [];
  for (let x = -120; x <= 120; x += 3.2) { if (Math.abs(x) > 8) { hedges.push({ x, z: 17 }); hedges.push({ x, z: -1 }); } }
  const hedgeGeo = new THREE.BoxGeometry(1.6, 1.1, 1.6); hedgeGeo.translate(0, 0.55, 0);
  instanced(scene, hedgeGeo, new THREE.MeshLambertMaterial({ color: 0x4d7a44 }), hedges);

  // ---------- bins around the plaza ----------
  const bins = [];
  for (let a = 0.4; a < Math.PI * 2; a += Math.PI / 4) bins.push({ x: Math.cos(a) * 44, z: Math.sin(a) * 44 });
  const binGeo = new THREE.CylinderGeometry(0.35, 0.3, 0.95, 6); binGeo.translate(0, 0.48, 0);
  instanced(scene, binGeo, new THREE.MeshLambertMaterial({ color: 0x3f4a52 }), bins);

  // ---------- flags ----------
  for (const fx of [-26, -22, 22, 26]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12, 5), new THREE.MeshLambertMaterial({ color: 0xd8dde2 }));
    pole.position.set(fx, 6, 106); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8),
      new THREE.MeshLambertMaterial({ color: fx < 0 ? 0xd42b2b : 0x2b6fd4, side: THREE.DoubleSide }));
    flag.position.set(fx + 1.6, 10.8, 106); scene.add(flag);
  }

  // ---------- campus minibus ----------
  const bus = new THREE.Group();
  const busBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 6.4), new THREE.MeshLambertMaterial({ color: 0xf0f2f4 }));
  busBody.position.y = 1.7; bus.add(busBody);
  const busStripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.5, 6.4), new THREE.MeshLambertMaterial({ color: 0x2b6fd4 }));
  busStripe.position.y = 1.05; bus.add(busStripe);
  const busGlass = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.9, 5.6), new THREE.MeshLambertMaterial({ color: 0x35525f }));
  busGlass.position.y = 2.2; bus.add(busGlass);
  bus.position.set(-40, 0, 106); bus.rotation.y = Math.PI / 2; scene.add(bus);
  B.colliders.push({ x: -40, z: 106, w: 6.4, d: 2.6, h: 3 });

  // ---------- sky & lights ----------
  scene.background = new THREE.Color(0x9dc4e0);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0xcfe0ea, 200, 560);
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x9c8f74, 0.6));
  scene.add(new THREE.AmbientLight(0xffffff, 0.12));
  const sun = new THREE.DirectionalLight(0xfff1d4, 2.05);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  const SH = 55;
  sun.shadow.camera.left = -SH; sun.shadow.camera.right = SH;
  sun.shadow.camera.top = SH; sun.shadow.camera.bottom = -SH;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.35;
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xa8c8e8, 0.5);
  fill.position.set(-70, 55, -80); scene.add(fill);

  // ---------- spawns, collectibles, landmarks ----------
  carSpawns.push(
    { x: -104, z: 56, rot: Math.PI / 2 },
    { x: -104, z: 76, rot: Math.PI / 2 },
    { x: 34, z: 96, rot: 0 },
    { x: -58, z: 50, rot: 0 },
    { x: 62, z: -14, rot: Math.PI },
    { x: 24, z: -34, rot: 0 },
  );
  collectibles.push(
    { x: 0, z: 12, label: 'ميدالية' },
    { x: 70, z: -66, label: 'كتاب' },
    { x: 112, z: 96, label: 'كورة' },
    { x: -80, z: 48, label: 'شنطة' },
    { x: -104, z: 62, label: 'مفتاح' },
  );
  landmarks.library = { x: 72, z: -64 };
  landmarks.engineering = { x: -80, z: 44 };
  landmarks.parking = { x: -104, z: 66 };
  landmarks.pitch = { x: 112, z: 96 };
  landmarks.hall = { x: 0, z: -36 };
  landmarks.mall = { x: 30, z: 170 };
  landmarks.cafe = { x: -38, z: 73 };

  return { colliders: B.colliders, landmarks, carSpawns, collectibles, sun, bounds: { x: 195, z: 158 } };
}
