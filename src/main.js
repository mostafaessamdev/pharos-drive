// فاروس درايف — bootstrap, input, camera, missions.
import * as THREE from '../vendor/three.module.min.js';
import { buildCampus, PLAN, CAMPUS } from './world.js';
import { preloadPhotos } from './textures.js';
import { Player, Car, createCollectible } from './actors.js';
import { Traffic, Crowd, makeLoop } from './city.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const bar = $('bar'), errBox = $('err');
const loading = $('loading'), start = $('start');
const missionEl = $('mission'), toastEl = $('toast'), hintEl = $('hint'), spdEl = $('spd'), modeEl = $('mode');
const btnUse = $('btnUse'), btnJump = $('btnJump'), btnBrake = $('btnBrake'), btnReset = $('btnReset');
const joyEl = $('joy'), knobEl = $('knob'), touchEl = $('touch');
const moneyEl = $('money'), wantedEl = $('wanted'), mapEl = $('map');

const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const params = new URLSearchParams(location.search);

let renderer, scene, camera, clock;
let player, cars = [], items = [], world;
let state = 'loading';              // loading | menu | playing
let activeCar = null;
const MIN_CAM_DIST = 3.4;
let camHold = 6;
let camYaw = 3.05, camPitch = 0.06, camDist = 8.2;
let dragging = false, lastPointer = null;
let missionIndex = 0, collected = 0;
let cash = 0, wanted = 0, wantedUntil = 0, lastBump = 0;
let traffic = null, crowd = null, crowd2 = null;
let beacon, fareMarker;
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.id = 'view';
  app.insertBefore(renderer.domElement, app.firstChild);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.55, 950);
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
  buildCamGrid(world.colliders);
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
  for (const c of world.collectibles) {
    const sp = freeSpot(c.x, c.z, 1.8);
    items.push(createCollectible(scene, { ...c, x: sp.x, z: sp.z }));
  }

  // moving city: traffic on the ring road, people on the pavements
  traffic = new Traffic(scene, makeLoop(world.roads.ring), 10, { lane: 3.6, speed: 12 });
  crowd = new Crowd(scene, world.roads.pavements.map(makeLoop), 30);
  // people crossing the plaza itself, in twos and threes, like the reference frames
  const plazaLoops = [
    makeLoop([{ x: -38, z: 236 }, { x: 34, z: 236 }, { x: 34, z: 168 }, { x: -38, z: 168 }]),
    makeLoop([{ x: -44, z: 210 }, { x: 40, z: 210 }, { x: 40, z: 186 }, { x: -44, z: 186 }]),
    makeLoop([{ x: -30, z: 160 }, { x: 28, z: 160 }, { x: 28, z: 232 }, { x: -30, z: 232 }]),
    makeLoop([{ x: -46, z: 226 }, { x: 44, z: 176 }, { x: 44, z: 172 }, { x: -46, z: 222 }]),
  ];
  crowd2 = new Crowd(scene, plazaLoops, 34);
  initMap();

  // taxi fare marker at the gate
  fareMarker = new THREE.Group();
  const fareRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.9 }));
  fareRing.rotation.x = Math.PI / 2; fareRing.position.y = 0.25; fareMarker.add(fareRing);
  const farePole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 6),
    new THREE.MeshLambertMaterial({ color: 0x2b3242 }));
  farePole.position.y = 1.2; fareMarker.add(farePole);
  const fareLamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0 }));
  fareLamp.position.y = 2.5; fareMarker.add(fareLamp);
  fareMarker.position.set(-8, 0, 240);
  scene.add(fareMarker);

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
  // Place the camera before the first frame: no fly-in from the world origin.
  snapCamera();
}

// ---------------------------------------------------------------- missions
// A chain of fourteen, then endless delivery work so the campus never runs dry.
const M = [
  { t: 'مهمة ١ — أول يوم', s: 'روح مكتبة الجامعة', at: 'library', r: 12 },
  { t: 'مهمة ٢ — عجلة', s: 'اركب أي عربية وروح الموقف', at: 'parking', r: 14, car: true },
  { t: 'مهمة ٣ — لمّ الحاجات', s: 'لمّ الـ٥ حاجات المنتشرة في الكامبس', collect: true },
  { t: 'مهمة ٤ — البوابة', s: 'روح البوابة الرئيسية', at: 'gate', r: 12 },
  { t: 'مهمة ٥ — توصيلة', s: 'خد الطلب من الكافيه ووصّله كلية الهندسة', from: 'cafe', at: 'engineering', r: 15 },
  { t: 'مهمة ٦ — بسرعة', s: 'روح الملاعب قبل ما الوقت يخلص', at: 'pitch', r: 16, limit: 55 },
  { t: 'مهمة ٧ — ركن غلط', s: 'لاقي الـ٣ عربيات الواقفة غلط', park: 3 },
  { t: 'مهمة ٨ — القاعات', s: 'روح قاعات الكليات وارجع للبوابة', tour: ['hall', 'gate'], r: 14 },
  { t: 'مهمة ٩ — صاحبك', s: 'خد صاحبك من البوابة ووصّله Student Hub', from: 'gate', at: 'club', r: 13, car: true },
  { t: 'مهمة ١٠ — الإدارة', s: 'روح مبنى الإدارة', at: 'admin', r: 14 },
  { t: 'مهمة ١١ — المول', s: 'روح مول Green Plaza', at: 'mall', r: 16 },
  { t: 'مهمة ١٢ — الكافيه', s: 'روح الكافيه وقعد شوية', at: 'cafe', r: 12 },
  { t: 'مهمة ١٣ — لفّة', s: 'لفّة: الملاعب ← الهندسة ← الساحة', tour: ['pitch', 'engineering', 'plaza'], r: 16 },
  { t: 'مهمة ١٤ — آخر مشوار', s: 'ارجع للبوابة الرئيسية', at: 'gate', r: 12 },
];

let missionStep = 0;        // index inside a tour
let visitedFrom = false;    // the pickup half of a delivery mission
let missionEnd = 0;         // deadline for timed missions
let parkTargets = [];       // cars to "find" in the parking mission
let parkFound = 0;
let job = null;             // endless delivery work after the chain
let jobsDone = 0;
let jobClock = 0;
let fareCool = 0;

const PLACE = {
  library: 'مكتبة الجامعة', engineering: 'كلية الهندسة', parking: 'الموقف', pitch: 'الملاعب',
  hall: 'قاعات الكليات', mall: 'المول', cafe: 'الكافيه', admin: 'مبنى الإدارة', club: 'Student Hub',
  gate: 'البوابة الرئيسية', plaza: 'الساحة', main: 'المبنى الرئيسي',
};

// Landmarks sit at building centres, which the player can never stand on.
// Map each target to the closest reachable spot just outside its footprint.
let rpCache = { t: null, p: null };
function reachPoint(t) {
  if (!t) return null;
  if (rpCache.t === t) return rpCache.p;
  let host = null, hd = 1e9;
  for (const c of world.colliders) {
    if (c.h !== undefined && c.h < 0.6) continue;
    const hx = c.w / 2, hz = c.d / 2;
    const dx = t.x - c.x, dz = t.z - c.z;
    if (Math.abs(dx) <= hx && Math.abs(dz) <= hz) {
      const pen = Math.min(hx - Math.abs(dx), hz - Math.abs(dz));
      if (pen < hd) { hd = pen; host = { c, dx, dz, hx, hz }; }
    }
  }
  let out = { x: t.x, z: t.z };
  if (host) {
    const { c, dx, dz, hx, hz } = host;
    const outX = hx - Math.abs(dx), outZ = hz - Math.abs(dz);
    if (outX <= outZ) out = { x: c.x + (dx >= 0 ? 1 : -1) * (hx + 3.2), z: t.z };
    else out = { x: t.x, z: c.z + (dz >= 0 ? 1 : -1) * (hz + 3.2) };
  }
  rpCache = { t, p: out };
  return out;
}

function currentTarget() {
  const m = M[missionIndex];
  if (!m) return job ? job.target : null;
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
  if (m.park) {
    const left = parkTargets.filter((c) => !c.found);
    if (!left.length) return null;
    let best = left[0], bd = 1e9;
    for (const c of left) {
      const d = (c.pos.x - player.pos.x) ** 2 + (c.pos.z - player.pos.z) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best.pos;
  }
  if (m.tour) {
    const key = m.tour[Math.min(missionStep, m.tour.length - 1)];
    return world.landmarks[key];
  }
  if (m.from && !visitedFrom) return world.landmarks[m.from];
  if (m.then && visitedFrom) return world.landmarks[m.then];
  return world.landmarks[m.at];
}

function targetName() {
  const m = M[missionIndex];
  if (!m) return job ? job.label : '';
  if (m.collect) return `حاجات ${collected}/5`;
  if (m.park) return `عربيات ${parkFound}/3`;
  if (m.tour) return PLACE[m.tour[Math.min(missionStep, m.tour.length - 1)]] || '';
  if (m.from && !visitedFrom) return PLACE[m.from] || '';
  if (m.then && visitedFrom) return PLACE[m.then] || '';
  return PLACE[m.at] || '';
}

function missionDistance() {
  const t = currentTarget();
  if (!t) return null;
  const r = reachPoint(t) || t;
  const p = activeCar ? activeCar.pos : player.pos;
  return Math.round(Math.hypot(r.x - p.x, r.z - p.z));
}

function renderMission() {
  const m = M[missionIndex];
  if (!m) {
    if (!job) {
      missionEl.innerHTML = '<b>وظايف حرة</b><span class="sub">استنى لحظة…</span>';
      beacon.visible = false;
      return;
    }
    missionEl.innerHTML = `<b>توصيلة #${jobsDone + 1}</b><span class="sub" id="msub">${job.label} · $${job.reward}</span>`;
    beacon.visible = true;
    return;
  }
  let sub = m.s;
  if (m.limit) sub += ` · ${Math.ceil((missionEnd - performance.now()) / 1000)} ث`;
  missionEl.innerHTML = `<b>${m.t}</b><span class="sub" id="msub">${sub}</span>`;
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
  missionStep = 0;
  visitedFrom = false;
  parkTargets = []; parkFound = 0;
  missionEnd = 0;
  addCash(250);
  renderMission();
  if (missionIndex >= M.length) { toast('خلصت الـ١٤ مهمة! من هنا شغل حر مستمر 🎉', 3200); startJob(); }
  else toast('تمام! المهمة اللي بعدها ظهرت', 2200);
}

function resetMission() {
  missionStep = 0;
  visitedFrom = false;
  parkTargets = []; parkFound = 0;
  missionEnd = 0;
  const m = M[missionIndex];
  if (m && m.limit) missionEnd = performance.now() + m.limit * 1000;
  renderMission();
}

// endless work once the chain is done: a timed delivery to a named building
function startJob() {
  const keys = Object.keys(world.landmarks).filter((k) => k !== 'plaza' && (!job || k !== job.key));
  const key = keys[(Math.random() * keys.length) | 0];
  const t = world.landmarks[key];
  const p = activeCar ? activeCar.pos : player.pos;
  const d = Math.hypot(t.x - p.x, t.z - p.z);
  job = {
    key, target: t,
    label: `روح ${PLACE[key] || key}`,
    limit: 24 + d / 7,
    end: performance.now() + (24 + d / 7) * 1000,
    reward: 120 + Math.round(d / 4),
  };
  jobClock = 0;
  renderMission();
}

function updateJob(dt) {
  if (!job) return;
  const left = (job.end - performance.now()) / 1000;
  if (left <= 0) {
    toast('خلص الوقت، وظيفة جديدة', 1700);
    startJob();
    return;
  }
  const p = activeCar ? activeCar.pos : player.pos;
  const d = Math.hypot(job.target.x - p.x, job.target.z - p.z);
  if (d < 15) {
    addCash(job.reward, 'توصيلة تمت');
    if (activeCar) addCash(40, 'بسرعة بالعربية');
    jobsDone++;
    job = null;
    renderMission();
    setTimeout(() => { if (!job && missionIndex >= M.length) startJob(); }, 1200);
    return;
  }
  jobClock += dt;
  if (jobClock > 0.25) {
    jobClock = 0;
    const el = document.getElementById('msub');
    if (el) el.textContent = `${job.label} · ${Math.ceil(left)} ث · $${job.reward}`;
  }
}

function checkMissions(dt) {
  const m = M[missionIndex];
  if (!m) { updateJob(dt); return; }
  if (m.limit) {
    if (!missionEnd) missionEnd = performance.now() + m.limit * 1000;
    if (performance.now() > missionEnd) {
      toast('خلص الوقت! جرّب المهمة تاني', 1800);
      resetMission();
      return;
    }
  }
  if (m.collect) {
    const cp = activeCar ? activeCar.pos : player.pos;
    for (const it of items) {
      if (it.taken) continue;
      const d = Math.hypot(it.x - cp.x, it.z - cp.z);
      if (d < (activeCar ? 3.4 : 2.4)) {
        it.taken = true; it.group.visible = false;
        collected++;
        addCash(50, collected >= 5 ? 'جمعت الخمسة كلهم!' : `حاجة ${collected}/5 ✔`);
        renderMission();
        if (collected >= 5) { advance(); respawnItems(); }
      }
    }
    return;
  }
  if (m.park) {
    if (!parkTargets.length) {
      const pool = cars.filter((c) => c.drivable);
      for (let i = 0; i < m.park && pool.length; i++) {
        const idx = (Math.random() * pool.length) | 0;
        const c = pool.splice(idx, 1)[0];
        c.found = false;
        parkTargets.push(c);
      }
    }
    const pp = activeCar ? activeCar.pos : player.pos;
    for (const c of parkTargets) {
      if (c.found) continue;
      if (Math.hypot(c.pos.x - pp.x, c.pos.z - pp.z) < 7) {
        c.found = true; parkFound++;
        addCash(60, `عربية ${parkFound}/3 ✔`);
        renderMission();
      }
    }
    if (parkFound >= parkTargets.length) advance();
    return;
  }
  const t = currentTarget();
  if (!t) return;
  const p = activeCar ? activeCar.pos : player.pos;
  const rp = reachPoint(t) || t;
  const near = Math.hypot(rp.x - p.x, rp.z - p.z) < (m.r || 14);
  if (!near) return;
  if (m.car && !activeCar) { hint('اركب عربية الأول 🚗'); return; }
  if (m.tour) {
    missionStep++;
    if (missionStep >= m.tour.length) { advance(); return; }
    addCash(60, 'نقطة عدّت ✔');
    renderMission();
    return;
  }
  if (m.from && !visitedFrom) { visitedFrom = true; addCash(40, 'وصلت، كمّل للهدف'); renderMission(); return; }
  advance();
}

// the five pickups come back somewhere new so collecting never runs out
function freeSpot(x, z, r) {
  for (let i = 0; i < 26; i++) {
    let ok = true;
    for (const c of world.colliders) {
      if (c.h !== undefined && c.h < 0.6) continue;
      if (Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r) { ok = false; break; }
    }
    if (ok) return { x, z };
    const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 12;
    x += Math.cos(a) * d; z += Math.sin(a) * d;
  }
  return { x, z };
}

function respawnItems() {
  const keys = Object.keys(world.landmarks).filter((k) => k !== 'plaza');
  items.forEach((it) => {
    const k = keys[(Math.random() * keys.length) | 0];
    const l = world.landmarks[k];
    const s = freeSpot(l.x + (Math.random() - 0.5) * 26, l.z + (Math.random() - 0.5) * 26, 1.6);
    it.x = s.x;
    it.z = s.z;
    it.group.position.set(it.x, 0, it.z);
    it.taken = false;
    it.group.visible = true;
  });
  collected = 0;
  setTimeout(() => { if (items.length) renderMission(); }, 1400);
}

// a taxi fare waiting at the gate: touch the marker to take the job
function updateFare(dt) {
  if (fareCool > 0) fareCool -= dt;
  if (!fareMarker) return;
  const p = activeCar ? activeCar.pos : player.pos;
  const d = Math.hypot(fareMarker.position.x - p.x, fareMarker.position.z - p.z);
  fareMarker.rotation.y += dt * 1.2;
  if (d < 5 && fareCool <= 0 && !job) {
    fareCool = 8;
    startJob();
    addCash(30, 'فير جاهز');
    toast('فير جديد من البوابة 🚕', 1800);
  }
}

// ---------------------------------------------------------------- shop
const SHOP = [
  { id: 'speed', name: 'ترقية سرعة', desc: 'الجري أسرع والعربيات أسرع', price: 400 },
  { id: 'car', name: 'عربية جديدة', desc: 'عربية سريعة مستنية في الساحة', price: 900 },
  { id: 'jump', name: 'نطة أعلى', desc: 'نطة أعلى للشخصية', price: 250 },
];
const bought = { speed: false, car: false, jump: false };

function renderShop() {
  const box = $('shopItems');
  if (!box) return;
  box.innerHTML = '';
  for (const it of SHOP) {
    const row = document.createElement('div');
    row.className = 'shopRow';
    const left = document.createElement('div');
    left.innerHTML = `<b>${it.name}</b><span>${it.desc}</span>`;
    const btn = document.createElement('button');
    const owned = bought[it.id];
    btn.textContent = owned ? 'تم' : `$${it.price}`;
    btn.disabled = owned || cash < it.price;
    btn.addEventListener('click', () => buy(it));
    row.appendChild(left); row.appendChild(btn);
    box.appendChild(row);
  }
  const msg = $('shopMsg');
  if (msg) msg.textContent = `فلوسك: $${cash.toLocaleString('en-US')}`;
}

function buy(it) {
  if (bought[it.id] || cash < it.price) return;
  cash -= it.price;
  moneyEl.textContent = '$' + cash.toLocaleString('en-US');
  bought[it.id] = true;
  if (it.id === 'speed') {
    player.walkSpeed += 0.8; player.runSpeed += 1.8;
    for (const c of cars) { c.maxSpeed += 4; c.accel = (c.accel || 13) + 2; }
    toast('السرعة زادت ⚡');
  } else if (it.id === 'jump') {
    player.vy = (player.vy || 0) + 2.2;
    player.jumpBoost = (player.jumpBoost || 6.4) + 2.2;
    toast('نطة أعلى 🦘');
  } else if (it.id === 'car') {
    const nc = new Car(scene, world.colliders, { x: 8, z: 210, rot: Math.PI, color: 0xd93b3b });
    nc.maxSpeed = 34; nc.accel = 17;
    cars.push(nc);
    toast('عربية جديدة في الساحة 🏎️');
  }
  renderShop();
}

function openShop() {
  if (state !== 'playing') return;
  renderShop();
  $('shop').classList.remove('hidden');
  state = 'shop';
}

function closeShop() {
  $('shop').classList.add('hidden');
  state = 'playing';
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
  const btnShop = $('btnShop');
  if (btnShop) btnShop.addEventListener('click', openShop);
  const shopClose = $('shopClose');
  if (shopClose) shopClose.addEventListener('click', closeShop);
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
    snapCamera();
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
  player.placeAt(12, 222);
  player.yaw = Math.PI; camYaw = 3.05; camPitch = 0.06; camDist = 8.2;
  camFocus.set(0, 0, 0);
  wanted = 0; renderWanted();
  snapCamera();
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
const camFocus = new THREE.Vector3();
const _want = new THREE.Vector3();

// coarse grid over the static colliders so the chase camera can pull in
// instead of ending up inside a building
let camGrid = null;
function buildCamGrid(colliders) {
  camGrid = new Map();
  for (const c of colliders) {
    const x0 = Math.floor((c.x - c.w / 2) / 24), x1 = Math.floor((c.x + c.w / 2) / 24);
    const z0 = Math.floor((c.z - c.d / 2) / 24), z1 = Math.floor((c.z + c.d / 2) / 24);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = ix + ',' + iz;
        let a = camGrid.get(k);
        if (!a) { a = []; camGrid.set(k, a); }
        a.push(c);
      }
    }
  }
}
// Only solid mass counts as an occluder. Thin posts, palm trunks, poles and
// planters must never shove the camera, so they are skipped here.
function camBlocked(px, py, pz) {
  if (!camGrid) return false;
  const list = camGrid.get(Math.floor(px / 24) + ',' + Math.floor(pz / 24));
  if (!list) return false;
  for (const c of list) {
    if ((c.w || 0) < 1.6 || (c.d || 0) < 1.6) continue;
    if (py < (c.h || 3) && Math.abs(px - c.x) < c.w / 2 && Math.abs(pz - c.z) < c.d / 2) return true;
  }
  return false;
}
const _dir = new THREE.Vector3();

function updateCamera(dt) {
  let dist = camDist;
  const target = new THREE.Vector3();
  if (activeCar) {
    const sp = activeCar.speed;
    target.copy(activeCar.pos).add(new THREE.Vector3(0, 2.35, 0))
      .addScaledVector(activeCar.forward, Math.min(7, Math.abs(sp) * 0.2));
    if (!dragging) {
      let d = activeCar.yaw - camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      camYaw += d * Math.min(1, dt * 3.1);
    }
    dist = camDist + Math.min(6, Math.abs(sp) * 0.17);
  } else {
    target.copy(player.pos).add(new THREE.Vector3(0, 1.5 + player.y, 0));
  }
  if (!camFocus.lengthSq()) camFocus.copy(target);
  if (camHold > 0) { camHold--; camFocus.copy(target); }
  else camFocus.lerp(target, 1 - Math.exp(-dt * 14));

  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  _dir.set(Math.sin(camYaw) * cp, sp, Math.cos(camYaw) * cp);
  _want.copy(camFocus).addScaledVector(_dir, -dist);
  _want.y = Math.max(1.3, _want.y + 1.0);
  let shrink = 1, blocked = false;
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    if (camBlocked(camFocus.x + (_want.x - camFocus.x) * t,
                   camFocus.y + (_want.y - camFocus.y) * t,
                   camFocus.z + (_want.z - camFocus.z) * t)) { shrink = Math.max(0, (i - 1) / 6); blocked = true; break; }
  }
  // Never let the pull-in reach the player's neck: hold a floor and lift the
  // camera up and over the obstruction instead.
  const floor = Math.min(1, MIN_CAM_DIST / Math.max(0.001, dist));
  if (blocked) {
    if (shrink < floor) {
      shrink = floor;
      _want.y += 2.6;
    }
    _want.lerpVectors(camFocus, _want, shrink);
  }
  if (camHold > 0) camera.position.copy(_want);
  else camera.position.lerp(_want, 1 - Math.exp(-dt * 10));
  camera.lookAt(camFocus.x, camFocus.y + 0.25, camFocus.z);

  const fov = activeCar ? 64 + Math.min(11, Math.abs(activeCar.speed) * 0.42) : 64;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }
}

function addCash(n, why) {
  cash += n;
  moneyEl.textContent = '$' + cash.toLocaleString('en-US');
  if (why) toast(why + ' +$' + n, 1600);
}

function heat(n) {
  wanted = Math.min(5, wanted + n);
  wantedUntil = performance.now() + 22000;
  renderWanted();
}

function renderWanted() {
  if (wanted <= 0) { wantedEl.classList.add('off'); wantedEl.textContent = ''; return; }
  wantedEl.classList.remove('off');
  wantedEl.textContent = '★'.repeat(wanted);
}

function updateWanted(dt) {
  const now = performance.now();
  if (wanted > 0 && now > wantedUntil) { wanted--; wantedUntil = now + 9000; renderWanted(); }
  if (now - lastBump < 1500) return;
  const p = activeCar ? activeCar.pos : player.pos;
  if (traffic && traffic.positions) {
    for (const c of traffic.positions) {
      if (!c) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < (activeCar ? 2.6 : 1.6)) {
        lastBump = now; heat(activeCar ? 2 : 1); toast('خبطت عربية! 🚨', 1500); break;
      }
    }
  }
  if (crowd && crowd.positions && !activeCar) {
    for (const c of crowd.positions) {
      if (!c) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 1.0) { lastBump = now; heat(1); toast('خدت بالك من الناس! 🚨', 1500); break; }
    }
  }
}

// ---------------------------------------------------------------- minimap
const MAP = { x0: -235, x1: 235, z0: -335, z1: 335 };
let mapCtx = null, mapStatic = null, mapAcc = 0;

function initMap() {
  const s = mapEl.width;
  mapCtx = mapEl.getContext('2d');
  mapStatic = document.createElement('canvas');
  mapStatic.width = s; mapStatic.height = s;
  const g = mapStatic.getContext('2d');
  const sx = s / (MAP.x1 - MAP.x0), sz = s / (MAP.z1 - MAP.z0);
  const X = (x) => (x - MAP.x0) * sx, Z = (z) => (z - MAP.z0) * sz;
  g.fillStyle = '#0d1a26'; g.fillRect(0, 0, s, s);
  // ring road
  g.strokeStyle = '#2c3745'; g.lineWidth = 26 * sx; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(X(-192), Z(-282)); g.lineTo(X(192), Z(-282)); g.lineTo(X(192), Z(278)); g.lineTo(X(-192), Z(278)); g.closePath(); g.stroke();
  // canal
  g.fillStyle = '#1b3a4d'; g.fillRect(0, Z(-330), s, 48 * sz);
  // campus boundary polygon
  const outline = (world && world.outline) || [];
  if (outline.length) {
    g.fillStyle = '#1d3527';
    g.beginPath();
    outline.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath(); g.fill();
    g.strokeStyle = '#57d38a'; g.lineWidth = 1.6; g.stroke();
  }
  // roads through the campus
  g.strokeStyle = '#3d4a58'; g.lineWidth = 8 * sx; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of ((world && world.roads) ? [world.roads.inner] : [])) {
    g.beginPath();
    r.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
  }
  // parking areas
  g.fillStyle = '#4a5a68';
  for (const p of (CAMPUS.parking || [])) g.fillRect(X(p.x - p.w / 2), Z(p.z - p.d / 2), p.w * sx, p.d * sz);
  // buildings
  for (const b of PLAN.buildings) {
    g.fillStyle = b.style === 'hall' ? '#6d8fb3' : '#456a8c';
    g.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), b.w * sx, b.d * sz);
  }
  // gate
  g.fillStyle = '#ffd166'; g.fillRect(X(-8), Z(248), 16 * sx, 6 * sz);
}

function drawMap(dt) {
  if (!mapCtx) return;
  mapAcc += dt;
  if (mapAcc < 0.08) return;
  mapAcc = 0;
  const s = mapEl.width;
  const sx = s / (MAP.x1 - MAP.x0), sz = s / (MAP.z1 - MAP.z0);
  const X = (x) => (x - MAP.x0) * sx, Z = (z) => (z - MAP.z0) * sz;
  mapCtx.clearRect(0, 0, s, s);
  mapCtx.drawImage(mapStatic, 0, 0);
  // traffic
  if (traffic && traffic.positions) {
    mapCtx.fillStyle = 'rgba(255,255,255,.45)';
    for (const c of traffic.positions) { if (c) mapCtx.fillRect(X(c.x) - 1.5, Z(c.z) - 1.5, 3, 3); }
  }
  const p = activeCar ? activeCar.pos : player.pos;
  const yaw = activeCar ? activeCar.yaw : player.yaw;
  // objective
  const t = currentTarget();
  if (t) {
    mapCtx.fillStyle = '#ffd166';
    mapCtx.beginPath();
    mapCtx.moveTo(X(t.x), Z(t.z) - 7); mapCtx.lineTo(X(t.x) + 6, Z(t.z));
    mapCtx.lineTo(X(t.x), Z(t.z) + 7); mapCtx.lineTo(X(t.x) - 6, Z(t.z));
    mapCtx.closePath(); mapCtx.fill();
    // arrow from the player toward it
    const a = Math.atan2(t.x - p.x, t.z - p.z);
    mapCtx.save();
    mapCtx.translate(X(p.x), Z(p.z)); mapCtx.rotate(-a + Math.PI);
    mapCtx.fillStyle = 'rgba(255,209,102,.9)';
    mapCtx.beginPath(); mapCtx.moveTo(0, -20); mapCtx.lineTo(5, -11); mapCtx.lineTo(-5, -11); mapCtx.closePath(); mapCtx.fill();
    mapCtx.restore();
  }
  // player
  mapCtx.save();
  mapCtx.translate(X(p.x), Z(p.z));
  mapCtx.rotate(-yaw + Math.PI);
  mapCtx.fillStyle = '#4cc9f0';
  mapCtx.beginPath(); mapCtx.moveTo(0, -8); mapCtx.lineTo(6, 7); mapCtx.lineTo(0, 3.5); mapCtx.lineTo(-6, 7);
  mapCtx.closePath(); mapCtx.fill();
  mapCtx.restore();
}

function updateCompass() {
  const t = currentTarget();
  const compass = $('compass'), needle = $('cneedle');
  if (!compass || !needle) return;
  if (!t) { compass.classList.add('off'); return; }
  compass.classList.remove('off');
  const p = activeCar ? activeCar.pos : player.pos;
  const rp = reachPoint(t) || t;
  const bearing = Math.atan2(rp.x - p.x, rp.z - p.z);
  let rel = bearing - camYaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  needle.style.transform = `rotate(${rel}rad)`;
  const el = document.getElementById('msub');
  const dist = Math.round(Math.hypot(rp.x - p.x, rp.z - p.z));
  if (el && state === 'playing') {
    const base = el.dataset.base || (el.dataset.base = el.textContent.replace(/ · \d+ م$/, ''));
    el.textContent = base + ` · ${dist} م`;
  }
}

function snapCamera() {
  const f = activeCar ? activeCar.pos : player.pos;
  const h = activeCar ? 2.35 : 1.5 + player.y;
  camFocus.set(f.x, h, f.z);
  camHold = 6;
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const d = Math.max(MIN_CAM_DIST, camDist);
  camera.position.set(
    camFocus.x - Math.sin(camYaw) * cp * d,
    Math.max(1.3, camFocus.y - sp * d + 1.0),
    camFocus.z - Math.cos(camYaw) * cp * d,
  );
  camera.lookAt(camFocus.x, camFocus.y + 0.25, camFocus.z);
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

  // moving city
  if (traffic) traffic.update(dt, player.pos);
  if (crowd) crowd.update(dt);
  if (crowd2) crowd2.update(dt);
  updateWanted(dt);

  // objectives
  const target = currentTarget();
  const reach = reachPoint(target);
  if (target) {
    beacon.position.set(reach.x, 0, reach.z);
    beacon.userData.ring.rotation.z += dt * 1.2;
    const d = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
    beacon.userData.ring.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.06);
    if (d < 60) hintEl.classList.remove('show');
  }
  checkMissions(dt);
  updateFare(dt);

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
    world.sun.position.set(cx + 60, 104, cz + 52);
    world.sun.target.position.set(cx, 0, cz);
    world.sun.target.updateMatrixWorld();
  }
  if (freeCam) { camera.position.set(freeCam[0], freeCam[1], freeCam[2]); camera.lookAt(freeCam[3], freeCam[4], freeCam[5]); }
  else updateCamera(dt);
  // flat sign boards must never fill the frame: hide the ones the camera is inside
  if (world && world.signs) {
    for (const sg of world.signs) {
      const ddx = sg.position.x - camera.position.x, ddy = sg.position.y - camera.position.y, ddz = sg.position.z - camera.position.z;
      const d = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
      const a = Math.min(1, Math.max(0, (d - 7) / 9));   // fade out instead of popping
      if (a >= 0.999) { if (sg.material.transparent) { sg.material.transparent = false; sg.material.opacity = 1; } sg.visible = true; }
      else { sg.material.transparent = true; sg.material.opacity = a; sg.visible = a > 0.02; }
    }
  }
  updateHUD();
  updateCompass();
  drawMap(dt);
  renderer.render(scene, camera);
}

function startGame() {
  state = 'playing';
  snapCamera();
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
  requestAnimationFrame(async () => {
    try { await preloadPhotos(); build(); } catch (e) { fail('فشل تحميل الكامبس: ' + (e.message || e)); return; }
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
  get cash() { return cash; },
  missionState: () => ({ index: missionIndex, step: missionStep, visitedFrom, target: currentTarget(), dist: missionDistance(), job: job && job.label, jobsDone }),
  openShop: () => openShop(),
  closeShop: () => closeShop(),
  buyItem: (id) => { const it = SHOP.find((x) => x.id === id); if (it) { cash += it.price; buy(it); } return { cash, bought: { ...bought } }; },
  addMoney: (n) => { cash += n; moneyEl.textContent = '$' + cash.toLocaleString('en-US'); return cash; },
  respawnItems: () => respawnItems(),
  jumpToCar: () => { const c = cars.find((x) => x.drivable); if (!c) return false; player.placeAt(c.pos.x + 2.0, c.pos.z); snapCamera(); toggleCar(); return !!activeCar; },
  reach: () => { const t = currentTarget(); return t ? reachPoint(t) : null; },
  mi: () => (M[missionIndex] ? JSON.parse(JSON.stringify(M[missionIndex])) : null),
  itemPos: () => items.filter((i) => !i.taken).map((i) => ({ x: i.x, z: i.z })),
  parkPos: () => parkTargets.filter((c) => !c.found).map((c) => ({ x: c.pos.x, z: c.pos.z })),
  forceCheck: () => { checkMissions(0.016); return missionIndex; },
  probe: () => ({ mi: missionIndex, t: currentTarget(), p: { x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1) }, r: M[missionIndex] && M[missionIndex].r, state }),
  get collected() { return collected; },
  get inCar() { return !!activeCar; },
  pos: () => ({ x: player.pos.x, z: player.pos.z }),
  carPos: () => (activeCar ? { x: activeCar.pos.x, z: activeCar.pos.z, speed: activeCar.speed } : null),
  start: startGame,
  teleport: (x, z) => { player.placeAt(x, z); snapCamera(); },
  enterNearestCar: toggleCar,
  teleportCar: (x, z) => { if (activeCar) { activeCar.pos.set(x, 0, z); activeCar.group.position.set(x, 0, z); } },
  nearCar: () => nearestCar().dist,
  setCam: (yaw, pitch) => { camYaw = yaw; camPitch = pitch; },
  freeCam: (a) => { freeCam = a; },
  raycast: (nx, ny) => {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hit = rc.intersectObjects(scene.children, true)[0];
    if (!hit) return null;
    let n = hit.object, chain = [];
    while (n && n !== scene) { chain.push(n.name || n.type); n = n.parent; }
    return { chain: chain.join(' < '), geo: hit.object.geometry && hit.object.geometry.type,
      mat: hit.object.material && hit.object.material.type,
      color: hit.object.material && hit.object.material.color && '#' + hit.object.material.color.getHexString(),
      point: [+hit.point.x.toFixed(1), +hit.point.y.toFixed(1), +hit.point.z.toFixed(1)],
      dist: +hit.distance.toFixed(1), side: hit.object.material && hit.object.material.side };
  },
  scene: () => scene,
  camera: () => camera,
  camDebug: () => ({ yaw: camYaw, pitch: camPitch, dist: camDist, focus: camFocus.toArray().map(v=>+v.toFixed(2)), cam: camera.position.toArray().map(v=>+v.toFixed(2)), state }),
  traffic: () => (traffic ? traffic.positions : []),
  crowd: () => (crowd ? crowd.positions : []),
  crowd2: () => (crowd2 ? crowd2.positions : []),
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, cars: cars.length, items: items.length }),
};
