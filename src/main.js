// فاروس درايف — bootstrap, input, camera, missions.
import * as THREE from '../vendor/three.module.min.js';
import { buildCampus } from './world.js';
import { Player, Car, createCollectible } from './actors.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const bar = $('bar'), errBox = $('err');
const loading = $('loading'), start = $('start');
const missionEl = $('mission'), toastEl = $('toast'), hintEl = $('hint'), spdEl = $('spd'), modeEl = $('mode');
const btnUse = $('btnUse'), btnJump = $('btnJump'), btnBrake = $('btnBrake'), btnReset = $('btnReset');
const joyEl = $('joy'), knobEl = $('knob'), touchEl = $('touch');

const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const params = new URLSearchParams(location.search);

let renderer, scene, camera, clock;
let player, cars = [], items = [], world;
let state = 'loading';              // loading | menu | playing
let activeCar = null;
let camYaw = Math.PI, camPitch = 0.34, camDist = 8.2;
let dragging = false, lastPointer = null;
let missionIndex = 0, collected = 0;
let beacon;
let freeCam = null;

const keys = new Set();
const stick = { active: false, id: null, x: 0, y: 0, mag: 0 };
const input = { x: 0, z: 0, mag: 0, run: false, jump: false, brake: false };

function fail(msg) {
  errBox.textContent = msg;
  console.error(msg);
}
window.addEventListener('error', (e) => fail('خطأ: ' + (e.message || e)));

// ---------------------------------------------------------------- boot
function initRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.75 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'view';
  app.insertBefore(renderer.domElement, app.firstChild);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.12, 950);
  clock = new THREE.Clock();
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

const setBar = (pct) => { bar.style.width = pct + '%'; };

function build() {
  setBar(18);
  world = buildCampus(scene);
  setBar(55);
  player = new Player(scene, world.colliders);
  setBar(70);
  let i = 0;
  for (const s of world.carSpawns) {
    cars.push(new Car(scene, world.colliders, { x: s.x, z: s.z, rot: s.rot, color: [0xd93b3b, 0x2f6fd0, 0xe8e8ea, 0x2f2f35, 0xe0a92b, 0x2f9e6b][i++ % 6] }));
  }
  // a few parked (non-drivable) cars for life
  for (const [x, z, rot] of [[-120, 55, Math.PI / 2], [-88, 55, Math.PI / 2], [-120, 77, Math.PI / 2], [46, 96, 0]]) {
    cars.push(new Car(scene, world.colliders, { x, z, rot, color: 0x9aa3ad, drivable: false }));
  }
  setBar(85);
  for (const c of world.collectibles) items.push(createCollectible(scene, c));

  // objective beacon
  beacon = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.16, 6, 22),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; beacon.add(ring);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.6, 14, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  pillar.position.y = 7; beacon.add(pillar);
  beacon.userData.ring = ring;
  scene.add(beacon);
  setBar(100);
}

// ---------------------------------------------------------------- missions
const M = [
  { title: 'مهمة ١ — أول يوم', text: 'روح مكتبة الجامعة', at: 'library', r: 12 },
  { title: 'مهمة ٢ — عجلة', text: 'اركب أي عربية وروح الموقف', at: 'parking', r: 14, car: true },
  { title: 'مهمة ٣ — لمّ الحاجات', text: 'لمّ الـ٥ حاجات المنتشرة في الكامبس', collect: true },
  { title: 'مهمة ٤ — البوابة', text: 'روح البوابة الرئيسية', at: 'gate', r: 12 },
];

function currentTarget() {
  const m = M[missionIndex];
  if (!m) return null;
  if (m.collect) {
    const left = items.filter((it) => !it.taken);
    if (!left.length) return null;
    let best = left[0], bd = 1e9;
    for (const it of left) {
      const d = (it.x - player.pos.x) ** 2 + (it.z - player.pos.z) ** 2;
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  return world.landmarks[m.at];
}

function renderMission() {
  const m = M[missionIndex];
  if (!m) {
    missionEl.innerHTML = '<b>خلصت كل المهام 🎉</b><span class="sub">الكامبس كله ليك — امشي واركب عربيات براحتك</span>';
    beacon.visible = false;
    return;
  }
  const sub = m.collect ? `<span class="sub">${collected}/5 — ${m.text}</span>` : `<span class="sub">${m.text}</span>`;
  missionEl.innerHTML = `<b>${m.title}</b>${sub}`;
  beacon.visible = true;
}

function toast(msg, ms = 1900) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function advance() {
  missionIndex++;
  renderMission();
  if (missionIndex >= M.length) toast('مبروك! خلصت كل المهام 🎉', 3200);
  else toast('تمام! المهمة اللي بعدها ظهرت', 2200);
}

function checkMissions(dt) {
  const m = M[missionIndex];
  if (!m) return;
  if (m.collect) {
    for (const it of items) {
      if (it.taken) continue;
      const d = Math.hypot(it.x - player.pos.x, it.z - player.pos.z);
      if (d < 2.4) {
        it.taken = true; it.group.visible = false;
        collected++;
        toast(collected >= 5 ? 'جمعت الخمسة كلهم!' : `حاجة ${collected}/5 ✔`);
        renderMission();
        if (collected >= 5) advance();
      }
    }
    return;
  }
  const t = world.landmarks[m.at];
  const near = Math.hypot(t.x - player.pos.x, t.z - player.pos.z) < m.r;
  if (near && (!m.car || activeCar)) advance();
}

// ---------------------------------------------------------------- input
function setupInput() {
  // keyboard
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === 'e') toggleCar();
    if (k === 'r') resetPlayer();
    if (state === 'menu' && (k === 'enter' || k === ' ')) startGame();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  // touch joystick
  const radius = 52;
  const joyRect = () => joyEl.getBoundingClientRect();
  joyEl.addEventListener('pointerdown', (e) => {
    stick.active = true; stick.id = e.pointerId;
    joyEl.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  joyEl.addEventListener('pointermove', (e) => { if (stick.active && e.pointerId === stick.id) moveStick(e); });
  const endStick = (e) => {
    if (e.pointerId !== stick.id) return;
    stick.active = false; stick.x = 0; stick.y = 0; stick.mag = 0;
    knobEl.style.transform = 'translate(0,0)';
  };
  joyEl.addEventListener('pointerup', endStick);
  joyEl.addEventListener('pointercancel', endStick);
  function moveStick(e) {
    const r = joyRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    const max = radius;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    knobEl.style.transform = `translate(${dx}px,${dy}px)`;
    stick.x = dx / max; stick.y = dy / max;
    stick.mag = Math.min(1, Math.hypot(stick.x, stick.y));
  }

  // camera drag (anywhere on the canvas that is not the joystick/buttons)
  const view = renderer.domElement;
  view.addEventListener('pointerdown', (e) => { dragging = true; lastPointer = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  view.addEventListener('pointermove', (e) => {
    if (!dragging || !lastPointer || e.pointerId !== lastPointer.id) return;
    const dx = e.clientX - lastPointer.x, dy = e.clientY - lastPointer.y;
    lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    camYaw -= dx * 0.006;
    camPitch = Math.max(-0.05, Math.min(1.05, camPitch + dy * 0.004));
  });
  const endDrag = () => { dragging = false; lastPointer = null; };
  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);
  view.addEventListener('pointerleave', endDrag);
  view.addEventListener('wheel', (e) => {
    camDist = Math.max(4, Math.min(16, camDist + Math.sign(e.deltaY) * 0.8));
    e.preventDefault();
  }, { passive: false });

  // buttons
  btnUse.addEventListener('click', toggleCar);
  btnJump.addEventListener('click', () => { if (!activeCar) player.vy = 6.4; });
  const brakeDown = (e) => { e.preventDefault(); input.brake = true; btnBrake.classList.add('on'); };
  const brakeUp = () => { input.brake = false; btnBrake.classList.remove('on'); };
  btnBrake.addEventListener('pointerdown', brakeDown);
  btnBrake.addEventListener('pointerup', brakeUp);
  btnBrake.addEventListener('pointercancel', brakeUp);
  btnBrake.addEventListener('pointerleave', brakeUp);
  btnReset.addEventListener('click', resetPlayer);
  if (!isTouch) touchEl.style.display = 'none';
}

function readInput() {
  // movement from keyboard + stick, converted to world space using camera yaw
  let mx = 0, mz = 0, run = false;
  if (keys.has('w') || keys.has('arrowup')) mz += 1;
  if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (keys.has('shift')) run = true;
  const kMag = Math.hypot(mx, mz);
  if (kMag > 0) { mx /= kMag; mz /= kMag; }
  if (stick.mag > 0.08) { mx = stick.x; mz = -stick.y; run = stick.mag > 0.72; }
  const mag = Math.min(1, Math.hypot(mx, mz));

  const fwd = { x: Math.sin(camYaw), z: Math.cos(camYaw) };
  const right = { x: -Math.cos(camYaw), z: Math.sin(camYaw) };
  input.mx = mx; input.mz = mz;
  input.x = fwd.x * mz + right.x * mx;
  input.z = fwd.z * mz + right.z * mx;
  input.mag = mag;
  input.run = run;
  input.jump = keys.has(' ');
}

// ---------------------------------------------------------------- cars
function nearestCar() {
  let best = null, bd = 1e9;
  for (const c of cars) {
    if (!c.drivable) continue;
    const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = c; }
  }
  return { car: best, dist: bd };
}

function toggleCar() {
  if (state !== 'playing') return;
  if (activeCar) {
    const p = activeCar.doorPoint;
    activeCar = null;
    player.mesh.visible = true;
    player.placeAt(p.x, p.z);
    player.yaw = activeCar ? 0 : player.yaw;
    camDist = 8.2;
    btnUse.textContent = 'اركب';
    hint(' ');
    return;
  }
  const { car, dist } = nearestCar();
  if (!car || dist > 5.5) { toast('قرّب من عربية الأول', 1400); return; }
  activeCar = car;
  player.mesh.visible = false;
  camYaw = car.yaw;
  camDist = 15;
  camPitch = Math.max(camPitch, 0.3);
  btnUse.textContent = 'انزل';
  toast('ركبت! سوّق بالجويستيك', 1600);
}

function resetPlayer() {
  if (activeCar) { activeCar = null; player.mesh.visible = true; btnUse.textContent = 'اركب'; }
  player.placeAt(0, 104);
  player.yaw = Math.PI; camYaw = Math.PI; camDist = 8.2;
  toast('رجعناك للبوابة', 1200);
}

let hintTimer = null;
function hint(msg, ms = 2200) {
  if (!msg || !msg.trim()) { hintEl.classList.remove('show'); return; }
  hintEl.textContent = msg;
  hintEl.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.remove('show'), ms);
}

// ---------------------------------------------------------------- loop
function updateCamera(dt) {
  const focus = new THREE.Vector3();
  let dist = camDist;
  if (activeCar) {
    focus.copy(activeCar.pos).add(new THREE.Vector3(0, 2.4, 0));
    if (!dragging) {
      let d = activeCar.yaw - camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      camYaw += d * Math.min(1, dt * 2.6);
    }
    dist = camDist + Math.min(5, Math.abs(activeCar.speed) * 0.14);
  } else {
    focus.copy(player.pos).add(new THREE.Vector3(0, 1.55 + player.y, 0));
  }
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const dir = new THREE.Vector3(Math.sin(camYaw) * cp, sp, Math.cos(camYaw) * cp);
  const want = focus.clone().addScaledVector(dir, -dist);
  want.y = Math.max(1.2, want.y + 1.0);
  camera.position.lerp(want, 1 - Math.exp(-dt * 9));
  camera.lookAt(focus.x, focus.y + 0.2, focus.z);
}

function updateHUD() {
  const speed = activeCar ? Math.abs(activeCar.speed) * 3.6 : player.speed * 3.6;
  const s = Math.round(speed);
  if (s !== updateHUD._last) { spdEl.textContent = s; updateHUD._last = s; }
  const mode = activeCar ? 'عربية' : 'مشي';
  if (mode !== updateHUD._mode) { modeEl.textContent = mode; updateHUD._mode = mode; }
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, clock.getDelta());
  if (state !== 'playing') { if (renderer) renderer.render(scene, camera); return; }

  readInput();

  if (activeCar) {
    // camera-relative stick: up = throttle, left/right = steering
    const throttle = Math.abs(input.mz) > 0.08 ? input.mz : 0;
    const steer = Math.abs(input.mx) > 0.06 ? input.mx : 0;
    activeCar.update(dt, { throttle, steer, brake: input.brake });
    player.pos.copy(activeCar.pos);
  } else {
    player.update(dt, input);
  }

  // objectives
  const target = currentTarget();
  if (target) {
    beacon.position.set(target.x, 0, target.z);
    beacon.userData.ring.rotation.z += dt * 1.2;
    const d = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
    beacon.userData.ring.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.06);
    if (d < 60) hintEl.classList.remove('show');
  }
  checkMissions(dt);

  // near-car prompt
  if (!activeCar) {
    const { car, dist } = nearestCar();
    if (car && dist < 5.5) { btnUse.hidden = false; btnUse.textContent = 'اركب'; }
    else if (isTouch) btnUse.hidden = true;
  } else btnUse.hidden = false;

  // item spin
  for (const it of items) {
    if (it.taken) continue;
    it.core.rotation.y += dt * 1.6;
    it.ring.rotation.z += dt * 0.9;
    it.core.position.y = 1.5 + Math.sin(performance.now() * 0.002 + it.x) * 0.16;
  }

  if (world.sun) {
    const cx = player.pos.x, cz = player.pos.z;
    world.sun.position.set(cx + 55, 95, cz + 38);
    world.sun.target.position.set(cx, 0, cz);
    world.sun.target.updateMatrixWorld();
  }
  if (freeCam) { camera.position.set(freeCam[0], freeCam[1], freeCam[2]); camera.lookAt(freeCam[3], freeCam[4], freeCam[5]); }
  else updateCamera(dt);
  updateHUD();
  renderer.render(scene, camera);
}

function startGame() {
  state = 'playing';
  start.classList.add('hidden');
  loading.classList.add('hidden');
  renderMission();
  toast('يلا بينا! ابدأ بالمهمة الأولى', 2200);
  hint('جويستيك للحركة · اسحب بإيدك اليمين للكاميرا', 4200);
}

// ---------------------------------------------------------------- go
function main() {
  initRenderer();
  setupInput();
  // build after a frame so the loading screen paints first
  requestAnimationFrame(() => {
    try { build(); } catch (e) { fail('فشل تحميل الكامبس: ' + (e.message || e)); return; }
    loading.classList.add('hidden');
    start.classList.remove('hidden');
    $('play').addEventListener('click', startGame);
    if (params.get('play') === '1') startGame();
    tick();
  });
}

main();

// test hooks
window.__game = {
  get state() { return state; },
  get mission() { return missionIndex; },
  get collected() { return collected; },
  get inCar() { return !!activeCar; },
  pos: () => ({ x: player.pos.x, z: player.pos.z }),
  carPos: () => (activeCar ? { x: activeCar.pos.x, z: activeCar.pos.z, speed: activeCar.speed } : null),
  start: startGame,
  teleport: (x, z) => player.placeAt(x, z),
  enterNearestCar: toggleCar,
  teleportCar: (x, z) => { if (activeCar) { activeCar.pos.set(x, 0, z); activeCar.group.position.set(x, 0, z); } },
  nearCar: () => nearestCar().dist,
  setCam: (yaw, pitch) => { camYaw = yaw; camPitch = pitch; },
  freeCam: (a) => { freeCam = a; },
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, cars: cars.length, items: items.length }),
};
