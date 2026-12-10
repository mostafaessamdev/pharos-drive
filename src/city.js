// Moving city life: traffic that drives itself along the ring road, and pedestrians
// walking looping paths. Everything is instanced so 10 cars and 14 people cost a
// handful of draw calls on a phone.
import * as THREE from '../vendor/three.module.min.js';

// A closed polyline you can ask for a position at any distance along it.
export function makeLoop(points) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 0.001;
    segs.push({ a, dx: dx / len, dz: dz / len, len, start: total });
    total += len;
  }
  return {
    total,
    at(s) {
      s = ((s % total) + total) % total;
      let seg = segs[segs.length - 1];
      for (let i = 0; i < segs.length; i++) {
        if (s < segs[i].start + segs[i].len) { seg = segs[i]; break; }
      }
      const t = s - seg.start;
      return {
        x: seg.a.x + seg.dx * t,
        z: seg.a.z + seg.dz * t,
        dx: seg.dx,
        dz: seg.dz,
        yaw: Math.atan2(seg.dx, seg.dz),
      };
    },
  };
}

const CAR_COLORS = [0xc62f2f, 0x2a5fae, 0xe8eaec, 0x2b2d33, 0xd39a22, 0x2a8f63, 0x8f3fb0, 0x1f8fa8];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

function setInst(mesh, i, x, y, z, ry, rx = 0) {
  _p.set(x, y, z);
  _e.set(rx, ry, 0, 'YXZ');
  _q.setFromEuler(_e);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(i, _m);
}

// ---------------------------------------------------------------- traffic
export class Traffic {
  constructor(scene, loop, count = 10, { lane = 3.4, speed = 11 } = {}) {
    this.loop = loop;
    this.lane = lane;
    this.cars = [];
    for (let i = 0; i < count; i++) {
      const cruise = speed * (0.6 + Math.random() * 0.5);
      this.cars.push({
        s: (loop.total / count) * i + Math.random() * 6,
        v: cruise,
        cruise,
        color: CAR_COLORS[i % CAR_COLORS.length],
      });
    }
    const bodyGeo = new THREE.BoxGeometry(1.92, 0.72, 4.2); bodyGeo.translate(0, 0.72, 0);
    const cabinGeo = new THREE.BoxGeometry(1.66, 0.56, 1.9); cabinGeo.translate(0, 1.34, -0.12);
    const wheelGeo = new THREE.BoxGeometry(0.34, 0.52, 0.7);

    this.body = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), count);
    this.cabin = new THREE.InstancedMesh(cabinGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), count);
    this.wheels = new THREE.InstancedMesh(wheelGeo, new THREE.MeshLambertMaterial({ color: 0x181c22 }), count * 4);
    this.body.castShadow = true;
    this.cabin.castShadow = true;
    const c = new THREE.Color();
    this.cars.forEach((car, i) => {
      c.setHex(car.color);
      this.body.setColorAt(i, c);
      c.multiplyScalar(0.82);
      this.cabin.setColorAt(i, c);
    });
    this.body.instanceColor.needsUpdate = true;
    this.cabin.instanceColor.needsUpdate = true;
    scene.add(this.body, this.cabin, this.wheels);
    this.update(0, null);
  }

  update(dt, playerPos) {
    const n = this.cars.length;
    this.positions = this.positions || [];
    for (let i = 0; i < n; i++) {
      const car = this.cars[i];
      const p = this.loop.at(car.s);
      // slow down for whoever is in the lane ahead
      let target = car.cruise;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const other = this.cars[j];
        let gap = other.s - car.s;
        gap = ((gap % this.loop.total) + this.loop.total) % this.loop.total;
        if (gap < 12) target = Math.min(target, Math.max(0, (gap - 6) * 1.6));
      }
      // and for the player standing in the road
      if (playerPos) {
        const rx = playerPos.x - p.x, rz = playerPos.z - p.z;
        const ahead = rx * p.dx + rz * p.dz;
        const side = Math.abs(rx * -p.dz + rz * p.dx);
        if (ahead > 0 && ahead < 13 && side < 3.4) target = Math.min(target, Math.max(0, (ahead - 5) * 2.2));
      }
      car.v += (target - car.v) * Math.min(1, dt * 2.4);
      car.s += car.v * dt;

      const q = this.loop.at(car.s);
      const rightX = -q.dz, rightZ = q.dx;
      const x = q.x + rightX * this.lane;
      const z = q.z + rightZ * this.lane;
      this.positions[i] = { x, z };
      setInst(this.body, i, x, 0, z, q.yaw);
      setInst(this.cabin, i, x, 0, z, q.yaw);
      const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw);
      const offs = [[-0.98, 1.42], [0.98, 1.42], [-0.98, -1.42], [0.98, -1.42]];
      for (let w = 0; w < 4; w++) {
        const ox = offs[w][0], oz = offs[w][1];
        setInst(this.wheels, i * 4 + w, x + ox * cs + oz * sn, 0.4, z - ox * sn + oz * cs, q.yaw);
      }
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.cabin.instanceMatrix.needsUpdate = true;
    this.wheels.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- pedestrians
const SHIRTS = [0x2f6fa8, 0xb03a3a, 0x3a8f5a, 0xd9a531, 0x7a4fb0, 0xd9d9de, 0x2b3242];

export class Crowd {
  constructor(scene, loops, count = 14) {
    this.people = [];
    this.loops = loops;
    for (let i = 0; i < count; i++) {
      const loop = loops[i % loops.length];
      this.people.push({
        loop,
        s: Math.random() * loop.total,
        v: 1.1 + Math.random() * 0.6,
        phase: Math.random() * 6.28,
        color: SHIRTS[i % SHIRTS.length],
      });
    }
    const torsoGeo = new THREE.BoxGeometry(0.46, 0.72, 0.28); torsoGeo.translate(0, 1.22, 0);
    const headGeo = new THREE.SphereGeometry(0.17, 8, 6); headGeo.translate(0, 1.74, 0);
    const legGeo = new THREE.BoxGeometry(0.16, 0.72, 0.18); legGeo.translate(0, -0.36, 0);
    const armGeo = new THREE.BoxGeometry(0.12, 0.62, 0.14); armGeo.translate(0, -0.31, 0);

    const n = count;
    this.torso = new THREE.InstancedMesh(torsoGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    this.head = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ color: 0xc98d63 }), n);
    this.legs = new THREE.InstancedMesh(legGeo, new THREE.MeshLambertMaterial({ color: 0x2b3242 }), n * 2);
    this.arms = new THREE.InstancedMesh(armGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n * 2);
    this.torso.castShadow = true;
    this.legs.castShadow = true;
    const c = new THREE.Color();
    this.people.forEach((p, i) => {
      c.setHex(p.color);
      this.torso.setColorAt(i, c);
      c.multiplyScalar(0.85);
      this.arms.setColorAt(i, c);
    });
    this.torso.instanceColor.needsUpdate = true;
    this.arms.instanceColor.needsUpdate = true;
    scene.add(this.torso, this.head, this.legs, this.arms);
    this.update(0);
  }

  update(dt) {
    this.positions = this.positions || [];
    this.people.forEach((p, i) => {
      p.s += p.v * dt;
      const q = p.loop.at(p.s);
      p.phase += dt * 5.2;
      const sw = Math.sin(p.phase) * 0.55;
      const x = q.x, z = q.z;
      this.positions[i] = { x, z };
      setInst(this.torso, i, x, 0, z, q.yaw);
      setInst(this.head, i, x, 0, z, q.yaw);
      const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw);
      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? -1 : 1;
        const swing = k === 0 ? sw : -sw;
        const ox = side * 0.11;
        setInst(this.legs, i * 2 + k, x + ox * cs, 0.86, z - ox * sn, q.yaw, swing);
        setInst(this.arms, i * 2 + k, x + side * 0.3 * cs, 1.5, z - side * 0.3 * sn, q.yaw, -swing * 0.8);
      }
    });
    this.torso.instanceMatrix.needsUpdate = true;
    this.head.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.arms.instanceMatrix.needsUpdate = true;
  }
}
