// Procedural canvas textures: no image downloads, tiny payload, fast on phones.
import * as THREE from '../vendor/three.module.min.js';

const cache = new Map();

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
  const S = 128;
  const c = canvas(S, S);
  const g = c.getContext('2d');

  const schemes = {
    lab:     { wall: '#e7e2d8', wall2: '#d8d2c6', glass: '#3f6b8a', glass2: '#8fc4e0', frame: '#b9b3a6' },
    glass:   { wall: '#cfd8dd', wall2: '#bcc7ce', glass: '#2f5c78', glass2: '#7fb6d6', frame: '#9aa8b1' },
    hall:    { wall: '#f0e7d6', wall2: '#e0d5c0', glass: '#4a6f86', glass2: '#a7cfe4', frame: '#c4b79f' },
    shop:    { wall: '#5c6672', wall2: '#4b5560', glass: '#1d3b4d', glass2: '#5f9fc0', frame: '#39424c' },
    villa:   { wall: '#efe4d0', wall2: '#ded1b8', glass: '#476b7f', glass2: '#9dc8de', frame: '#c0b096' },
    brick:   { wall: '#c9a086', wall2: '#b58c73', glass: '#3c6376', glass2: '#93bdd1', frame: '#9c7a63' },
  };
  const s = schemes[kind] || schemes.lab;

  g.fillStyle = s.wall; g.fillRect(0, 0, S, S);
  const grad = g.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0, 'rgba(0,0,0,.06)');
  grad.addColorStop(.45, 'rgba(255,255,255,.05)');
  grad.addColorStop(1, 'rgba(0,0,0,.09)');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);

  g.fillStyle = s.wall2; g.fillRect(0, S - 12, S, 12);
  g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, S - 3, S, 3);

  const wx = S * 0.18, wy = S * 0.14, ww = S * 0.64, wh = S * 0.62;
  g.fillStyle = s.frame; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
  const wg = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
  wg.addColorStop(0, s.glass2);
  wg.addColorStop(.5, s.glass);
  wg.addColorStop(1, s.glass2);
  g.fillStyle = wg; g.fillRect(wx, wy, ww, wh);
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  g.fillStyle = 'rgba(0,0,0,.12)';
  g.fillRect(wx, wy + wh * 0.52, ww, 2);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.5, wy); g.lineTo(wx + ww * 0.72, wy); g.lineTo(wx + ww * 0.22, wy + wh); g.closePath(); g.fill();

  const t = finish(c, { repeat: [1, 1] });
  cache.set(key, t);
  return t;
}

// The campus plan is painted once into a single texture: lawns, walkways, roads, plaza, parking, pitch.
export const GROUND = { x0: -210, x1: 210, z0: -170, z1: 170, px: 2048 };

export function groundTexture(plan = {}) {
  const S = GROUND.px;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const sx = S / (GROUND.x1 - GROUND.x0);
  const sz = S / (GROUND.z1 - GROUND.z0);
  const X = (x) => (x - GROUND.x0) * sx;
  const Z = (z) => (z - GROUND.z0) * sz;
  const rect = (x, z, w, d, fill) => { g.fillStyle = fill; g.fillRect(X(x - w / 2), Z(z - d / 2), w * sx, d * sz); };
  const rrect = (x, z, w, d, r, fill) => {
    g.fillStyle = fill; g.beginPath();
    const px = X(x - w / 2), pz = Z(z - d / 2), pw = w * sx, pd = d * sz;
    const rr = Math.min(r, Math.min(pw, pd) / 2);
    g.moveTo(px + rr, pz); g.arcTo(px + pw, pz, px + pw, pz + pd, rr);
    g.arcTo(px + pw, pz + pd, px, pz + pd, rr); g.arcTo(px, pz + pd, px, pz, rr);
    g.arcTo(px, pz, px + pw, pz, rr); g.closePath(); g.fill();
  };
  const path = (pts, width, fill) => {
    g.strokeStyle = fill; g.lineWidth = width * sx; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
  };

  // ---------- outer city ----------
  g.fillStyle = '#b9ae96'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = Math.random() > .5 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.05)';
    g.fillRect(Math.random() * S, Math.random() * S, 8 + Math.random() * 20, 8 + Math.random() * 20);
  }

  // ---------- streets ----------
  rect(0, 152, 420, 26, '#3a3d44');
  rect(-196, 40, 26, 300, '#3a3d44');
  g.strokeStyle = 'rgba(240,240,220,.6)'; g.lineWidth = Math.max(2, 3 * sx);
  g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(X(-210), Z(152)); g.lineTo(X(210), Z(152)); g.stroke();
  g.beginPath(); g.moveTo(X(-196), Z(-170)); g.lineTo(X(-196), Z(170)); g.stroke();
  g.setLineDash([]);
  rect(0, 136, 420, 7, '#d9d3c4');          // sidewalk

  // ---------- campus plot ----------
  rrect(0, 0, 340, 260, 22, '#cdc6b6');
  g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 1;
  for (let x = -170; x <= 170; x += 8) { g.beginPath(); g.moveTo(X(x), Z(-130)); g.lineTo(X(x), Z(130)); g.stroke(); }
  for (let z = -130; z <= 130; z += 8) { g.beginPath(); g.moveTo(X(-170), Z(z)); g.lineTo(X(170), Z(z)); g.stroke(); }

  // ---------- lawns under and around every building ----------
  const lawns = (plan.buildings || []).map((b) => ({ x: b.x, z: b.z, w: b.w + 16, d: b.d + 14 }));
  lawns.push({ x: -120, z: 88, w: 96, d: 58 }, { x: 112, z: -8, w: 96, d: 58 }, { x: 0, z: 40, w: 0, d: 0 });
  for (const l of lawns) {
    if (!l.w) continue;
    rrect(l.x, l.z, l.w, l.d, 10, '#6f9b52');
  }
  // grass noise
  for (let i = 0; i < 2200; i++) {
    const gx = X(-170) + Math.random() * (340 * sx);
    const gz = Z(-130) + Math.random() * (260 * sz);
    g.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)';
    g.fillRect(gx, gz, 6, 6);
  }

  // ---------- roads ----------
  const road = '#4b4f57';
  rect(0, 108, 58, 26, road);
  rect(0, 104, 22, 34, road);
  rect(-96, 58, 15, 96, road);
  rect(96, 58, 15, 96, road);
  rect(0, 8, 250, 13, road);
  rect(0, -34, 13, 74, road);
  g.strokeStyle = 'rgba(245,245,225,.45)'; g.lineWidth = Math.max(2, 2 * sx);
  g.setLineDash([16, 14]);
  g.beginPath(); g.moveTo(X(-125), Z(8)); g.lineTo(X(125), Z(8)); g.stroke();
  g.setLineDash([]);

  // ---------- walkways ----------
  const walk = '#ded7c6';
  path([[0, 108], [0, 60], [0, 30]], 9, walk);
  for (const b of (plan.buildings || [])) {
    const front = b.z + (b.d / 2) + 1;
    path([[b.x, front], [b.x, 0]], 7, walk);
  }
  path([[-130, 0], [130, 0]], 9, walk);
  path([[0, -30], [0, -100]], 7, walk);

  // ---------- plaza ----------
  g.fillStyle = '#e2dbc9';
  g.beginPath(); g.arc(X(0), Z(0), 46 * sx, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d3ccb8';
  g.beginPath(); g.arc(X(0), Z(0), 36 * sx, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = Math.max(2, 1.6 * sx);
  for (const r of [46, 40, 32, 22]) { g.beginPath(); g.arc(X(0), Z(0), r * sx, 0, Math.PI * 2); g.stroke(); }
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    g.beginPath(); g.moveTo(X(Math.cos(a) * 20), Z(Math.sin(a) * 20));
    g.lineTo(X(Math.cos(a) * 46), Z(Math.sin(a) * 46)); g.stroke();
  }

  // ---------- parking ----------
  rect(-108, 66, 64, 42, '#454952');
  g.strokeStyle = 'rgba(240,240,220,.55)'; g.lineWidth = Math.max(1.5, 1.3 * sx);
  for (let i = 0; i <= 9; i++) {
    const x = -138 + i * 7;
    g.beginPath(); g.moveTo(X(x), Z(48)); g.lineTo(X(x), Z(60)); g.stroke();
    g.beginPath(); g.moveTo(X(x), Z(72)); g.lineTo(X(x), Z(84)); g.stroke();
  }

  // ---------- sports pitch ----------
  rect(112, 78, 62, 36, '#4f8a45');
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = Math.max(1.5, 1.2 * sx);
  g.strokeRect(X(112 - 28), Z(78 - 16), 56 * sx, 32 * sz);
  g.beginPath(); g.moveTo(X(112), Z(78 - 16)); g.lineTo(X(112), Z(78 + 16)); g.stroke();
  g.beginPath(); g.arc(X(112), Z(78), 7 * sx, 0, Math.PI * 2); g.stroke();

  // ---------- gate threshold + crossing ----------
  rect(0, 126, 44, 12, '#5a5f68');
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 7; i++) g.fillRect(X(-9 + i * 3), Z(139), 1.6 * sx, 22 * sz);

  // ---------- soft vignette so the plot reads as a place ----------
  const vg = g.createRadialGradient(X(0), Z(0), 120 * sx, X(0), Z(0), 300 * sx);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,20,20,.20)');
  g.fillStyle = vg; g.fillRect(0, 0, S, S);

  return finish(c, { aniso: 8 });
}

// Painted sign board with Arabic + Latin text.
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
  gr.addColorStop(0, '#2a5c8f');
  gr.addColorStop(.45, '#7fb2d8');
  gr.addColorStop(.72, '#cfe4ef');
  gr.addColorStop(1, '#efe6d2');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = finish(c);
  cache.set('sky', t);
  return t;
}
