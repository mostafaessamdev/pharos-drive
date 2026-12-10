// Player character, cars, collectibles. Arcade feel, no physics engine.
import * as THREE from '../vendor/three.module.min.js';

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

const SKIN = 0xc98d63, HAIR = 0x201712, SHIRT = 0x2f6fa8, SHIRT2 = 0x2a608f, PANTS = 0x2b3242, SHOE = 0x14171c;

function shadowed(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return obj;
}

// A proper low-poly person: tapered torso, shaped head, two-segment arms and legs.
export function createPlayer() {
  const g = new THREE.Group();
  const mat = {
    skin: new THREE.MeshLambertMaterial({ color: SKIN }),
    hair: new THREE.MeshLambertMaterial({ color: HAIR }),
    shirt: new THREE.MeshLambertMaterial({ color: SHIRT }),
    shirt2: new THREE.MeshLambertMaterial({ color: SHIRT2 }),
    pants: new THREE.MeshLambertMaterial({ color: PANTS }),
    shoe: new THREE.MeshLambertMaterial({ color: SHOE }),
    bag: new THREE.MeshLambertMaterial({ color: 0x8a3b3b }),
    eye: new THREE.MeshLambertMaterial({ color: 0x14161a }),
  };

  // pelvis + tapered torso
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), mat.pants);
  pelvis.position.y = 0.9; g.add(pelvis);

  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), mat.shirt2);
  waist.position.y = 1.09; g.add(waist);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.29), mat.shirt);
  chest.position.y = 1.36; g.add(chest);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.3), mat.shirt2);
  collar.position.y = 1.53; g.add(collar);

  // shoulders
  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 7, 5), mat.shirt);
    sh.position.set(sx * 0.25, 1.48, 0); g.add(sh);
  }

  // neck + head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 6), mat.skin);
  neck.position.y = 1.6; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), mat.skin);
  head.scale.set(0.95, 1.08, 0.95); head.position.y = 1.78; g.add(head);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.2), mat.skin);
  jaw.position.set(0, 1.68, 0.02); g.add(jaw);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.182, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat.hair);
  hair.scale.set(0.98, 1.05, 0.98); hair.position.y = 1.79; g.add(hair);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.02), mat.eye);
    eye.position.set(sx * 0.062, 1.79, 0.163); g.add(eye);
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.05), mat.skin);
    ear.position.set(sx * 0.168, 1.77, 0); g.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.05), mat.skin);
  nose.position.set(0, 1.75, 0.175); g.add(nose);

  // backpack
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), mat.bag);
  bag.position.set(0, 1.34, -0.21); g.add(bag);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.3), mat.bag);
  strap.position.set(0, 1.5, -0.02); g.add(strap);

  const limbs = {};
  // arms: shoulder pivot -> upper arm -> elbow pivot -> forearm + hand
  function arm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.29, 1.45, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.3, 0.12), mat.shirt);
    upper.position.y = -0.15; shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3; shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.27, 0.105), mat.skin);
    fore.position.y = -0.135; elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), mat.skin);
    hand.position.y = -0.31; elbow.add(hand);
    g.add(shoulder);
    return { shoulder, elbow };
  }
  // legs: hip pivot -> thigh -> knee pivot -> shin + shoe
  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.4, 0.17), mat.pants);
    thigh.position.y = -0.2; hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.4; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.38, 0.15), mat.pants);
    shin.position.y = -0.19; knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), mat.shoe);
    shoe.position.set(0, -0.4, 0.05); knee.add(shoe);
    g.add(hip);
    return { hip, knee };
  }
  const aL = arm(-1), aR = arm(1), lL = leg(-1), lR = leg(1);
  limbs.armL = aL.shoulder; limbs.elbowL = aL.elbow;
  limbs.armR = aR.shoulder; limbs.elbowR = aR.elbow;
  limbs.legL = lL.hip; limbs.kneeL = lL.knee;
  limbs.legR = lR.hip; limbs.kneeR = lR.knee;

  shadowed(g);
  g.userData.limbs = limbs;
  return g;
}

export class Player {
  constructor(scene, colliders) {
    this.mesh = createPlayer();
    scene.add(this.mesh);
    this.colliders = colliders;
    this.pos = new THREE.Vector3(-20, 0, 232);
    this.yaw = Math.PI;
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

    if (input.jump && this.y <= 0.001) this.vy = this.jumpBoost || 6.4;
    this.vy -= 20 * dt;
    this.y += this.vy * dt;
    if (this.y < 0) { this.y = 0; this.vy = 0; }

    const stride = this.speed / this.runSpeed;
    this.animPhase += dt * (4 + stride * 12) * (this.speed > 0.1 ? 1 : 0);
    const L = this.mesh.userData.limbs;
    const sw = Math.sin(this.animPhase) * (0.28 + stride * 0.85);

    if (this.y > 0.05) {
      L.legL.rotation.x = -0.62; L.kneeL.rotation.x = 0.85;
      L.legR.rotation.x = 0.3; L.kneeR.rotation.x = 0.25;
      L.armL.rotation.x = -1.5; L.elbowL.rotation.x = -0.5;
      L.armR.rotation.x = -1.5; L.elbowR.rotation.x = -0.5;
    } else {
      L.legL.rotation.x = sw; L.legR.rotation.x = -sw;
      L.kneeL.rotation.x = Math.max(0, -sw) * 1.1 + 0.05;
      L.kneeR.rotation.x = Math.max(0, sw) * 1.1 + 0.05;
      L.armL.rotation.x = -sw * 0.9; L.armR.rotation.x = sw * 0.9;
      L.elbowL.rotation.x = -0.35 - Math.max(0, -sw) * 0.5;
      L.elbowR.rotation.x = -0.35 - Math.max(0, sw) * 0.5;
    }
    L.armL.rotation.z = 0.09; L.armR.rotation.z = -0.09;

    this.mesh.position.set(this.pos.x, this.y, this.pos.z);
    this.mesh.rotation.y = this.yaw;
    // slight body lean while running
    this.mesh.rotation.x = -stride * 0.07;
  }
}

const CAR_COLORS = [0xc62f2f, 0x2a5fae, 0xe6e8ea, 0x2b2d33, 0xd39a22, 0x2a8f63];

export class Car {
  constructor(scene, colliders, { x, z, rot = 0, color = CAR_COLORS[0], drivable = true } = {}) {
    this.colliders = colliders;
    this.drivable = drivable;
    this.group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x181c22 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x7fb0cc, transparent: true, opacity: 0.62 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x9aa3ad });

    // lower body, sills, hood and boot give the silhouette more than one slab
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 4.34), darkMat);
    lower.position.y = 0.42; this.group.add(lower);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.44, 4.3), bodyMat);
    body.position.y = 0.78; this.group.add(body);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 1.3), bodyMat);
    hood.position.set(0, 1.02, 1.42); this.group.add(hood);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.18, 0.95), bodyMat);
    boot.position.set(0, 1.03, -1.55); this.group.add(boot);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 2.0), bodyMat);
    cabin.position.set(0, 1.26, -0.1); this.group.add(cabin);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 1.92), glassMat);
    wind.position.set(0, 1.3, -0.1); this.group.add(wind);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 1.5), bodyMat);
    roof.position.set(0, 1.55, -0.2); this.group.add(roof);
    // side mirrors + bumpers
    for (const sx of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.1), darkMat);
      mirror.position.set(sx * 0.94, 1.22, 0.72); this.group.add(mirror);
    }
    const front = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 0.16), trimMat);
    front.position.set(0, 0.58, 2.14); this.group.add(front);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 0.16), trimMat);
    rear.position.set(0, 0.58, -2.14); this.group.add(rear);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4cc });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xd83636 });
    for (const sx of [-0.62, 0.62]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 0.08), headMat);
      h.position.set(sx, 0.82, 2.16); this.group.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.17, 0.08), tailMat);
      t.position.set(sx, 0.82, -2.16); this.group.add(t);
    }

    this.wheels = [];
    const tyre = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
    tyre.rotateZ(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8);
    hub.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.98, 1.42], [0.98, 1.42], [-0.98, -1.42], [0.98, -1.42]]) {
      const w = new THREE.Mesh(tyre, darkMat);
      w.position.set(wx, 0.42, wz);
      const hb = new THREE.Mesh(hub, trimMat);
      hb.position.set(wx + (wx > 0 ? 0.02 : -0.02), 0.42, wz);
      this.group.add(w, hb);
      this.wheels.push({ mesh: w, front: wz > 0 });
    }

    shadowed(this.group);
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
  }

  get forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get doorPoint() {
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return this.pos.clone().addScaledVector(side, 1.9);
  }

  update(dt, input) {
    const throttle = input.throttle || 0;
    const steerIn = input.steer || 0;

    if (input.brake) {
      this.speed *= Math.max(0, 1 - dt * 3.2);
    } else if (throttle !== 0) {
      const accel = throttle > 0 ? 11 : 8;
      this.speed += throttle * accel * dt;
    } else {
      this.speed *= Math.max(0, 1 - dt * 0.9);
    }
    this.speed = Math.max(-this.maxReverse, Math.min(this.maxSpeed, this.speed));
    if (Math.abs(this.speed) < 0.05) this.speed = 0;

    const grip = 1 - Math.min(0.55, Math.abs(this.speed) / this.maxSpeed * 0.55);
    const targetSteer = steerIn * 0.62 * grip;
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 8);
    if (Math.abs(this.speed) > 0.2) this.yaw -= this.steer * this.speed * dt * 0.55;

    const f = this.forward;
    this.pos.addScaledVector(f, this.speed * dt);
    if (resolveCircle(this.pos, this.radius, this.colliders)) this.speed *= 0.35;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.yaw;

    const spin = this.speed * dt * 2.2;
    for (const w of this.wheels) {
      w.mesh.rotation.x += spin;
      if (w.front) w.mesh.rotation.y = -this.steer * 0.9;
    }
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
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 1.6; g.add(beam);
  g.position.set(x, 0, z);
  scene.add(g);
  return { group: g, core, ring, x, z, taken: false };
}
