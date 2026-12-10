// Procedural canvas textures: no image downloads, tiny payload, fast on phones.
import * as THREE from '../vendor/three.module.min.js';

const cache = new Map();

// Photographic source crops live in assets/textures/. They are loaded before the
// world is built and, where a crop exists for a surface, it replaces the
// procedurally painted version of that texture.
export const PHOTO = {};
function loadPhoto(key, url) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { PHOTO[key] = img; res(true); };
    img.onerror = () => res(false);
    img.src = url;
  });
}
export async function preloadPhotos(base = 'assets/textures/') {
  await Promise.all([
    loadPhoto('lattice', base + 'src_lattice.png'),
    loadPhoto('scallop', base + 'src_scallop.png'),
    loadPhoto('slab', base + 'src_plaza_slab.png'),
    loadPhoto('asphalt', base + 'src_asphalt.png'),
    loadPhoto('brick', base + 'src_brick.png'),
  ]);
}
function photoTexture(key, repeat) {
  const img = PHOTO[key];
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  return finish(c, { repeat, aniso: 16 });
}


function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function finish(c, { repeat = null, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}

// One window bay, seamlessly tileable. 1 tile = 4m wide x 3.5m tall.
export function facadeTexture(kind = 'lab') {
  const key = 'facade:' + kind;
  if (cache.has(key)) return cache.get(key);
  const S = 160;
  const c = canvas(S, S);
  const g = c.getContext('2d');

  const schemes = {
    lab:     { wall: '#e8e0d2', wall2: '#d5cbb9', glass: '#35607d', glass2: '#8dc3de', frame: '#b3ab9c', pil: '#dcd3c2' },
    glass:   { wall: '#cbd6dc', wall2: '#b4c2ca', glass: '#24506b', glass2: '#79b3d6', frame: '#93a3ad', pil: '#c0ccd3' },
    hall:    { wall: '#f2e8d4', wall2: '#e2d5bc', glass: '#42687f', glass2: '#a3cde3', frame: '#c8b99e', pil: '#e8dcc4' },
    shop:    { wall: '#5a6470', wall2: '#48525d', glass: '#15313f', glass2: '#5b9cbd', frame: '#333c46', pil: '#525c68' },
    villa:   { wall: '#efe3cd', wall2: '#dccdb2', glass: '#40657a', glass2: '#9ac6dd', frame: '#bcab8f', pil: '#e4d7bd' },
    brick:   { wall: '#c39a80', wall2: '#ac8369', glass: '#36596c', glass2: '#8bb4c9', frame: '#96705a', pil: '#b78d73' },
    plinth:  { wall: '#9d968a', wall2: '#8b8479', glass: '#3a4a52', glass2: '#6f8590', frame: '#7d776d', pil: '#948d81' },
    cornice: { wall: '#efe9dc', wall2: '#e0d8c9', glass: '#3a4a52', glass2: '#6f8590', frame: '#c9c1b1', pil: '#e6dfd1' },
  };
  const s = schemes[kind] || schemes.lab;

  // Ribbon-window facades: one long glazing band per floor, no single punched window.
  // 'slab' is the pale grey-white block with light blue-green bands; 'brickwin' is the
  // brick block with the same band plus the small diamond openings on the piers.
  if (kind === 'slab' || kind === 'brickwin') {
    const brick = kind === 'brickwin';
    g.fillStyle = brick ? '#bf9375' : '#e9e8e2';
    g.fillRect(0, 0, S, S);
    if (brick) {
      for (let y = 0; y < S; y += 7) {
        for (let x = (y / 7) % 2 ? -11 : 0; x < S; x += 22) {
          g.fillStyle = ((x / 22 | 0) + (y / 7 | 0)) % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.06)';
          g.fillRect(x, y, 20, 5);
        }
      }
    } else {
      g.fillStyle = 'rgba(255,255,255,.45)';
      for (let y = 0; y < S; y += 14) g.fillRect(0, y, S, 1);
    }
    const gy = S * 0.30, gh = S * 0.34;
    const gg = g.createLinearGradient(0, gy, 0, gy + gh);
    gg.addColorStop(0, '#c3ded6');
    gg.addColorStop(.45, '#95c2c3');
    gg.addColorStop(1, '#6ba3ac');
    g.fillStyle = gg; g.fillRect(0, gy, S, gh);
    g.fillStyle = brick ? '#5f4b3c' : '#cdd2d2';
    for (let x = 0; x < S; x += S / 8) g.fillRect(x, gy, 2, gh);
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(0, gy, S, 2); g.fillRect(0, gy + gh - 2, S, 2);
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 44;
      g.beginPath(); g.moveTo(x, gy + gh); g.lineTo(x + 20, gy); g.lineTo(x + 32, gy); g.lineTo(x + 12, gy + gh); g.closePath(); g.fill();
    }
    g.fillStyle = brick ? '#a87d60' : '#dcdcd4'; g.fillRect(0, gy + gh, S, 7);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, gy + gh + 7, S, 3);
    if (brick) {
      for (let i = 0; i < 7; i++) {
        const dx = 14 + (i * 37) % (S - 28), dy = S * 0.76 + (i % 3) * 11;
        g.save(); g.translate(dx, dy); g.rotate(Math.PI / 4);
        g.fillStyle = '#3f5c66'; g.fillRect(-4.5, -4.5, 9, 9);
        g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-4.5, -4.5, 9, 2);
        g.restore();
      }
    }
    const tb = finish(c, { repeat: [1, 1] });
    cache.set(key, tb);
    return tb;
  }

  g.fillStyle = s.wall; g.fillRect(0, 0, S, S);
  const grad = g.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0, 'rgba(0,0,0,.10)');
  grad.addColorStop(.35, 'rgba(255,255,255,.06)');
  grad.addColorStop(.75, 'rgba(255,255,255,.02)');
  grad.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);

  // structural pilasters at the tile edges
  g.fillStyle = s.pil; g.fillRect(0, 0, S * 0.075, S); g.fillRect(S * 0.925, 0, S * 0.075, S);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(S * 0.075, 0, 2, S);
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(S * 0.925 - 2, 0, 2, S);

  // floor slab band at the bottom of the bay
  g.fillStyle = s.wall2; g.fillRect(0, S - 18, S, 18);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, S - 18, S, 2.5);
  g.fillStyle = 'rgba(0,0,0,.20)'; g.fillRect(0, S - 4, S, 4);

  // recessed window
  const wx = S * 0.20, wy = S * 0.16, ww = S * 0.60, wh = S * 0.58;
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);   // recess shadow
  g.fillStyle = s.frame; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
  const wg = g.createLinearGradient(wx, wy, wx + ww * 0.7, wy + wh);
  wg.addColorStop(0, s.glass2);
  wg.addColorStop(.45, s.glass);
  wg.addColorStop(1, '#1d3a4c');
  g.fillStyle = wg; g.fillRect(wx, wy, ww, wh);
  // mullions + transom
  g.fillStyle = 'rgba(240,246,250,.55)';
  g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  g.fillRect(wx, wy + wh * 0.42, ww, 2.5);
  // glass reflection
  g.fillStyle = 'rgba(255,255,255,.20)';
  g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.46, wy); g.lineTo(wx + ww * 0.66, wy); g.lineTo(wx + ww * 0.18, wy + wh); g.closePath(); g.fill();
  // sill
  g.fillStyle = 'rgba(255,255,255,.30)'; g.fillRect(wx - 8, wy + wh + 4, ww + 16, 4);

  const t = finish(c, { repeat: [1, 1] });
  cache.set(key, t);
  return t;
}

// The campus plan is painted once into a single texture: lawns, walkways, roads, plaza, parking, pitch.
export const GROUND = { x0: -230, x1: 230, z0: -330, z1: 330, px: 2048 };

export function groundTexture(plan = {}) {
  const S = GROUND.px;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const sx = S / (GROUND.x1 - GROUND.x0);
  const sz = S / (GROUND.z1 - GROUND.z0);
  const X = (x) => (x - GROUND.x0) * sx;
  const Z = (z) => (z - GROUND.z0) * sz;
  const rect = (x, z, w, d, fill) => { g.fillStyle = fill; g.fillRect(X(x - w / 2), Z(z - d / 2), w * sx, d * sz); };
  const poly = (pts, fill) => {
    g.fillStyle = fill; g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath(); g.fill();
  };
  const path = (pts, width, fill, dash) => {
    g.strokeStyle = fill; g.lineWidth = width * sx; g.lineCap = 'round'; g.lineJoin = 'round';
    if (dash) g.setLineDash(dash);
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
    g.setLineDash([]);
  };

  // ---------- outer city ----------
  g.fillStyle = '#b9ae96'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = Math.random() > .5 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.05)';
    g.fillRect(Math.random() * S, Math.random() * S, 8 + Math.random() * 20, 8 + Math.random() * 20);
  }

  // ---------- the canal along the south edge ----------
  rect(0, -320, 460, 44, '#2f5f7a');
  rect(0, -296, 460, 6, '#3f7288');
  for (let i = 0; i < 260; i++) {
    g.fillStyle = 'rgba(255,255,255,.05)';
    g.fillRect(Math.random() * S, Z(-320) + Math.random() * 44 * sz, 10 + Math.random() * 26, 2);
  }

  // ---------- ring road around the campus ----------
  rect(0, 278, 420, 26, '#3a3d44');
  rect(0, -282, 420, 26, '#3a3d44');
  rect(-192, 0, 26, 560, '#3a3d44');
  rect(192, 0, 26, 560, '#3a3d44');
  g.strokeStyle = 'rgba(240,240,220,.55)'; g.lineWidth = Math.max(1.5, 2.4 * sx);
  g.setLineDash([22, 20]);
  for (const z of [278, -282]) { g.beginPath(); g.moveTo(X(-210), Z(z)); g.lineTo(X(210), Z(z)); g.stroke(); }
  for (const x of [-192, 192]) { g.beginPath(); g.moveTo(X(x), Z(-290)); g.lineTo(X(x), Z(290)); g.stroke(); }
  g.setLineDash([]);
  // pavements
  rect(0, 262, 420, 6, '#d9d3c4'); rect(0, 294, 420, 6, '#d9d3c4');
  rect(0, -266, 420, 6, '#d9d3c4'); rect(0, -298, 420, 6, '#d9d3c4');
  rect(-176, 0, 6, 560, '#d9d3c4'); rect(-208, 0, 6, 560, '#d9d3c4');
  rect(176, 0, 6, 560, '#d9d3c4'); rect(208, 0, 6, 560, '#d9d3c4');
  // zebra outside the main gate
  g.fillStyle = 'rgba(240,240,230,.7)';
  for (let k = -5; k <= 5; k++) g.fillRect(X(k * 3.4), Z(265), 1.7 * sx, 24 * sz);

  // ---------- campus plot: the real boundary polygon ----------
  const outline = plan.outline || [];
  if (outline.length) {
    poly(outline, '#c1b9a8');
    // paving slabs inside the plot
    g.save();
    g.beginPath();
    outline.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath(); g.clip();
    for (let x = -160; x < 160; x += 6) {
      for (let z = -260; z < 270; z += 6) {
        if (((x / 6 + z / 6) % 2) === 0) { g.fillStyle = 'rgba(255,255,255,.05)'; }
        else { g.fillStyle = 'rgba(0,0,0,.04)'; }
        g.fillRect(X(x), Z(z), 6 * sx, 6 * sz);
      }
    }
    // kerb line hugging the boundary
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, 0.4 * sx);
    g.beginPath();
    outline.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath(); g.stroke();
    g.restore();
  }

  // ---------- open yards and parking ----------
  for (const y of (plan.yards || [])) rect(y.x, y.z, y.w, y.d, '#a89c86');
  for (const p of (plan.parking || [])) {
    rect(p.x, p.z, p.w, p.d, '#4b4f57');
    g.strokeStyle = 'rgba(240,234,214,.55)'; g.lineWidth = Math.max(1, 0.16 * sx);
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(X(p.x + i * 6), Z(p.z - p.d / 2 + 2));
      g.lineTo(X(p.x + i * 6), Z(p.z + p.d / 2 - 2));
      g.stroke();
    }
  }

  // ---------- the road through the middle ----------
  for (const r of (plan.roads || [])) {
    // planted verge either side of the road, then the carriageway on top
    path(r, 26, 'rgba(74,110,64,.5)');
    path(r, 11, '#41454d');
    path(r, 0.9, 'rgba(240,240,220,.45)', [16, 14]);
  }

  // ---------- building footprints (so the ground reads under every block) ----------
  for (const b of (plan.buildings || [])) rect(b.x, b.z, b.w + 3, b.d + 3, 'rgba(0,0,0,.06)');

  return finish(c, { aniso: 4 });
}

// Tiled outer-city ground: same sandy tone as the campus texture's outer band, so the
// plane beyond the campus edge reads as ground instead of a flat grey slab.
export function farTexture() {
  if (cache.has('far')) return cache.get('far');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#b9ae96'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = Math.random() > .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.055)';
    g.fillRect(Math.random() * S, Math.random() * S, 6 + Math.random() * 22, 6 + Math.random() * 22);
  }
  // faint city blocks: pavement bands + asphalt strips
  g.fillStyle = 'rgba(58,61,68,.55)'; g.fillRect(0, 96, S, 30);
  g.fillStyle = 'rgba(58,61,68,.4)'; g.fillRect(96, 0, 26, S);
  g.fillStyle = 'rgba(230,225,210,.5)'; g.fillRect(0, 88, S, 5); g.fillRect(88, 0, 5, S);
  const t = finish(c, { repeat: [40, 40], aniso: 4 });
  cache.set('far', t);
  return t;
}

// Full-size football pitch: mown stripes, touchlines, centre circle, boxes.
export function pitchTexture() {
  if (cache.has('pitch')) return cache.get('pitch');
  const W = 512, H = 1024;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? '#3f7a3c' : '#468543';
    g.fillRect(0, (H / stripes) * i, W, H / stripes + 1);
  }
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5;
  g.strokeRect(24, 24, W - 48, H - 48);
  g.beginPath(); g.moveTo(24, H / 2); g.lineTo(W - 24, H / 2); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 78, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 6, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
  g.strokeRect(W / 2 - 120, 24, 240, 110);
  g.strokeRect(W / 2 - 120, H - 134, 240, 110);
  g.strokeRect(W / 2 - 56, 24, 112, 46);
  g.strokeRect(W / 2 - 56, H - 70, 112, 46);
  const t = finish(c, { aniso: 4 });
  cache.set('pitch', t);
  return t;
}

// Two painted multi-purpose courts side by side.
export function courtTexture() {
  if (cache.has('courts')) return cache.get('courts');
  const W = 512, H = 512;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#8c4a3c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4;
  for (const x0 of [8, W / 2 + 8]) {
    g.strokeRect(x0, 10, W / 2 - 16, H - 20);
    g.beginPath(); g.moveTo(x0, H / 2); g.lineTo(x0 + W / 2 - 16, H / 2); g.stroke();
    g.beginPath(); g.arc(x0 + (W / 2 - 16) / 2, H / 2, 40, 0, Math.PI * 2); g.stroke();
  }
  const t = finish(c, { aniso: 4 });
  cache.set('courts', t);
  return t;
}


// Bake relief, roughness and per-tile variation into the plaza paving so the
// surface reads as material instead of printed vector colour.
function normalFromHeight(hc, strength = 2.2) {
  const S = hc.width;
  const src = hc.getContext('2d').getImageData(0, 0, S, S).data;
  const out = document.createElement('canvas');
  out.width = S; out.height = S;
  const og = out.getContext('2d');
  const img = og.createImageData(S, S);
  const d = img.data;
  const H = (x, y) => src[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * S + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function linearTexture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

export function plazaPavingMaps() {
  if (cache.has('pavingMaps')) return cache.get('pavingMaps');
  const CELL = 256, N = 4, S = CELL * N;
  const c = canvas(S, S), g = c.getContext('2d');
  const hc = canvas(S, S), hg = hc.getContext('2d');
  const rc = canvas(S, S), rg = rc.getContext('2d');
  hg.fillStyle = '#f0f0f0'; hg.fillRect(0, 0, S, S);
  rg.fillStyle = '#9e9e9e'; rg.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = i * CELL, y = j * CELL;
      const bright = 0.74 + Math.random() * 0.24;
      const base = (i + j) % 2 ? [214, 200, 172] : [196, 181, 148];
      const col = base.map((v) => Math.min(255, Math.round(v * bright)));
      g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
      g.fillRect(x, y, CELL, CELL);
      // the diamond motif
      g.save(); g.translate(x + CELL / 2, y + CELL / 2); g.rotate(Math.PI / 4);
      g.fillStyle = `rgb(${Math.round(col[0] * 0.86)},${Math.round(col[1] * 0.85)},${Math.round(col[2] * 0.84)})`;
      g.fillRect(-CELL * 0.3, -CELL * 0.3, CELL * 0.6, CELL * 0.6);
      g.fillStyle = `rgb(${Math.min(255, col[0] + 30)},${Math.min(255, col[1] + 28)},${Math.min(255, col[2] + 24)})`;
      g.fillRect(-CELL * 0.17, -CELL * 0.17, CELL * 0.34, CELL * 0.34);
      g.restore();
      // grime, different in every tile
      const blot = 4 + ((Math.random() * 4) | 0);
      for (let k = 0; k < blot; k++) {
        const gx = x + Math.random() * CELL, gy = y + Math.random() * CELL, gr = 20 + Math.random() * 60;
        const grd = g.createRadialGradient(gx, gy, 0, gx, gy, gr);
        grd.addColorStop(0, 'rgba(92,82,60,0.13)');
        grd.addColorStop(1, 'rgba(92,82,60,0)');
        g.fillStyle = grd;
        g.beginPath(); g.arc(gx, gy, gr, 0, 6.2832); g.fill();
      }
      // fine speckle so the tile is never one flat fill
      for (let k = 0; k < 220; k++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(90,80,60,0.05)';
        g.fillRect(x + Math.random() * CELL, y + Math.random() * CELL, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      const rough = 140 + Math.round(Math.random() * 70);
      rg.fillStyle = `rgb(${rough},${rough},${rough})`;
      rg.fillRect(x, y, CELL, CELL);
    }
  }
  // joints: dark seam, lit lip, recessed height, rougher surface
  for (let i = 0; i <= N; i++) {
    const p = Math.min(S - 4, i * CELL);
    // contact shadow either side of the seam, then the seam itself
    for (let k = 9; k >= 3; k--) {
      g.fillStyle = `rgba(84,70,50,${0.045 * (10 - k)})`;
      g.fillRect(p - k, 0, 2 * k, S); g.fillRect(0, p - k, S, 2 * k);
    }
    g.fillStyle = 'rgba(78,64,44,0.88)'; g.fillRect(p - 2, 0, 4, S); g.fillRect(0, p - 2, S, 4);
    g.fillStyle = 'rgba(255,252,240,0.22)'; g.fillRect(p + 2, 0, 2, S); g.fillRect(0, p + 2, S, 2);
    hg.fillStyle = '#3e3e3e'; hg.fillRect(p - 4, 0, 8, S); hg.fillRect(0, p - 4, S, 8);
    rg.fillStyle = '#efefef'; rg.fillRect(p - 3, 0, 6, S); rg.fillRect(0, p - 3, S, 6);
  }
  const map = finish(c, { repeat: [5.5, 6], aniso: 16 });
  const normalMap = normalFromHeight(hc, 2.6);
  normalMap.repeat.copy(map.repeat);
  const roughnessMap = linearTexture(rc, [5.5, 6]);
  const out = { map, normalMap, roughnessMap };
  cache.set('pavingMaps', out);
  return out;
}

export function plazaPavingMaterial() {
  const m = plazaPavingMaps();
  return new THREE.MeshStandardMaterial({
    map: m.map,
    normalMap: m.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: m.roughnessMap,
    roughness: 1,
    metalness: 0,
  });
}

// The plaza floor: large patterned panels with a scalloped motif in cream, beige
// and dusty maroon, laid in a grid. This is the floor of the real campus plaza.
export function plazaTexture() {
  if (cache.has('plaza')) return cache.get('plaza');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, S, S);
  const cell = 64;
  for (let i = 0; i < S / cell; i++) {
    for (let j = 0; j < S / cell; j++) {
      const x0 = i * cell, y0 = j * cell;
      const alt = (i + j) % 2 === 0;
      g.fillStyle = alt ? '#efe6d2' : '#e2d6bd';
      g.fillRect(x0, y0, cell, cell);
      // scalloped bands inside each panel
      for (let k = 0; k < 3; k++) {
        const y = y0 + 12 + k * 18;
        g.fillStyle = k === 1 ? '#a8746a' : '#cdbb9a';
        g.beginPath();
        for (let x = 0; x <= cell; x += 16) {
          g.arc(x0 + x, y, 8, Math.PI, 0, false);
        }
        g.lineTo(x0 + cell, y + 7);
        g.lineTo(x0, y + 7);
        g.closePath();
        g.fill();
      }
    }
  }
  g.strokeStyle = 'rgba(120,100,80,.35)'; g.lineWidth = 2;
  for (let i = 0; i <= S; i += cell) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  const t = finish(c, { repeat: [26, 17], aniso: 4 });
  cache.set('plaza', t);
  return t;
}

// Plain large paving slabs for the central plaza: light grey-beige, wide joints,
// flat and uniform. The scalloped cream-and-maroon pattern belongs only to the
// Student Hub forecourt.
export function plazaTileTexture() {
  if (cache.has('plazatile')) return cache.get('plazatile');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#b0a798'; g.fillRect(0, 0, S, S);
  const cell = S / 2, joint = 7;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const x0 = i * cell + joint / 2, y0 = j * cell + joint / 2, w = cell - joint, h = cell - joint;
      g.fillStyle = (i + j) % 2 === 0 ? '#ded7c8' : '#d6cfbe';
      g.fillRect(x0, y0, w, h);
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `rgba(${196 + (k * 13) % 40},${190 + (k * 17) % 40},${172 + (k * 11) % 40},.10)`;
        g.fillRect(x0 + ((k * 37) % w), y0 + ((k * 23) % h), 9, 6);
      }
      g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5;
      g.strokeRect(x0 + 0.8, y0 + 0.8, w - 1.6, h - 1.6);
    }
  }
  const t = finish(c, { repeat: [19, 20], aniso: 4 });
  cache.set('plazatile', t);
  return t;
}

// Fine cream-and-tan geometric lattice for the plaza by Health Sciences:
// interlocking diamond/square tiles with darker joint lines.
export function latticeTexture() {
  if (cache.has('lattice')) return cache.get('lattice');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#e3d7bd'; g.fillRect(0, 0, S, S);
  const n = 4, cell = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = i * cell, y = j * cell;
      g.fillStyle = (i + j) % 2 ? '#dfd2b4' : '#e8dcc2';
      g.fillRect(x, y, cell, cell);
      // inset diamond in each square
      g.save(); g.translate(x + cell / 2, y + cell / 2); g.rotate(Math.PI / 4);
      g.fillStyle = (i + j) % 2 ? '#cdbd9c' : '#d3c4a4';
      g.fillRect(-cell * 0.29, -cell * 0.29, cell * 0.58, cell * 0.58);
      g.fillStyle = '#efe6d0';
      g.fillRect(-cell * 0.16, -cell * 0.16, cell * 0.32, cell * 0.32);
      g.restore();
    }
  }
  g.strokeStyle = 'rgba(122,104,78,.42)'; g.lineWidth = 2.2;
  for (let i = 0; i <= S; i += cell) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  const t = finish(c, { repeat: [8, 6], aniso: 4 });
  cache.set('lattice', t);
  return t;
}

// A tiny cube map of the sky for glass reflections: gradient sides, ground below.
export function skyCubeTexture() {
  if (cache.has('skycube')) return cache.get('skycube');
  const S = 64;
  const faces = [];
  for (let f = 0; f < 6; f++) {
    const c = canvas(S, S);
    const g = c.getContext('2d');
    if (f === 2) { g.fillStyle = '#8a9a92'; g.fillRect(0, 0, S, S); }
    else if (f === 3) { g.fillStyle = '#a2967c'; g.fillRect(0, 0, S, S); }
    else {
      const gr = g.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, '#2f74b4');
      gr.addColorStop(.45, '#6fa6d4');
      gr.addColorStop(.75, '#c2dcee');
      gr.addColorStop(.92, '#e9e2cd');
      gr.addColorStop(1, '#cfc4a8');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 4; i++) g.fillRect((i * 23) % S, 18 + ((i * 13) % 26), 20, 5);
    }
    faces.push(c);
  }
  const t = new THREE.CubeTexture(faces);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  cache.set('skycube', t);
  return t;
}

// The central plaza is the same fine diamond lattice as the Health Sciences plaza,
// in cream and tan tones.
export function plazaLatticeTexture() {
  if (cache.has('plazalattice')) return cache.get('plazalattice');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#e0d2b4'; g.fillRect(0, 0, S, S);
  const n = 4, cell = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = i * cell, y = j * cell;
      g.fillStyle = (i + j) % 2 ? '#e8dcc2' : '#dccfb0';
      g.fillRect(x, y, cell, cell);
      g.save(); g.translate(x + cell / 2, y + cell / 2); g.rotate(Math.PI / 4);
      g.fillStyle = (i + j) % 2 ? '#d5c6a4' : '#cdbc98';
      g.fillRect(-cell * 0.3, -cell * 0.3, cell * 0.6, cell * 0.6);
      g.fillStyle = '#f0e7d2';
      g.fillRect(-cell * 0.17, -cell * 0.17, cell * 0.34, cell * 0.34);
      g.restore();
    }
  }
  g.strokeStyle = 'rgba(130,112,84,.36)'; g.lineWidth = 2;
  for (let i = 0; i <= S; i += cell) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  const t = finish(c, { repeat: [22, 24], aniso: 4 });
  cache.set('plazalattice', t);
  return t;
}

// Terracotta pitched roof tiles for the shop row canopy.
export function roofTileTexture() {
  if (cache.has('rooftile')) return cache.get('rooftile');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#8f3a22'; g.fillRect(0, 0, S, S);
  const rows = 8, cols = 16, rh = S / rows, cw = S / cols;
  const tones = ['#b8542f', '#ac4b29', '#c25c36', '#a2452a', '#b04f2c'];
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    for (let i = 0; i < cols; i++) {
      const x = i * cw;
      g.fillStyle = tones[(r * 3 + i) % tones.length];
      g.beginPath();
      g.moveTo(x + 0.5, y + rh - 1);
      g.lineTo(x + 0.5, y + 5);
      g.quadraticCurveTo(x + cw / 2, y - 1.5, x + cw - 0.5, y + 5);
      g.lineTo(x + cw - 0.5, y + rh - 1);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + cw - 1.6, y + 4, 1.6, rh - 5);
      g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 0.5, y + 5, 1.6, rh - 6);
    }
    g.fillStyle = 'rgba(0,0,0,.20)'; g.fillRect(0, y + rh - 3, S, 3);
  }
  const t = finish(c, { repeat: [1, 1], aniso: 4 });
  cache.set('rooftile', t);
  return t;
}

// blue reflective curtain wall: vertical mullions, floor bands, sky streaks
export function curtainTexture() {
  if (cache.has('curtain')) return cache.get('curtain');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, S * 0.4, S);
  gr.addColorStop(0, '#8fc4de');
  gr.addColorStop(.35, '#5e9dc4');
  gr.addColorStop(.7, '#3d7799');
  gr.addColorStop(1, '#2b5c78');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // sky reflection streaks
  g.fillStyle = 'rgba(255,240,220,.16)';
  for (let i = 0; i < 5; i++) {
    const x = 14 + i * 52;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 26, 0); g.lineTo(x - 18, S); g.lineTo(x - 44, S); g.closePath(); g.fill();
  }
  // floor bands
  g.fillStyle = 'rgba(226,236,241,.85)';
  for (let y = 0; y < S; y += 64) g.fillRect(0, y, S, 5);
  g.fillStyle = 'rgba(20,50,70,.25)';
  for (let y = 5; y < S; y += 64) g.fillRect(0, y, S, 3);
  // vertical mullions
  g.fillStyle = 'rgba(232,241,246,.75)';
  for (let x = 0; x < S; x += 32) g.fillRect(x, 0, 3, S);
  g.fillStyle = 'rgba(20,50,70,.18)';
  for (let x = 3; x < S; x += 32) g.fillRect(x, 0, 2, S);
  const t = finish(c, { repeat: [1, 1] });
  cache.set('curtain', t);
  return t;
}

// round PHAROS emblem: white stone surround, navy field, gold lighthouse mark
export function crestTexture() {
  if (cache.has('crest')) return cache.get('crest');
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9c0ad'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#0d2740'; g.beginPath(); g.arc(128, 128, 106, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#e0b34a'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
  // lighthouse: tapered tower with a beam
  g.fillStyle = '#f3e7c8';
  g.beginPath(); g.moveTo(112, 176); g.lineTo(120, 96); g.lineTo(136, 96); g.lineTo(144, 176); g.closePath(); g.fill();
  g.fillStyle = '#e0b34a';
  g.beginPath(); g.moveTo(108, 176); g.lineTo(148, 176); g.lineTo(148, 186); g.lineTo(108, 186); g.closePath(); g.fill();
  g.fillRect(116, 76, 24, 20);
  g.beginPath(); g.moveTo(112, 76); g.lineTo(128, 60); g.lineTo(144, 76); g.closePath(); g.fill();
  g.strokeStyle = '#ffe9b0'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(140, 84); g.lineTo(168, 74); g.stroke();
  g.beginPath(); g.moveTo(116, 84); g.lineTo(88, 74); g.stroke();
  g.fillStyle = '#ffe9b0'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
  g.fillText('PHAROS', 128, 208);
  const t = finish(c, { repeat: [1, 1] });
  cache.set('crest', t);
  return t;
}

export function signTexture(lines, opts = {}) {
  const { w = 512, h = 128, bg = '#123a5e', fg = '#ffffff', accent = '#ffd166', border = true } = opts;
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const size = ln.size || (i === 0 ? h * 0.42 : h * 0.26);
    g.fillStyle = ln.color || (i === 0 ? fg : accent);
    g.font = `700 ${size}px "Cairo","Segoe UI",Arial,sans-serif`;
    g.fillText(ln.text, w / 2, h * (ln.y != null ? ln.y : (lines.length === 1 ? 0.5 : 0.35 + i * 0.34)));
  });
  return finish(c);
}

// Radial soft shadow blob used under the player and cars (cheaper than shadow maps).
export function blobShadowTexture() {
  if (cache.has('blob')) return cache.get('blob');
  const S = 128;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(0,0,0,.55)');
  rg.addColorStop(.55, 'rgba(0,0,0,.22)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  const t = finish(c);
  cache.set('blob', t);
  return t;
}

export function skyTexture() {
  if (cache.has('sky')) return cache.get('sky');
  const c = canvas(16, 256);
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#1f5c9e');
  gr.addColorStop(.28, '#3d82c0');
  gr.addColorStop(.55, '#6ea8d6');
  gr.addColorStop(.78, '#a8cbe4');
  gr.addColorStop(.92, '#cfe2ee');
  gr.addColorStop(1, '#e6eff4');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = finish(c);
  cache.set('sky', t);
  return t;
}
