// Campus geometry laid out from the real Pharos University boundary (Apple Maps):
// an irregular plot, deeper north-south than east-west, main gate on the north side
// facing Green Plaza, a road through the middle with planting, two car parks just
// inside the gate, the academic cluster in the north, big halls in the east and south.
import * as THREE from '../vendor/three.module.min.js';
import { groundTexture, farTexture, pitchTexture, courtTexture, plazaTexture, plazaTileTexture, plazaLatticeTexture, roofTileTexture, latticeTexture, skyCubeTexture, GROUND, facadeTexture, signTexture, skyTexture, curtainTexture, crestTexture } from './textures.js';

const UV_U = 4.0;    // one texture bay every 4 m
const UV_V = 3.5;    // one floor every 3.5 m

// The boundary as traced from the map, in metres. +z is north (Green Plaza side).
export const CAMPUS = {
  outline: [
    [-50, 260], [58, 245], [145, 235], [152, 187], [148, 130], [124, 58], [150, 49],
    [145, -35], [133, -95], [121, -206], [103, -224], [-59, -251], [-152, -248],
    [-150, -35], [-149, 1], [-119, 7], [-116, 58], [-122, 103], [-113, 157], [-89, 175],
  ],
  // the road that enters at the main gate, runs south-west past the teaching blocks,
  // and the branch that comes back up the eastern half to the south gate
  roads: [
    // central spine: gate, past the academic cluster, down to the south gate
    [[0, 250], [-6, 225], [-16, 195], [-34, 168], [-52, 140], [-62, 110], [-66, 80], [-64, 40], [-58, 0],
      [-52, -40], [-60, -90], [-70, -140], [-80, -190], [-88, -232]],
    // eastern branch: behind health sciences and media, round the theatre, to the sports zone
    [[-20, 120], [15, 108], [45, 96], [75, 80], [95, 60], [104, 30], [106, -10], [106, -60], [104, -110],
      [98, -150], [85, -180], [60, -205], [20, -222], [-10, -232]],
    // loop round the east side of the theatre into the sports fields
    [[104, 30], [122, 18], [126, -20], [124, -70], [118, -120], [108, -160], [96, -178]],
    // short spur into the middle of the theatre halls
    [[106, -60], [120, -74], [124, -92]],
  ],
  parking: [
    { x: -68, z: 214, w: 52, d: 44 },
    { x: 72, z: 212, w: 52, d: 44 },
  ],
  yards: [
    { x: 40, z: -120, w: 90, d: 150 },
    { x: -20, z: -205, w: 80, d: 50 },
  ],
};

export const PLAN = {
  buildings: [
    // 1. administration, at the south gate on the canal road
    { x: -10, z: -224, w: 34, d: 20, h: 13, style: 'slab', name: 'مبنى الإدارة' },
    // 2. health sciences and media: the long block east of the central road
    { x: 112, z: 14, w: 56, d: 26, h: 20, style: 'lab', name: 'كلية علوم صحية والإعلام' },
    // 3. student hub: cafes and restaurants round an open courtyard
    { x: 126, z: 92, w: 20, d: 15, h: 8, style: 'villa', name: 'ستيودنت هَب' },
    { x: 130, z: 82, w: 18, d: 13, h: 7, style: 'villa', name: '' },
    { x: 116, z: 64, w: 16, d: 13, h: 7, style: 'villa', name: '' },
    // 4. engineering: big square courtyard building, top right
    { x: 112, z: 148, w: 50, d: 44, h: 24, style: 'brickwin', name: 'كلية الهندسة' },
    // 5. the theoretical colleges: the row with the white domed roofs
    { x: -78, z: 104, w: 30, d: 26, h: 13, style: 'slab', name: 'كلية إدارة الأعمال', dome: true },
    { x: -44, z: 104, w: 30, d: 26, h: 13, style: 'slab', name: 'كلية الحقوق', dome: true },
    { x: -10, z: 104, w: 30, d: 26, h: 13, style: 'slab', name: 'كلية السياحة والفنادق', dome: true },
    { x: 24, z: 104, w: 30, d: 26, h: 13, style: 'slab', name: 'كلية اللغات', dome: true },
    { x: 58, z: 104, w: 30, d: 26, h: 13, style: 'slab', name: 'كلية الترجمة', dome: true },
    // 6. dentistry and pharmacy: the cluster west of the domed row
    { x: -88, z: 84, w: 34, d: 30, h: 18, style: 'lab', name: 'طب أسنان وصيدلة' },
    // 7. computers and AI, near the north entrance
    { x: 46, z: 152, w: 34, d: 30, h: 20, style: 'lab', name: 'كلية حاسبات وذكاء اصطناعي' },
    // 8. physical therapy and arts: long low block running north-south, lower left
    { x: -70, z: -36, w: 26, d: 72, h: 11, style: 'lab', name: 'علاج طبيعي والفنون' },
    // cafeteria, and the big halls filling the east and south-east
    { x: -22, z: 46, w: 22, d: 16, h: 8, style: 'villa', name: 'الكافيتيريا' },
    { x: 52, z: -85, w: 70, d: 96, h: 15, style: 'shop', name: 'المسرح' },
    { x: -106, z: -110, w: 30, d: 40, h: 12, style: 'shop', name: 'صالات الأنشطة' },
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
      // baked ambient occlusion: darker at the base, full tone above about 6 m
      const ao = 0.70 + 0.30 * Math.min(1, Math.max(0, p[1] / 6));
      b.col.push(this.tint[0] * ao, this.tint[1] * ao, this.tint[2] * ao);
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
      const fm = style === 'glass'
        ? new THREE.MeshPhongMaterial({ map: facadeTexture(style), vertexColors: true, shininess: 90,
            specular: 0xcfe6f5, envMap: skyCubeTexture(), reflectivity: 0.4, combine: THREE.MixOperation })
        : new THREE.MeshLambertMaterial({ map: facadeTexture(style), vertexColors: true });
      const m = new THREE.Mesh(this.geometry(b), fm);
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

// A simple gable roof: two slopes meeting at a ridge, ends closed.
function gableRoof(scene, x, z, w, d, yEave, yRidge, color) {
  const hw = w / 2, hd = d / 2;
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  tri([x - hw, yEave, z + hd], [x + hw, yEave, z + hd], [x + hw, yRidge, z]);
  tri([x - hw, yEave, z + hd], [x + hw, yRidge, z], [x - hw, yRidge, z]);
  tri([x + hw, yEave, z - hd], [x - hw, yEave, z - hd], [x - hw, yRidge, z]);
  tri([x + hw, yEave, z - hd], [x - hw, yRidge, z], [x + hw, yRidge, z]);
  tri([x - hw, yEave, z - hd], [x - hw, yEave, z + hd], [x - hw, yRidge, z]);
  tri([x + hw, yEave, z + hd], [x + hw, yEave, z - hd], [x + hw, yRidge, z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  m.castShadow = true; m.receiveShadow = true; scene.add(m);
  return m;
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

const isMobile = (typeof window !== 'undefined') && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);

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

// distance from a point to a polyline, used to keep props off the roads
function distToPath(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + dx * t, pz = a[1] + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

export function buildCampus(scene) {
  const B = new Builder();
  const landmarks = {};
  const carSpawns = [];
  const collectibles = [];
  const signs = [];   // flat boards the chase camera must not end up behind

  // ---------- ground ----------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND.x1 - GROUND.x0, GROUND.z1 - GROUND.z0),
    new THREE.MeshLambertMaterial({ map: groundTexture({ ...CAMPUS, buildings: PLAN.buildings }) })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((GROUND.x0 + GROUND.x1) / 2, 0, (GROUND.z0 + GROUND.z1) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ map: farTexture() }));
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
    if (b.name) {
      const sw = Math.min(20, b.w * 0.62);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.22),
        new THREE.MeshBasicMaterial({ map: signTexture([{ text: b.name, y: 0.5 }], { bg: '#123a5e' }), side: THREE.DoubleSide }));
      sign.position.set(b.x, Math.min(b.h - 1.6, 9.2), b.z + b.d / 2 + 0.14);
      scene.add(sign); signs.push(sign);
    }
  }

  // white domed roofs along the row of theoretical colleges
  const domeMat = new THREE.MeshLambertMaterial({ color: 0xf2efe6 });
  const drumMat = new THREE.MeshLambertMaterial({ color: 0xe4ddcd });
  const domeGeo = new THREE.SphereGeometry(8.2, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const drumGeo = new THREE.CylinderGeometry(8.4, 8.6, 2.6, 14);
  for (const b of PLAN.buildings) {
    if (!b.dome) continue;
    const drum = new THREE.Mesh(drumGeo, drumMat);
    drum.position.set(b.x, b.h + 1.3, b.z); drum.castShadow = true; scene.add(drum);
    const d = new THREE.Mesh(domeGeo, domeMat);
    d.position.set(b.x, b.h + 2.6, b.z); d.castShadow = true; scene.add(d);
  }
  // one bigger dome over the administration block
  const adminDome = new THREE.Mesh(new THREE.SphereGeometry(10, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  adminDome.position.set(-10, 15.5, -224); adminDome.castShadow = true; scene.add(adminDome);

  // ---------- main academic building: beige stone + blue glass curtain wall ----------
  {
    const mx = 118, mz = 196, mw = 54, md = 28, mh = 22;
    B.tint = [1.0, 1.0, 0.99];
    B.box(mx, mz, mw, md, mh, 'slab');
    B.tint = [1, 1, 1];
    B.box(mx, mz, mw + 2.6, md + 2.6, 1.7, 'plinth');
    B.box(mx, mz, mw + 2.4, md + 2.4, 1.2, 'cornice', { y0: mh });
    // full-height blue glass curtain wall facing the plaza
    const curtainMat = new THREE.MeshPhongMaterial({ map: curtainTexture(), shininess: 95, specular: 0xcfe6f5,
      envMap: skyCubeTexture(), reflectivity: 0.42, combine: THREE.MixOperation });
    const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(md * 0.50, mh - 5.6), curtainMat);
    cw1.position.set(mx - mw / 2 - 0.12, 2.6 + (mh - 5.6) / 2, mz);
    cw1.rotation.y = -Math.PI / 2; scene.add(cw1);
    const cw2 = new THREE.Mesh(new THREE.PlaneGeometry(mw * 0.52, mh - 5.6), curtainMat);
    cw2.position.set(mx, 2.6 + (mh - 5.6) / 2, mz + md / 2 + 0.12); scene.add(cw2);
    // entrance: steps, canopy on four piers
    B.box(mx - mw / 2 - 3.2, mz, 6.6, 14, 0.55, 'plinth', { collide: false });
    B.box(mx - mw / 2 - 4.4, mz, 8.8, 15, 0.75, 'cornice', { y0: 6.6, collide: false });
    for (const sz of [-6.4, -2.2, 2.2, 6.4]) {
      B.box(mx - mw / 2 - 7.4, mz + sz, 0.8, 0.8, 6.6, 'cornice', { collide: false });
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24),
      new THREE.MeshLambertMaterial({ color: 0xece6d8 }));
    disc.position.set(mx - mw / 2 - 0.08, 11.2, mz + 12.4); disc.rotation.y = -Math.PI / 2; scene.add(disc);
    const crest = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24),
      new THREE.MeshLambertMaterial({ map: crestTexture() }));
    crest.position.set(mx - mw / 2 - 0.16, 11.2, mz + 12.4); crest.rotation.y = -Math.PI / 2; scene.add(crest);
    const nameplate = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.1),
      new THREE.MeshBasicMaterial({ map: signTexture([{ text: 'جامعة فاروس', y: 0.5, size: 58, color: '#ffd166' }], { bg: '#0d2740' }), side: THREE.DoubleSide }));
    nameplate.position.set(mx - mw / 2 - 0.14, 8.2, mz + 12.4); nameplate.rotation.y = -Math.PI / 2; scene.add(nameplate); signs.push(nameplate);
    // roof antennas and dishes
    const mastMat = new THREE.MeshLambertMaterial({ color: 0xb6c0c8 });
    const dishMat = new THREE.MeshLambertMaterial({ color: 0xeef1f3, side: THREE.DoubleSide });
    for (const [ax, az, ah] of [[-15, -8, 13], [12, 6, 11]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, ah, 5), mastMat);
      mast.position.set(mx + ax, mh + 1.2 + ah / 2, mz + az); mast.castShadow = true; scene.add(mast);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.2), dishMat);
      dish.position.set(mx + ax, mh + 1.2 + ah, mz + az); dish.rotation.x = Math.PI; scene.add(dish);
    }
    landmarks.main = { x: mx - 30, z: mz };
  }

  // ---------- student hub: two storeys, brick lettering band, glazed shopfronts ----------
  {
    const cx = 94, cz = 58, cw = 26, cd = 16;
    // ground floor: glazed shopfronts behind a slim frame
    B.tint = [1, 0.97, 0.92];
    B.box(cx, cz, cw, cd, 4.0, 'shop');
    B.tint = [1, 1, 1];
    B.box(cx, cz, cw + 1.6, cd + 1.6, 0.5, 'plinth', { y0: 3.9 });
    // brick-red band carrying the lettering
    B.tint = [1.0, 0.93, 0.9];
    B.box(cx, cz, cw + 0.4, cd + 0.4, 1.7, 'brickwin', { y0: 4.0 });
    B.tint = [1, 1, 1];
    // cream stucco upper floor, set back a little behind the band
    B.tint = [1.0, 0.98, 0.93];
    B.box(cx, cz - 0.7, cw - 1.8, cd - 1.4, 3.5, 'hall', { y0: 5.7 });
    B.tint = [1, 1, 1];
    // wide flat cantilevered canopy over the upper floor
    B.box(cx, cz + 1.4, cw + 5.4, cd + 4.6, 0.55, 'cornice', { y0: 9.2, collide: false });
    B.box(cx, cz + 1.4, cw + 5.6, cd + 4.8, 0.22, 'plinth', { y0: 8.98, collide: false });
    // dark metal lettering on the brick band
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 1.5),
      new THREE.MeshBasicMaterial({ map: signTexture([{ text: 'Student Hub', y: 0.5, size: 64, color: '#2a1c14' }], { bg: '#a2503f', fg: '#2a1c14' }), side: THREE.DoubleSide }));
    fascia.position.set(cx, 4.9, cz + cd / 2 + 0.24); scene.add(fascia); signs.push(fascia);
    // ground-floor glass and door frames
    const hglass = new THREE.Mesh(new THREE.PlaneGeometry(cw - 3.0, 3.1),
      new THREE.MeshPhongMaterial({ color: 0x9fc2cd, shininess: 110, specular: 0xe8f4ff,
        envMap: skyCubeTexture(), reflectivity: 0.6, combine: THREE.MixOperation }));
    hglass.position.set(cx, 1.85, cz + cd / 2 + 0.06); scene.add(hglass);
    for (let i = -2; i <= 2; i++) {
      B.box(cx + i * 4.6, cz + cd / 2 + 0.2, 0.28, 0.28, 3.5, 'cornice', { collide: false });
    }
    // side wing: sloped glazing over a diagonal frame
    B.box(cx - cw / 2 - 5.4, cz + 1, 9, 11, 5.4, 'hall', { y0: 0 });
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 7.6),
      new THREE.MeshPhongMaterial({ color: 0x8fb6c6, transparent: true, opacity: 0.78, side: THREE.DoubleSide,
        shininess: 100, specular: 0xdff0fa, envMap: skyCubeTexture(), reflectivity: 0.55, combine: THREE.MixOperation }));
    slope.position.set(cx - cw / 2 - 6.6, 6.3, cz + 1);
    slope.rotation.set(0, -Math.PI / 2, -0.62); scene.add(slope);
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x6f7780 });
    for (const dz of [-4, 0, 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 9.2, 0.16), frameMat);
      bar.position.set(cx - cw / 2 - 4.4, 4.6, cz + 1 + dz);
      bar.rotation.z = 0.62; scene.add(bar);
    }
    // terrace under the slat cylinder
    B.box(cx + 4, cz + 11, 22, 14, 0.35, 'plinth', { collide: false });
    landmarks.club = { x: cx, z: cz + 12 };
    // scalloped cream-and-maroon paving: this forecourt only
    const fore = new THREE.Mesh(new THREE.PlaneGeometry(34, 24),
      new THREE.MeshLambertMaterial({ map: plazaTexture() }));
    fore.rotation.x = -Math.PI / 2;
    fore.position.set(cx, 0.03, cz + 27);
    fore.receiveShadow = true;
    scene.add(fore);
  }

  // ---------- shop row along the south side of the plaza ----------
  // Single-storey open colonnade, recessed dark-glass shopfronts, blue signage band,
  // cream stucco, and a row of separate pyramid-hip terracotta roofs with cream caps.
  {
    const zShop = 143.5, bay = 12, halfD = 4.5, hWall = 4.3;
    const tileMat = new THREE.MeshLambertMaterial({ map: roofTileTexture(), side: THREE.DoubleSide });
    const creamMat = new THREE.MeshLambertMaterial({ color: 0xefe6d2 });
    const glassDark = new THREE.MeshPhongMaterial({ color: 0x1d2c33, shininess: 120, specular: 0xcfe4f2,
      envMap: skyCubeTexture(), reflectivity: 0.72, combine: THREE.MixOperation });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x1c4f80 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xf2ead8 });

    for (let x = -54; x <= 54; x += bay) {
      // cream stucco shop box, recessed behind the colonnade line
      B.tint = [1.0, 0.97, 0.9];
      B.box(x, zShop, bay - 1.6, 9, hWall, 'cornice');
      B.tint = [1, 1, 1];
      // dark glazed shopfront with a faint warm interior strip
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(bay - 4.4, 2.5), glassDark);
      glass.position.set(x, 1.95, zShop + 4.56); scene.add(glass);
      const warm = new THREE.Mesh(new THREE.PlaneGeometry(bay - 5.6, 0.42),
        new THREE.MeshBasicMaterial({ color: 0xffc98a }));
      warm.position.set(x, 1.35, zShop + 4.57); scene.add(warm);
      // blue signage band running above the shopfronts
      const band = new THREE.Mesh(new THREE.PlaneGeometry(bay - 0.6, 0.85), blueMat);
      band.position.set(x, 3.55, zShop + 4.58); scene.add(band);
      // hip roof over this bay: a four-sided pyramid with a cream cap at the peak
      const hip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4, 1), tileMat);
      hip.rotation.y = Math.PI / 4;
      hip.scale.set((bay + 0.6) / 0.707, 3.1, (halfD * 2 + 1.6) / 0.707);
      hip.position.set(x, hWall + 1.55, zShop);
      hip.castShadow = true; hip.receiveShadow = true; scene.add(hip);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.5), capMat);
      cap.position.set(x, hWall + 3.1, zShop); cap.castShadow = true; scene.add(cap);
      // white fascia line under the eaves
      B.box(x, zShop + 4.7, bay - 0.4, 0.35, 0.3, 'cornice', { y0: hWall - 0.3, collide: false });
    }
    // square columns along the colonnade
    const cols = [];
    for (let x = -60; x <= 60; x += 6) cols.push({ x, z: 150.6 });
    const colGeo = new THREE.BoxGeometry(0.85, 4.3, 0.85); colGeo.translate(0, 2.15, 0);
    instanced(scene, colGeo, creamMat, cols);
    for (const c of cols) B.colliders.push({ x: c.x, z: c.z, w: 1.0, d: 1.0, h: 4.3 });
    // flat soffit over the colonnade
    B.box(0, 150.6, 124, 6.2, 0.3, 'cornice', { y0: 4.2, collide: false });
  }

  // ---------- ornate multi-globe lamps and stone planters round the plaza ----------
  {
    const spots = [];
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) spots.push({ x: Math.cos(a) * 22, z: 196 + Math.sin(a) * 22 });
    for (let x = -56; x <= 56; x += 16) spots.push({ x, z: 158 });
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.17, 5.6, 6); poleGeo.translate(0, 2.8, 0);
    instanced(scene, poleGeo, new THREE.MeshLambertMaterial({ color: 0x3b3f46 }), spots);
    const armGeo = new THREE.BoxGeometry(1.7, 0.1, 0.1); armGeo.translate(0, 5.25, 0);
    instanced(scene, armGeo, new THREE.MeshLambertMaterial({ color: 0x3b3f46 }), spots);
    const globeGeo = new THREE.SphereGeometry(0.2, 8, 6);
    const globes = [];
    for (const s of spots) {
      globes.push({ x: s.x, y: 5.72, z: s.z });
      globes.push({ x: s.x - 0.85, y: 5.25, z: s.z });
      globes.push({ x: s.x + 0.85, y: 5.25, z: s.z });
      B.colliders.push({ x: s.x, z: s.z, w: 0.5, d: 0.5, h: 5.6 });
    }
    instanced(scene, globeGeo, new THREE.MeshBasicMaterial({ color: 0xffeec2 }), globes);

    const planters = [];
    for (let x = -60; x <= 60; x += 15) { planters.push({ x, z: 236 }); planters.push({ x, z: 176 }); }
    planters.push({ x: 90, z: 186 }, { x: 90, z: 206 }, { x: 78, z: 196 });
    for (let z = 168; z <= 226; z += 14) planters.push({ x: -14, z });
    const planterGeo = new THREE.BoxGeometry(2.6, 0.95, 2.6); planterGeo.translate(0, 0.48, 0);
    instanced(scene, planterGeo, new THREE.MeshLambertMaterial({ color: 0xc9c0ad }), planters);
    const shrubGeo = new THREE.SphereGeometry(1.15, 7, 5);
    const shrubs = planters.map((p) => ({ x: p.x, y: 1.35, z: p.z, sy: 0.8 }));
    instanced(scene, shrubGeo, new THREE.MeshLambertMaterial({ color: 0x4f7f45 }), shrubs);
    for (const p of planters) B.colliders.push({ x: p.x, z: p.z, w: 2.7, d: 2.7, h: 1 });

    // stone benches in rows across the plaza
    const stoneBenches = [];
    for (let x = -40; x <= 40; x += 16) { stoneBenches.push({ x, z: 186 }); stoneBenches.push({ x, z: 202 }); }
    const sbGeo = new THREE.BoxGeometry(3.0, 0.5, 0.85); sbGeo.translate(0, 0.42, 0);
    instanced(scene, sbGeo, new THREE.MeshLambertMaterial({ color: 0xd6cdba }), stoneBenches);
    for (const b of stoneBenches) B.colliders.push({ x: b.x, z: b.z, w: 3.0, d: 0.9, h: 0.9 });

    // cafe tables with chairs and seated students in front of the arcade
    const tables = [];
    for (let x = -50; x <= 50; x += 10.4) tables.push({ x, z: 163 });
    const topGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.09, 10); topGeo.translate(0, 0.74, 0);
    instanced(scene, topGeo, new THREE.MeshLambertMaterial({ color: 0xe8e2d4 }), tables);
    const legGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.72, 6); legGeo.translate(0, 0.36, 0);
    instanced(scene, legGeo, new THREE.MeshLambertMaterial({ color: 0x4a4f55 }), tables);
    const chairs = [], sitters = [], heads = [];
    const shirt = [0x3f6f9e, 0xa8503f, 0x4f7f45, 0x8a6fa8, 0xc2a03f];
    let si = 0;
    for (const t of tables) {
      for (const a of [0.5, 2.6, 4.6]) {
        const cx2 = t.x + Math.cos(a) * 1.25, cz2 = t.z + Math.sin(a) * 1.25;
        chairs.push({ x: cx2, z: cz2, rot: -a });
        if (si % 3 !== 2) {
          sitters.push({ x: cx2, y: 0, z: cz2, rot: -a, sy: 1 });
          heads.push({ x: cx2, y: 1.28, z: cz2 });
        }
        si++;
      }
    }
    const chairGeo = new THREE.BoxGeometry(0.52, 0.55, 0.52); chairGeo.translate(0, 0.27, 0);
    instanced(scene, chairGeo, new THREE.MeshLambertMaterial({ color: 0x6b4a35 }), chairs);
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.66, 0.32); torsoGeo.translate(0, 0.92, 0);
    const bodyMesh = new THREE.InstancedMesh(torsoGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), sitters.length);
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
    sitters.forEach((sp, k) => {
      e4.set(0, sp.rot || 0, 0); q4.setFromEuler(e4);
      m4.compose(new THREE.Vector3(sp.x, 0, sp.z), q4, new THREE.Vector3(1, 1, 1));
      bodyMesh.setMatrixAt(k, m4);
      bodyMesh.setColorAt(k, new THREE.Color(shirt[k % shirt.length]));
    });
    bodyMesh.instanceMatrix.needsUpdate = true;
    if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    scene.add(bodyMesh);
    const headGeo = new THREE.SphereGeometry(0.16, 7, 5);
    instanced(scene, headGeo, new THREE.MeshLambertMaterial({ color: 0x8a5f3f }), heads);
    for (const t of tables) B.colliders.push({ x: t.x, z: t.z, w: 1.3, d: 1.3, h: 0.8 });
  }

  // ---------- main gate (north, facing Green Plaza) ----------
  const gateZ = 250;
  B.box(-14, gateZ, 7, 8, 11, 'hall');
  B.box(14, gateZ, 7, 8, 11, 'hall');
  B.box(0, gateZ, 21, 3.2, 2.4, 'hall', { y0: 9.4, collide: false });
  const signMat = new THREE.MeshBasicMaterial({
    map: signTexture([{ text: 'جامعة فاروس', y: 0.36, size: 58 }, { text: 'PHAROS UNIVERSITY', size: 40, y: 0.76, color: '#ffd166' }]),
    side: THREE.DoubleSide,
  });
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.4), signMat);
  gateSign.position.set(0, 12.2, gateZ + 2.3); scene.add(gateSign); signs.push(gateSign);
  const gateSign2 = gateSign.clone();
  gateSign2.position.z = gateZ - 2.3; gateSign2.rotation.y = Math.PI; scene.add(gateSign2); signs.push(gateSign2);
  B.box(21, gateZ - 6, 6, 5, 4, 'villa');   // guard booth
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(9, 0.32, 0.32), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }));
  barrier.position.set(-6, 1.7, gateZ - 2); barrier.rotation.z = 0.09; scene.add(barrier);
  landmarks.gate = { x: 0, z: gateZ - 10 };

  // ---------- perimeter wall along the real boundary ----------
  const gaps = [[0, 250, 16], [-96, -248, 14]];
  const wallSegs = [];
  const outline = CAMPUS.outline;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(len / 6));
    const yaw = Math.atan2(-dz, dx);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const mx = a[0] + dx * t, mz = a[1] + dz * t;
      if (gaps.some((g) => Math.hypot(mx - g[0], mz - g[1]) < g[2])) continue;
      wallSegs.push({ x: mx, z: mz, rot: yaw });
      const hx = Math.abs(Math.cos(yaw)) * 3 + Math.abs(Math.sin(yaw)) * 0.35;
      const hz = Math.abs(Math.sin(yaw)) * 3 + Math.abs(Math.cos(yaw)) * 0.35;
      B.colliders.push({ x: mx, z: mz, w: hx * 2, d: hz * 2, h: 4.2 });
    }
  }
  const wallGeo = new THREE.BoxGeometry(6.4, 3.4, 0.7); wallGeo.translate(0, 1.7, 0);
  const wallMesh = instanced(scene, wallGeo, new THREE.MeshLambertMaterial({ color: 0xcfc6b4 }), wallSegs);
  wallMesh.castShadow = true;
  const capGeo = new THREE.BoxGeometry(6.4, 0.22, 0.9); capGeo.translate(0, 3.5, 0);
  instanced(scene, capGeo, new THREE.MeshLambertMaterial({ color: 0xded6c4 }), wallSegs);

  // ---------- Green Plaza across the street ----------
  B.box(30, 322, 130, 42, 20, 'glass');
  const mallSign = new THREE.Mesh(new THREE.PlaneGeometry(34, 7),
    new THREE.MeshBasicMaterial({ map: signTexture([{ text: 'Green Plaza', y: 0.55 }], { bg: '#22303d', accent: '#4cc9f0' }) }));
  mallSign.position.set(30, 14, 300.6); mallSign.rotation.y = Math.PI; scene.add(mallSign); signs.push(mallSign);

  // city skyline ring
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.3;
    const r = 400 + (i % 5) * 40;
    B.box(Math.cos(a) * r, Math.sin(a) * r, 26 + (i % 4) * 14, 22 + (i % 3) * 16, 14 + ((i * 7) % 5) * 9, 'lab', { collide: false });
  }

  // ---------- shops along the streets ----------
  const SHOP_NAMES = ['كافيه النيل', 'سوبر ماركت', 'مكتبة الطلبة', 'بيتزا', 'موبايلات', 'صيدلية', 'كشري'];
  let shopIdx = 0;
  const shopSpots = [];
  for (let x = -150; x <= 150; x += 32) { if (Math.abs(x - 30) > 70) shopSpots.push({ x, z: 300, w: 26, d: 16, rot: 0 }); }
  for (let z = -220; z <= 200; z += 40) { shopSpots.push({ x: 206, z, w: 16, d: 28, rot: Math.PI / 2 }); shopSpots.push({ x: -206, z, w: 16, d: 28, rot: Math.PI / 2 }); }
  for (const sp of shopSpots) {
    B.tint = [1, 0.97, 0.92];
    B.box(sp.x, sp.z, sp.w, sp.d, 8.5, 'shop');
    B.tint = [1, 1, 1];
    const gw = sp.rot ? sp.d : sp.w, gd = sp.rot ? sp.w : sp.d;
    B.box(sp.x, sp.z, gw + 0.6, gd + 0.6, 3.4, 'glass', { y0: 0.6, collide: false, roof: false });
    B.box(sp.x, sp.z, gw + 1.2, gd + 1.2, 0.9, 'cornice', { y0: 8.5, collide: false });
    if (shopIdx % 2 === 0) {
      const name = SHOP_NAMES[(shopIdx / 2 | 0) % SHOP_NAMES.length];
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sp.rot ? sp.d * 0.8 : sp.w * 0.8, 2.2),
        new THREE.MeshBasicMaterial({ map: signTexture([{ text: name, y: 0.55 }], { bg: '#1d3b52', accent: '#ffd166' }), side: THREE.DoubleSide }));
      if (sp.rot) { sign.position.set(sp.x + (sp.x > 0 ? -8.3 : 8.3), 6.4, sp.z); sign.rotation.y = sp.x > 0 ? -Math.PI / 2 : Math.PI / 2; }
      else { sign.position.set(sp.x, 6.4, sp.z - 8.3); sign.rotation.y = Math.PI; }
      scene.add(sign); signs.push(sign);
    }
    shopIdx++;
  }

  B.build(scene);


  // ---------- theatre: stage house, fly tower and entrance frontage ----------
  const thBody = new THREE.MeshLambertMaterial({ color: 0xe9e5da });
  const thDark = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
  const stageHouse = new THREE.Mesh(new THREE.BoxGeometry(44, 24, 34), thBody);
  stageHouse.position.set(52, 12, -118); stageHouse.castShadow = true; scene.add(stageHouse);
  const flyTower = new THREE.Mesh(new THREE.BoxGeometry(18, 30, 16), thDark);
  flyTower.position.set(52, 15, -136); flyTower.castShadow = true; scene.add(flyTower);
  const thRoof = new THREE.Mesh(new THREE.BoxGeometry(74, 1.2, 100), thDark);
  thRoof.position.set(52, 15.6, -85); scene.add(thRoof);
  const front = new THREE.Mesh(new THREE.BoxGeometry(40, 11, 7), new THREE.MeshLambertMaterial({ color: 0x7fb0cc, transparent: true, opacity: 0.7 }));
  front.position.set(52, 5.5, -35); scene.add(front);
  const frontCanopy = new THREE.Mesh(new THREE.BoxGeometry(44, 0.9, 12), thBody);
  frontCanopy.position.set(52, 11.4, -32); frontCanopy.castShadow = true; scene.add(frontCanopy);
  for (const sx of [-16, 16]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11, 1.2), thBody);
    col.position.set(52 + sx, 5.5, -28); scene.add(col);
  }
  B.colliders.push({ x: 52, z: -35, w: 44, d: 8, h: 12 });

  // ---------- sports zone: pitch, red-roofed halls, courts ----------
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(36, 70),
    new THREE.MeshLambertMaterial({ map: pitchTexture() }));
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(92, 0.04, -186);
  pitch.receiveShadow = true;
  scene.add(pitch);
  // training turf strip east of the courts
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(26, 40),
    new THREE.MeshLambertMaterial({ color: 0x3f7a3c }));
  turf.rotation.x = -Math.PI / 2; turf.position.set(66, 0.03, -186); turf.receiveShadow = true; scene.add(turf);
  // multi-purpose courts west of the pitch
  const courts = new THREE.Mesh(new THREE.PlaneGeometry(30, 34),
    new THREE.MeshLambertMaterial({ map: courtTexture() }));
  courts.rotation.x = -Math.PI / 2;
  courts.position.set(60, 0.04, -186);
  courts.receiveShadow = true;
  scene.add(courts);

  // the red flat-roofed halls along the east edge of the pitch
  const hallBodyMat = new THREE.MeshLambertMaterial({ color: 0xe6e1d4 });
  const hallRoofMat = new THREE.MeshLambertMaterial({ color: 0xb8452f });
  const redRoof = (x, z, w, d, h) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hallBodyMat);
    body.position.set(x, h / 2, z); body.castShadow = true; body.receiveShadow = true; scene.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.9, d + 1.4), hallRoofMat);
    roof.position.set(x, h + 0.45, z); roof.castShadow = true; scene.add(roof);
    B.colliders.push({ x, z, w, d, h });
  };
  redRoof(116, -160, 14, 18, 9);
  redRoof(115, -182, 14, 18, 9);
  redRoof(114, -204, 14, 18, 9);
  redRoof(92, -228, 60, 14, 8);          // long low building at the south end
  // white structures on its roof, as on the map
  for (const x of [72, 92, 112]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0xf0eee8 }));
    box.position.set(x, 9.1, -228); scene.add(box);
  }

  // ---------- plaza fountain (between the gate and the hall) ----------
  const fountain = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: 0xdad3c2 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.8, 1.1, 20), stone);
  basin.position.y = 0.55; fountain.add(basin);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.15, 20),
    new THREE.MeshLambertMaterial({ color: 0x3fa9d6, transparent: true, opacity: 0.9 }));
  water.position.y = 1.1; fountain.add(water);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 4.4, 10), stone);
  column.position.y = 2.6; fountain.add(column);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 1.4, 0.9, 14), stone);
  bowl.position.y = 4.9; fountain.add(bowl);
  fountain.position.set(0, 0, 196);
  scene.add(fountain);
  B.colliders.push({ x: 0, z: 196, w: 16, d: 16, h: 5 });
  landmarks.plaza = { x: 0, z: 196 };

  // ---------- cream-and-tan lattice paving across the central plaza ----------
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(92, 96),
    new THREE.MeshLambertMaterial({ map: plazaLatticeTexture() }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.02, 196);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // ---------- stepped terrace court cut into the plaza ----------
  {
    const tx = 22, tz = 226, tw = 26, td = 18, rim = 1.05;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(tw, td),
      new THREE.MeshLambertMaterial({ color: 0xcbc4b4 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(tx, 0.05, tz);
    floor.receiveShadow = true; scene.add(floor);
    // shadow band inside the rim, the way a sunken floor reads from above
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(tw - 1.6, td - 1.6),
      new THREE.MeshBasicMaterial({ color: 0x3b3630, transparent: true, opacity: 0.16 }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(tx, 0.062, tz); scene.add(sh);
    // parapet on three sides, open to the plaza on the fourth
    const parMat = new THREE.MeshLambertMaterial({ color: 0xd9d2c0 });
    const seg = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, rim, d), parMat);
      m.position.set(x, rim / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
      B.colliders.push({ x, z, w, d, h: rim });
    };
    seg(tx, tz + td / 2 - 0.25, tw, 0.5);
    seg(tx - tw / 2 + 0.25, tz, 0.5, td);
    seg(tx + tw / 2 - 0.25, tz, 0.5, td);
    // glass balustrade with a metal handrail on top of the parapet
    const glassMat = new THREE.MeshLambertMaterial({ color: 0xa9cbd6, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x8b939a });
    const panel = (x, z, len, rot) => {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(len, 0.85, 0.05), glassMat);
      gl.position.set(x, rim + 0.46, z); gl.rotation.y = rot; scene.add(gl);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.1), railMat);
      rail.position.set(x, rim + 0.9, z); rail.rotation.y = rot; scene.add(rail);
    };
    for (let i = 0; i < 7; i++) panel(tx - tw / 2 + 2.2 + i * 3.9, tz + td / 2 - 0.25, 3.4, 0);
    for (let i = 0; i < 4; i++) {
      panel(tx - tw / 2 + 0.25, tz - td / 2 + 2.6 + i * 4.2, 3.4, Math.PI / 2);
      panel(tx + tw / 2 - 0.25, tz - td / 2 + 2.6 + i * 4.2, 3.4, Math.PI / 2);
    }
    // wide steps rising from the open side
    const stepMat = new THREE.MeshLambertMaterial({ color: 0xd2cbb9 });
    for (let i = 0; i < 3; i++) {
      const sw = tw - 10 - i * 2.6, sh2 = 0.3 + i * 0.3;
      const st = new THREE.Mesh(new THREE.BoxGeometry(sw, sh2, 1.15), stepMat);
      st.position.set(tx, sh2 / 2, tz - td / 2 + 1.3 + i * 1.15);
      st.castShadow = true; st.receiveShadow = true; scene.add(st);
      B.colliders.push({ x: tx, z: tz - td / 2 + 1.3 + i * 1.15, w: sw, d: 1.15, h: sh2 });
    }
    // concrete benches on metal frames
    const benchMat = new THREE.MeshLambertMaterial({ color: 0xded7c6 });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x53585e });
    for (const [bx, bz] of [[tx - 8, tz + 3], [tx - 2, tz + 3], [tx + 4, tz + 3], [tx - 8, tz - 1.4], [tx - 2, tz - 1.4]]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 0.75), benchMat);
      top.position.set(bx, 0.62, bz); top.castShadow = true; scene.add(top);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.6), frameMat);
        leg.position.set(bx + sx * 1.6, 0.24, bz); scene.add(leg);
      }
    }
  }

  // ---------- coloured slat cylinder outside the student club ----------
  const slatCols = [0xe8607a, 0x3f8fd0, 0xf0c33c, 0x2fb3a8, 0xe88a3c];
  const slatGeo = new THREE.BoxGeometry(0.55, 7.2, 0.16);
  const slatGroup = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const m = new THREE.Mesh(slatGeo, new THREE.MeshLambertMaterial({ color: slatCols[i % slatCols.length] }));
    m.position.set(Math.cos(a) * 2.3, 3.6, Math.sin(a) * 2.3);
    m.rotation.y = -a;
    m.castShadow = true;
    slatGroup.add(m);
  }
  slatGroup.position.set(98, 0, 76);
  scene.add(slatGroup);
  B.colliders.push({ x: 98, z: 76, w: 5, d: 5, h: 7 });

  // ---------- english signage on the engineering block ----------
  const engSign = new THREE.Mesh(new THREE.PlaneGeometry(30, 3.4),
    new THREE.MeshBasicMaterial({
      map: signTexture([
        { text: 'FACULTY OF ENGINEERING', y: 0.28, size: 46, color: '#ffffff' },
        { text: 'ARCHITECTURE - COMPUTER - ELECTRICAL - MECHANICAL', y: 0.62, size: 26, color: '#f2e9d8' },
        { text: 'PETROCHEMICALS - CONSTRUCTION MANAGEMENT', y: 0.84, size: 26, color: '#f2e9d8' },
      ], { bg: '#8d3a2c', accent: '#ffffff' }),
      side: THREE.DoubleSide,
    }));
  engSign.position.set(112, 8.5, 126.5);
  scene.add(engSign); signs.push(engSign);

  // ---------- palms and trees along the road and the plots ----------
  const palms = [];
  const palmSpots = [];
  for (const road of CAMPUS.roads) {
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.round(len / 26));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t;
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
        palmSpots.push([mx + nx * 13.5, mz + nz * 13.5]);
        palmSpots.push([mx - nx * 13.5, mz - nz * 13.5]);
      }
    }
  }
  for (const p of CAMPUS.parking) {
    palmSpots.push([p.x - p.w / 2 - 6, p.z + p.d / 2]);
    palmSpots.push([p.x + p.w / 2 + 6, p.z + p.d / 2]);
    palmSpots.push([p.x - p.w / 2 - 6, p.z - p.d / 2]);
    palmSpots.push([p.x + p.w / 2 + 6, p.z - p.d / 2]);
  }
  for (let z = 162; z <= 238; z += 19) { palmSpots.push([-44, z]); palmSpots.push([44, z]); }
  for (const px of [-22, 22]) palmSpots.push([px, 242]);

  const onRoad = (x, z) => CAMPUS.roads.some((r) => distToPath(x, z, r) < 11);
  const inSports = (x, z) => x > 40 && x < 140 && z < -145 && z > -240;
  const inBuilding = (x, z) => PLAN.buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(z - b.z) < b.d / 2 + 3);
  for (const [x, z] of palmSpots) {
    if (onRoad(x, z) || inBuilding(x, z) || inSports(x, z)) continue;
    if (z > 260 || z < -255 || Math.abs(x) > 160) continue;
    palms.push({ x, z, rot: Math.random() * 6.28, s: 0.85 + Math.random() * 0.5 });
  }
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
  const leafySpots = [
    [-100, 210], [60, 240], [-30, 160], [30, 60], [-90, 20], [70, 0], [-20, -30], [40, -20],
    [-60, -110], [10, -100], [-120, 150], [120, 150], [110, 10], [-130, 90], [-130, -120], [90, -190],
    [-90, 200], [20, 220], [-10, 120], [80, 130],
  ];
  for (const [x, z] of leafySpots) {
    if (onRoad(x, z) || inBuilding(x, z) || inSports(x, z)) continue;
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

  // ---------- street lamps ----------
  const lamps = [];
  for (const road of CAMPUS.roads) {
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.round(len / 34));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        const mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t;
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
        lamps.push({ x: mx + nx * 12, z: mz + nz * 12 });
      }
    }
  }
  for (let x = -170; x <= 170; x += 34) { lamps.push({ x, z: 266 }); lamps.push({ x, z: -266 }); }
  for (let z = -240; z <= 240; z += 34) { lamps.push({ x: -192, z }); lamps.push({ x: 192, z }); }
  for (const p of CAMPUS.parking) {
    lamps.push({ x: p.x - p.w / 2 + 4, z: p.z - p.d / 2 + 4 });
    lamps.push({ x: p.x + p.w / 2 - 4, z: p.z - p.d / 2 + 4 });
  }
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 7, 5); poleGeo.translate(0, 3.5, 0);
  instanced(scene, poleGeo, new THREE.MeshLambertMaterial({ color: 0x5b6470 }), lamps);
  const headGeo = new THREE.BoxGeometry(1.5, 0.35, 0.7); headGeo.translate(0, 7, 0);
  instanced(scene, headGeo, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), lamps);

  // ---------- benches, bollards, hedges, bins ----------
  const benches = [];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) benches.push({ x: Math.cos(a) * 24, z: 196 + Math.sin(a) * 24, rot: -a + Math.PI / 2 });
  for (let x = -120; x <= 120; x += 40) { if (Math.abs(x) > 10) benches.push({ x, z: 168, rot: Math.PI }); }
  for (const b of benches) B.colliders.push({ x: b.x, z: b.z, w: 2.4, d: 1.2, h: 1 });
  const benchGeo = new THREE.BoxGeometry(2.6, 0.5, 0.9); benchGeo.translate(0, 0.45, 0);
  instanced(scene, benchGeo, new THREE.MeshLambertMaterial({ color: 0x8c6b4a }), benches);

  const bollards = [];
  for (let i = -5; i <= 5; i++) bollards.push({ x: i * 4.5, z: 242 });
  const bolGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.1, 6); bolGeo.translate(0, 0.55, 0);
  instanced(scene, bolGeo, new THREE.MeshLambertMaterial({ color: 0x9aa4ae }), bollards);

  const hedges = [];
  for (let x = -140; x <= 140; x += 3.2) { if (Math.abs(x) > 12) { hedges.push({ x, z: 230 }); hedges.push({ x, z: 162 }); } }
  for (let z = 160; z <= 235; z += 3.2) { hedges.push({ x: -100, z }); if (z < 176 || z > 216) hedges.push({ x: 100, z }); }
  const hedgeGeo = new THREE.BoxGeometry(1.6, 1.1, 1.6); hedgeGeo.translate(0, 0.55, 0);
  instanced(scene, hedgeGeo, new THREE.MeshLambertMaterial({ color: 0x4d7a44 }), hedges);

  const bins = [];
  for (let a = 0.4; a < Math.PI * 2; a += Math.PI / 6) bins.push({ x: Math.cos(a) * 20, z: 196 + Math.sin(a) * 20 });
  for (let x = -110; x <= 110; x += 36) { if (Math.abs(x) > 10) bins.push({ x, z: 172 }); }
  const binGeo = new THREE.CylinderGeometry(0.35, 0.3, 0.95, 6); binGeo.translate(0, 0.48, 0);
  instanced(scene, binGeo, new THREE.MeshLambertMaterial({ color: 0x3f4a52 }), bins);

  // ---------- flags ----------
  for (const fx of [-26, -22, 22, 26]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 12, 5), new THREE.MeshLambertMaterial({ color: 0xd8dde2 }));
    pole.position.set(fx, 6, 236); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8),
      new THREE.MeshLambertMaterial({ color: fx < 0 ? 0xd42b2b : 0x2b6fd4, side: THREE.DoubleSide }));
    flag.position.set(fx + 1.6, 10.8, 236); scene.add(flag);
  }

  // ---------- campus minibus ----------
  const bus = new THREE.Group();
  const busBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 6.4), new THREE.MeshLambertMaterial({ color: 0xf0f2f4 }));
  busBody.position.y = 1.7; bus.add(busBody);
  const busStripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.5, 6.4), new THREE.MeshLambertMaterial({ color: 0x2b6fd4 }));
  busStripe.position.y = 1.05; bus.add(busStripe);
  const busGlass = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.9, 5.6), new THREE.MeshLambertMaterial({ color: 0x35525f }));
  busGlass.position.y = 2.2; bus.add(busGlass);
  bus.position.set(-14, 0, 224); bus.rotation.y = Math.PI / 2; scene.add(bus);
  B.colliders.push({ x: -14, z: 224, w: 6.4, d: 2.6, h: 3 });

  // ---------- sky & lights: bright Alexandria daylight, as in his photos ----------
  scene.background = new THREE.Color(0xa8cbe6);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false, color: 0xffffff }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0xc8dced, 220, 620);
  scene.add(new THREE.HemisphereLight(0xd2e6fa, 0x8f8266, 0.55));
  scene.add(new THREE.AmbientLight(0xeef4ff, 0.10));
  const sun = new THREE.DirectionalLight(0xfff4e2, 2.9);
  sun.position.set(96, 104, 58);
  sun.castShadow = true;
  const envMap = skyCubeTexture();
  const SH = 44;
  sun.shadow.camera.left = -SH; sun.shadow.camera.right = SH;
  sun.shadow.camera.top = SH; sun.shadow.camera.bottom = -SH;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.28;
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xbcd6f0, 0.45);
  fill.position.set(-70, 55, -80); scene.add(fill);

  // ---------- Health Sciences plaza: lattice paving, brick drum, kerbside bays ----------
  {
    // fine cream-and-tan lattice paving, the third paving zone on campus
    const lat = new THREE.Mesh(new THREE.PlaneGeometry(58, 42),
      new THREE.MeshLambertMaterial({ map: latticeTexture() }));
    lat.rotation.x = -Math.PI / 2; lat.position.set(62, 0.025, 42);
    lat.receiveShadow = true; scene.add(lat);
    // darker banding round the edges of the zone
    const band = new THREE.MeshLambertMaterial({ color: 0x9c8b70 });
    for (const [bx, bz, bw, bd] of [[62, 63.5, 58, 1.6], [62, 20.5, 58, 1.6], [33.5, 42, 1.6, 44], [90.5, 42, 1.6, 44]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, bd), band);
      m.position.set(bx, 0.03, bz); m.receiveShadow = true; scene.add(m);
    }

    // curved brick drum: glazed ground floor, brick drum above, projecting roof slab
    const dx = 96, dz = 48, dr = 12.5, dh = 23;
    const brickMat = new THREE.MeshLambertMaterial({ map: facadeTexture('brickwin') });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr, dr, dh - 4.2, 26, 1, true), brickMat);
    drum.position.set(dx, 4.2 + (dh - 4.2) / 2, dz);
    drum.castShadow = true; drum.receiveShadow = true; scene.add(drum);
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(dr + 0.3, dr + 0.3, 4.2, 26, 1, true),
      new THREE.MeshPhongMaterial({ color: 0x8fb6c6, transparent: true, opacity: 0.85, shininess: 110,
        specular: 0xdff0fa, envMap: envMap, reflectivity: 0.6, combine: THREE.MixOperation }));
    ground.position.set(dx, 2.1, dz); scene.add(ground);
    const roofSlab = new THREE.Mesh(new THREE.CylinderGeometry(dr + 1.9, dr + 1.9, 0.95, 26),
      new THREE.MeshLambertMaterial({ color: 0xece7db }));
    roofSlab.position.set(dx, dh + 0.45, dz); roofSlab.castShadow = true; scene.add(roofSlab);
    const drumCap = new THREE.Mesh(new THREE.CylinderGeometry(dr - 0.4, dr - 0.4, 0.5, 26),
      new THREE.MeshLambertMaterial({ color: 0xb08a6f }));
    drumCap.position.set(dx, dh - 0.1, dz); scene.add(drumCap);
    // signage band over the entrance
    const ds = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.9),
      new THREE.MeshBasicMaterial({ map: signTexture([{ text: 'HEALTH SCIENCES', y: 0.5, size: 44 }], { bg: '#123a5e' }), side: THREE.DoubleSide }));
    ds.position.set(dx - dr - 0.4, 5.6, dz); ds.rotation.y = -Math.PI / 2; scene.add(ds); signs.push(ds);
    B.colliders.push({ x: dx, z: dz, w: dr * 2, d: dr * 2, h: dh });

    // brick retaining wall with a hedge along the far edge
    B.box(62, 66.5, 58, 1.0, 1.1, 'brickwin');
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(57, 1.0, 1.5),
      new THREE.MeshLambertMaterial({ color: 0x3f6f3a }));
    hedge.position.set(62, 1.55, 66.6); hedge.castShadow = true; scene.add(hedge);
    B.colliders.push({ x: 62, z: 66.6, w: 57, d: 1.6, h: 2.1 });

    // low service building with the bright blue pitched roof
    const bx = 34, bz = 24, bw = 18, bd = 10, bh = 4.2;
    B.box(bx, bz, bw, bd, bh, 'lab');
    gableRoof(scene, bx, bz, bw + 1.2, bd + 1.2, bh, bh + 2.6, 0x2f8fd6);

    // white canopy tents where people gather
    const tentSpots = [[26, 50], [36, 54], [16, 46]];
    const tentMat = new THREE.MeshLambertMaterial({ color: 0xf4f2ec, side: THREE.DoubleSide });
    for (const [tx2, tz2] of tentSpots) {
      const top = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.5, 4), tentMat);
      top.position.set(tx2, 3.3, tz2); top.rotation.y = Math.PI / 4; top.castShadow = true; scene.add(top);
      for (const [sx2, sz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1),
          new THREE.MeshLambertMaterial({ color: 0xb9bdc2 }));
        leg.position.set(tx2 + sx2 * 2.1, 1.3, tz2 + sz2 * 2.1); scene.add(leg);
      }
    }

    // blue circular planter with a palm, at the corner of the central plaza
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.85, 18),
      new THREE.MeshLambertMaterial({ color: 0x2f6fa8 }));
    base.position.set(-2, 0.42, 244); base.castShadow = true; scene.add(base);
    B.colliders.push({ x: -2, z: 244, w: 5.4, d: 5.4, h: 0.9 });

    // kerbside diagonal bays along the plaza edge: noses in at 45 degrees
    const parked = [];
    const cols = [0xdedad2, 0x9aa3ad, 0x2b2d33, 0x8f3b3b, 0x2f5f8f, 0xb9b3a6];
    for (let i = 0; i < 11; i++) parked.push({ x: 50, z: 160 + i * 7.2, rot: -Math.PI * 0.75, c: cols[i % cols.length] });
    for (let i = 0; i < 8; i++) parked.push({ x: 40 + i * 7.2, z: 68.0, rot: Math.PI * 0.25, c: cols[(i + 2) % cols.length] });
    for (let i = 0; i < 6; i++) parked.push({ x: -50, z: 168 + i * 7.2, rot: Math.PI * 0.75, c: cols[(i + 4) % cols.length] });
    const pBodyGeo = new THREE.BoxGeometry(1.92, 0.86, 4.32); pBodyGeo.translate(0, 0.62, 0);
    const pCabGeo = new THREE.BoxGeometry(1.64, 0.62, 2.0); pCabGeo.translate(0, 1.34, -0.12);
    const pBody = instanced(scene, pBodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), parked);
    const pCab = instanced(scene, pCabGeo, new THREE.MeshLambertMaterial({ color: 0x3a4149 }), parked);
    const tmpCol = new THREE.Color();
    parked.forEach((p, i) => { pBody.setColorAt(i, tmpCol.setHex(p.c)); });
    if (pBody.instanceColor) pBody.instanceColor.needsUpdate = true;
    pBody.castShadow = true; pCab.castShadow = true;
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.26, 10); wheelGeo.rotateZ(Math.PI / 2);
    const wheelPl = [];
    for (const p of parked) {
      const rs = Math.sin(p.rot), rc = Math.cos(p.rot);
      for (const [lx, lz] of [[-0.95, 1.42], [0.95, 1.42], [-0.95, -1.42], [0.95, -1.42]]) {
        wheelPl.push({ x: p.x + lx * rc + lz * rs, z: p.z - lx * rs + lz * rc, rot: p.rot });
      }
    }
    instanced(scene, wheelGeo, new THREE.MeshLambertMaterial({ color: 0x1b1e22 }), wheelPl);
    for (const p of parked) B.colliders.push({ x: p.x, z: p.z, w: 3.2, d: 3.2, h: 1.6 });
  }

  // ---------- road furniture: edge lines, speed bumps, cones, barriers ----------
  {
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2f1ea });
    const line = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.045, z); scene.add(m);
    };
    // ring road edge lines (the road is 26 m wide)
    for (const zEdge of [265, 291]) line(0, zEdge, 384, 0.35);
    for (const xEdge of [-179, -205, 179, 205]) line(xEdge, 0, 0.35, 560);
    // yellow and black striped speed bumps across the north ring
    for (const bx of [-64, 0, 64]) {
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 22 / 6),
          new THREE.MeshLambertMaterial({ color: i % 2 ? 0x2a2a2c : 0xe8b824 }));
        seg.position.set(bx, 0.08, 278 - 11 + 11 / 6 + i * (22 / 6));
        seg.receiveShadow = true; scene.add(seg);
      }
    }
    // orange cones marking a lane, and yellow barrier blocks
    const cones = [];
    for (let i = 0; i < 16; i++) cones.push({ x: -70 + i * 9, z: 268.5 });
    const coneGeo = new THREE.ConeGeometry(0.34, 0.78, 8); coneGeo.translate(0, 0.39, 0);
    instanced(scene, coneGeo, new THREE.MeshLambertMaterial({ color: 0xe2622a }), cones);
    const barrierSpots = [];
    for (const [bx, bz] of [[-86, 274], [-80, 274], [58, 272], [64, 272], [92, 266], [-120, 272]]) barrierSpots.push({ x: bx, z: bz, rot: 0.12 });
    const barGeo = new THREE.BoxGeometry(2.1, 1.0, 0.45); barGeo.translate(0, 0.5, 0);
    instanced(scene, barGeo, new THREE.MeshLambertMaterial({ color: 0xe8c21f }), barrierSpots);
  }

  // ---------- parking bays ----------
  const bayLines = [];
  for (const p of CAMPUS.parking) {
    for (let i = -3; i <= 3; i++) {
      bayLines.push({ x: p.x + i * 6, z: p.z, rot: 0, sy: 1 });
    }
  }
  const bayGeo = new THREE.BoxGeometry(0.18, 0.04, 30); bayGeo.translate(0, 0.02, 0);
  instanced(scene, bayGeo, new THREE.MeshBasicMaterial({ color: 0xf0ead6 }), bayLines);

  // ---------- spawns, collectibles, landmarks ----------
  for (const p of CAMPUS.parking) {
    carSpawns.push({ x: p.x - 18, z: p.z, rot: Math.PI / 2 });
    carSpawns.push({ x: p.x - 6, z: p.z, rot: Math.PI / 2 });
    carSpawns.push({ x: p.x + 6, z: p.z, rot: -Math.PI / 2 });
    carSpawns.push({ x: p.x + 18, z: p.z, rot: -Math.PI / 2 });
  }
  collectibles.push(
    { x: 0, z: 196 },
    { x: -56, z: 214 },
    { x: 62, z: 212 },
    { x: 24, z: 104 },
    { x: 104, z: 84 },
  );
  landmarks.library = { x: -44, z: 104 };
  landmarks.engineering = { x: 112, z: 148 };
  landmarks.parking = { x: -56, z: 214 };
  landmarks.pitch = { x: 92, z: -186 };
  landmarks.hall = { x: 24, z: 104 };
  landmarks.mall = { x: 30, z: 300 };
  landmarks.cafe = { x: -22, z: 46 };
  landmarks.admin = { x: -10, z: -224 };

  const roads = {
    ring: [{ x: -192, z: -282 }, { x: 192, z: -282 }, { x: 192, z: 278 }, { x: -192, z: 278 }],
    inner: [[0, 248], [-6, 225], [-16, 195], [-34, 168], [-52, 140], [-62, 110], [-66, 80], [-64, 40], [-58, 0],
      [-52, -40], [-60, -90], [-70, -140], [-80, -190], [-88, -230], [-10, -232], [20, -222], [60, -205],
      [85, -180], [98, -150], [104, -110], [106, -60], [106, -10], [104, 30], [95, 60], [75, 80], [45, 96],
      [15, 108], [-6, 130], [-2, 190]],
    pavements: [
      [[-40, 232], [40, 232], [40, 178], [-40, 178]],
      [[-2, 240], [-2, 170], [-14, 170], [-14, 240]],
      [[-52, 160], [-52, 60], [-40, 60], [-40, 160]],
      [[-72, 96], [58, 96], [58, 84], [-72, 84]],
      [[96, 90], [136, 90], [136, 50], [96, 50]],
      [[86, -150], [112, -150], [112, -175], [86, -175]],
    ],
  };
  return { colliders: B.colliders, landmarks, carSpawns, collectibles, sun, roads, signs, outline: CAMPUS.outline, bounds: { x: 180, z: 262 } };
}
