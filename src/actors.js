// Player character, cars, collectibles. Arcade feel, no physics engine.
import * as THREE from '../vendor/three.module.min.js';
import { blobShadowTexture } from './textures.js';

export function resolveCircle(pos, radius, colliders) {
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.h !== undefined && c.h < 0.6) continue;
    const hx = c.w / 2, hz = c.d / 2;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    if (Math.abs(dx) < hx + radius && Math.abs(dz) < hz + radius) {
      const px = hx + radius - Math.abs(dx);
      const pz = hz + radius - Math.abs(dz);
      if (px < pz) pos.x += (dx >= 0 ? 1 : -1) * px;
      else pos.z += (dz >= 0 ? 1 : -1) * pz;
      hit = true;
    }
  }
  return hit;
}

function blob(size, y = 0.02) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1;
  return m;
}

const SKIN = 0xd8a678, HAIR = 0x241a14;

export function createPlayer() {
  const g = new THREE.Group();
  const shirt = new THREE.MeshLambertMaterial({ color: 0x2f6fa8 });
  const pants = new THREE.MeshLambertMaterial({ color: 0x2b3242 });
  const skin = new THREE.MeshLambertMaterial({ color: SKIN });
  const shoe = new THREE.MeshLambertMaterial({ color: 0x15181d });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.32), shirt);
  torso.position.y = 1.16; g.add(torso);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.3), pants);
  hips.position.y = 0.82; g.add(hips);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), skin);
  neck.position.y = 1.52; g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.32), skin);
  head.position.y = 1.74; g.add(head);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.35), new THREE.MeshLambertMaterial({ color: HAIR }));
  hair.position.y = 1.92; g.add(hair);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), new THREE.MeshLambertMaterial({ color: 0x8c3b3b }));
  bag.position.set(0, 1.16, -0.24); g.add(bag);

  const limbs = {};
  function limb(x, y, len, w, mat, isLeg) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), mat);
    mesh.position.y = -len / 2; pivot.add(mesh);
    if (isLeg) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(w * 1.1, 0.12, w * 1.9), shoe);
      foot.position.set(0, -len + 0.02, 0.08); pivot.add(foot);
    }
    g.add(pivot);
    return pivot;
  }
  limbs.armL = limb(-0.36, 1.44, 0.58, 0.15, shirt, false);
  limbs.armR = limb(0.36, 1.44, 0.58, 0.15, shirt, false);
  limbs.legL = limb(-0.14, 0.82, 0.78, 0.18, pants, true);
  limbs.legR = limb(0.14, 0.82, 0.78, 0.18, pants, true);
  // hands
  for (const s of [-1, 1]) {
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), skin);
    hand.position.set(0, -0.6, 0);
    (s < 0 ? limbs.armL : limbs.armR).add(hand);
  }

  const shadow = blob(2.2); g.add(shadow);
  g.userData.limbs = limbs;
  g.userData.shadow = shadow;
  return g;
}

export class Player {
  constructor(scene, colliders) {
    this.mesh = createPlayer();
    scene.add(this.mesh);
    this.colliders = colliders;
    this.pos = new THREE.Vector3(0, 0, 104);
    this.yaw = Math.PI;             // facing the gate (south) initially -> looking into campus
    this.vy = 0; this.y = 0;
    this.speed = 0;
    this.radius = 0.45;
    this.walkSpeed = 4.4;
    this.runSpeed = 8.6;
    this.animPhase = 0;
    this.inCar = null;
    this.mesh.position.copy(this.pos);
  }
  placeAt(x, z) { this.pos.set(x, 0, z); this.y = 0; this.vy = 0; this.mesh.position.copy(this.pos); }

  update(dt, input) {
    // input: {x, z} in world space (already camera-relative), run: bool
    const wants = input.mag > 0.02;
    const target = wants ? (input.run ? this.runSpeed : this.walkSpeed) * Math.min(1, input.mag) : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * 9);
    if (this.speed < 0.02) this.speed = 0;

    if (wants) {
      const wantYaw = Math.atan2(input.x, input.z);
      let d = wantYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 12);
    }

    const step = this.speed * dt;
    this.pos.x += Math.sin(this.yaw) * step;
    this.pos.z += Math.cos(this.yaw) * step;
    resolveCircle(this.pos, this.radius, this.colliders);

    // jump
    if (input.jump && this.y <= 0.001) this.vy = 6.4;
    this.vy -= 20 * dt;
    this.y += this.vy * dt;
    if (this.y < 0) { this.y = 0; this.vy = 0; }

    // animation
    const stride = this.speed / this.runSpeed;
    this.animPhase += dt * (4 + stride * 12) * (this.speed > 0.1 ? 1 : 0);
    const sw = Math.sin(this.animPhase) * (0.25 + stride * 0.75);
    const L = this.mesh.userData.limbs;
    if (this.y > 0.05) {
      L.legL.rotation.x = -0.5; L.legR.rotation.x = 0.35;
      L.armL.rotation.x = -1.1; L.armR.rotation.x = -1.1;
    } else {
      L.legL.rotation.x = sw; L.legR.rotation.x = -sw;
      L.armL.rotation.x = -sw * 0.85; L.armR.rotation.x = sw * 0.85;
    }
    L.armL.rotation.z = 0.06; L.armR.rotation.z = -0.06;

    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.rotation.y = this.yaw;
    const sh = this.mesh.userData.shadow;
    sh.position.y = 0.02 - this.y;
    sh.material.opacity = Math.max(0.15, 0.9 - this.y * 0.4);
  }
}

const CAR_COLORS = [0xd93b3b, 0x2f6fd0, 0xe8e8ea, 0x2f2f35, 0xe0a92b, 0x2f9e6b];

export class Car {
  constructor(scene, colliders, { x, z, rot = 0, color = CAR_COLORS[0], drivable = true } = {}) {
    this.colliders = colliders;
    this.drivable = drivable;
    this.group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1f26 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x86b7cf, transparent: true, opacity: 0.75 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 4.3), bodyMat);
    body.position.y = 0.72; this.group.add(body);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.34, 4.36), darkMat);
    lower.position.y = 0.38; this.group.add(lower);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 2.1), bodyMat);
    cabin.position.set(0, 1.3, -0.16); this.group.add(cabin);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 1.9), glassMat);
    wind.position.set(0, 1.33, -0.16); this.group.add(wind);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.6), bodyMat);
    roof.position.set(0, 1.62, -0.2); this.group.add(roof);

    // lights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xd83a3a });
    for (const sx of [-0.62, 0.62]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), headMat);
      h.position.set(sx, 0.78, 2.16); this.group.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tailMat);
      t.position.set(sx, 0.78, -2.16); this.group.add(t);
    }

    // wheels
    this.wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.0, 1.45], [1.0, 1.45], [-1.0, -1.45], [1.0, -1.45]]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.42, wz);
      this.group.add(w);
      this.wheels.push({ mesh: w, front: wz > 0 });
    }

    const shadow = blob(5.4, 0.03); this.group.add(shadow);

    this.group.position.set(x, 0, z);
    this.group.rotation.y = rot;
    scene.add(this.group);

    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = rot;
    this.speed = 0;
    this.radius = 1.5;
    this.maxSpeed = 25;
    this.maxReverse = 8;
    this.steer = 0;
    this.braking = false;
  }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get doorPoint() {
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return this.pos.clone().addScaledVector(side, 1.9);
  }

  update(dt, input) {
    // input: {throttle -1..1, steer -1..1, brake bool}
    const throttle = input.throttle || 0;
    const steerIn = input.steer || 0;

    if (input.brake) {
      this.speed *= Math.max(0, 1 - dt * 3.2);
    } else if (throttle !== 0) {
      const accel = throttle > 0 ? 11 : 8;
      this.speed += throttle * accel * dt;
    } else {
      this.speed *= Math.max(0, 1 - dt * 0.9);   // engine braking
    }
    this.speed = Math.max(-this.maxReverse, Math.min(this.maxSpeed, this.speed));
    if (Math.abs(this.speed) < 0.05) this.speed = 0;

    // steering effectiveness drops at speed
    const grip = 1 - Math.min(0.55, Math.abs(this.speed) / this.maxSpeed * 0.55);
    const targetSteer = steerIn * 0.62 * grip;
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 8);
    // positive steer = turn right (screen right), and yaw grows counter-clockwise, so subtract
    if (Math.abs(this.speed) > 0.2) this.yaw -= this.steer * this.speed * dt * 0.55;

    const f = this.forward;
    this.pos.addScaledVector(f, this.speed * dt);
    const hit = resolveCircle(this.pos, this.radius, this.colliders);
    if (hit) this.speed *= 0.35;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.yaw;

    // wheels
    const spin = this.speed * dt * 2.2;
    for (const w of this.wheels) {
      w.mesh.rotation.x += spin;
      if (w.front) w.mesh.rotation.y = -this.steer * 0.9;
    }
    // body roll
    this.group.rotation.z = this.steer * Math.min(1, Math.abs(this.speed) / 18) * 0.06;
  }
}

export function createCollectible(scene, { x, z }) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0),
    new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x9a6b00 }));
  core.position.y = 1.5; g.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.8 }));
  ring.position.y = 1.5; ring.rotation.x = Math.PI / 2; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 3.2, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 1.6; g.add(beam);
  g.position.set(x, 0, z);
  scene.add(g);
  return { group: g, core, ring, x, z, taken: false };
}
