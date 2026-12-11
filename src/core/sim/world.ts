// Bitta raundning fizik dunyosi (Rapier 3D, deterministik build).
// Koordinatalar: Y — yuqoriga, dohyo yuzasi y = 0, markazi (0, 0, 0).
// Robot korpusi: X — oldinga, Z — o'ngga.

import type RAPIER_NS from '@dimforge/rapier3d-deterministic-compat';
import type { ClassSpec } from '../catalog/types';
import { quatYaw, rotate, type Quat, type Vec3 } from './dmath';
import type { RobotPhys } from './model';
import { Prng } from './prng';
import { DT, TICK_HZ, type RobotSnapshot } from './types';

export type Rapier = typeof RAPIER_NS;
type RigidBody = RAPIER_NS.RigidBody;
type World = RAPIER_NS.World;

export interface Pose {
  x: number;
  z: number;
  /** Y o'qi atrofidagi burchak; oldinga yo'nalish = (cos yaw, 0, -sin yaw) */
  yaw: number;
}

const GROUP_STATIC = 0x0001;
const robotGroup = (i: number) => 1 << (i + 1);
const groups = (membership: number, filter: number) => ((membership << 16) | filter) >>> 0;

/** G'ildirak yerga tegib turibdi deb hisoblanadigan balandlik */
const GROUNDED_Y = 0.004;
/** Yon sirpanishni bir qadamda so'ndirish ulushi */
const LATERAL_GRIP = 0.6;

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** Maxsus qobiliyatlarning joriy ta'siri (ko'paytiruvchilar) */
export interface RobotFx {
  speed: number;
  force: number;
  grip: number;
  range: number;
  anchor: boolean;
  stealth: boolean;
  stun: boolean;
}

export const neutralFx = (): RobotFx => ({ speed: 1, force: 1, grip: 1, range: 1, anchor: false, stealth: false, stun: false });

export class RoundWorld {
  /** Har bir robot uchun joriy ta'sirlar (Match tomonidan yangilanadi) */
  readonly fx: [RobotFx, RobotFx] = [neutralFx(), neutralFx()];
  readonly world: World;
  readonly bodies: [RigidBody, RigidBody];
  readonly dohyoRadius: number;
  readonly border: number;
  readonly floorY: number;
  tick = 0;

  private readonly R: Rapier;
  private readonly phys: [RobotPhys, RobotPhys];
  private readonly noise: [Prng, Prng];
  private readonly distValues: [number[], number[]];
  private readonly lineValues: [boolean[], boolean[]];
  private readonly outTicks: [number, number] = [0, 0];
  private readonly ray: RAPIER_NS.Ray;
  private prevRel = 0;
  private impactCooldown = 0;

  // Vaqtinchalik obyektlar (har tikda xotira ajratmaslik uchun)
  private readonly tmp: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly fwd: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly impulse: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(R: Rapier, cls: ClassSpec, phys: [RobotPhys, RobotPhys], poses: [Pose, Pose], noiseSeeds: [number, number]) {
    this.R = R;
    this.phys = phys;
    this.dohyoRadius = cls.dohyoDiameterMm / 2000;
    this.border = cls.borderWidthMm / 1000;
    const dohyoH = cls.dohyoHeightMm / 1000;
    this.floorY = -dohyoH;
    this.noise = [new Prng(noiseSeeds[0]), new Prng(noiseSeeds[1])];
    this.distValues = [phys[0].dist.map((s) => s.max * 100), phys[1].dist.map((s) => s.max * 100)];
    this.lineValues = [phys[0].line.map(() => false), phys[1].line.map(() => false)];

    const world = new R.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.numSolverIterations = 8;
    // Robotlar kichik (5–20 sm): ruxsat etilgan kirishish masofasini shunga moslaymiz
    world.lengthUnit = cls.maxLengthMm / 1000;
    this.world = world;

    const staticGroups = groups(GROUP_STATIC, 0xffff);
    const ground = world.createRigidBody(R.RigidBodyDesc.fixed());
    world.createCollider(
      R.ColliderDesc.cylinder(dohyoH / 2, this.dohyoRadius)
        .setTranslation(0, -dohyoH / 2, 0)
        .setFriction(1)
        .setRestitution(0)
        .setCollisionGroups(staticGroups),
      ground,
    );
    world.createCollider(
      R.ColliderDesc.cuboid(6, 0.5, 6)
        .setTranslation(0, -dohyoH - 0.5, 0)
        .setFriction(0.8)
        .setRestitution(0)
        .setCollisionGroups(staticGroups),
      ground,
    );

    this.bodies = [this.createRobot(0, poses[0]), this.createRobot(1, poses[1])];
    this.ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  }

  private createRobot(i: number, pose: Pose): RigidBody {
    const R = this.R;
    const p = this.phys[i];
    const q = quatYaw(pose.yaw);
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(pose.x, 0.0005, pose.z)
        .setRotation(q)
        .setCanSleep(false)
        .setLinearDamping(0.05)
        .setAngularDamping(0.4)
        .setAdditionalMassProperties(
          p.mass,
          { x: p.com[0], y: p.com[1], z: p.com[2] },
          { x: p.inertia[0], y: p.inertia[1], z: p.inertia[2] },
          { x: 0, y: 0, z: 0, w: 1 },
        ),
    );
    const g = groups(robotGroup(i), 0xffff);
    const Min = R.CoefficientCombineRule.Min;
    const make = (desc: RAPIER_NS.ColliderDesc, friction: number) =>
      this.world.createCollider(
        desc.setDensity(0).setFriction(friction).setFrictionCombineRule(Min).setRestitution(0.02).setCollisionGroups(g),
        body,
      );

    make(R.ColliderDesc.cuboid(p.chassis.hx, p.chassis.hy, p.chassis.hz).setTranslation(0, p.chassis.cy, 0), 0.35);

    // G'ildiraklar: ishqalanishsiz silindrlar (tortish kuchini o'zimiz hisoblaymiz)
    const axisZ: Quat = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
    for (const w of p.wheels) {
      make(
        R.ColliderDesc.cylinder(p.wheelHalfWidth, p.wheelRadius).setTranslation(w.x, p.wheelRadius, w.z).setRotation(axisZ),
        0,
      );
    }

    if (p.blade) {
      const b = p.blade;
      const pts = new Float32Array([
        b.x0, 0, -b.hz,
        b.x0, 0, b.hz,
        b.x0, b.h, -b.hz,
        b.x0, b.h, b.hz,
        b.x0 + b.len, 0, -b.hz,
        b.x0 + b.len, 0, b.hz,
      ]);
      const hull = R.ColliderDesc.convexHull(pts);
      if (hull) make(hull, b.mu);
    }
    for (const s of p.skids) make(R.ColliderDesc.ball(s.r).setTranslation(s.x, s.y, 0), 0.2);
    return body;
  }

  /** Motor buyruqlari (-100..100) bo'yicha g'ildirak kuchlarini qo'llaydi va bir qadam oldinga suradi. */
  step(cmd: [number, number, number, number], motorsEnabled: boolean): void {
    for (let i = 0; i < 2; i++) {
      this.applyDrive(i, motorsEnabled ? cmd[i * 2] : 0, motorsEnabled ? cmd[i * 2 + 1] : 0);
    }
    this.world.step();
    this.tick++;

    for (let i = 0; i < 2; i++) {
      const t = this.bodies[i].translation();
      const out = t.x * t.x + t.z * t.z > this.dohyoRadius * this.dohyoRadius;
      this.outTicks[i] = out ? this.outTicks[i] + 1 : 0;
    }
  }

  private applyDrive(i: number, left: number, right: number): void {
    const body = this.bodies[i];
    const p = this.phys[i];
    const f = this.fx[i];
    if (f.stun || f.anchor) {
      left = 0;
      right = 0;
    }
    const stall = p.stallForce * f.force;
    const free = p.freeSpeed * f.speed;
    const t = body.translation();
    const q = body.rotation();

    // Ag'darilgan robot harakatlana olmaydi
    rotate(q, 0, 1, 0, this.tmp);
    if (this.tmp.y < 0.5) return;

    rotate(q, 1, 0, 0, this.fwd);
    const len = Math.sqrt(this.fwd.x * this.fwd.x + this.fwd.z * this.fwd.z);
    if (len < 1e-6) return;
    const fx = this.fwd.x / len;
    const fz = this.fwd.z / len;
    const sx = -fz;
    const sz = fx;

    const r2 = this.dohyoRadius * this.dohyoRadius;
    const mEff = p.mass / p.wheels.length;
    const maxDrive = stall * 1.25;

    for (const w of p.wheels) {
      rotate(q, w.x, 0, w.z, this.tmp);
      const px = t.x + this.tmp.x;
      const py = t.y + this.tmp.y;
      const pz = t.z + this.tmp.z;
      if (py > GROUNDED_Y || py < -0.01) continue;
      if (px * px + pz * pz > r2) continue;

      this.point.x = px;
      this.point.y = py;
      this.point.z = pz;
      const v = body.velocityAtPoint(this.point);
      const vl = v.x * fx + v.z * fz;
      const vs = v.x * sx + v.z * sz;

      // DC motor: kuch tezlik oshgan sari chiziqli kamayadi
      const u = (w.side < 0 ? left : right) / 100;
      let fd = stall * (u - vl / free);
      if (fd > maxDrive) fd = maxDrive;
      else if (fd < -maxDrive) fd = -maxDrive;
      // Bir qadamda maqsad tezlikdan oshib ketmaslik (sonli barqarorlik)
      const limit = Math.abs(u * free - vl) * mEff * TICK_HZ * 0.9;
      if (fd > limit) fd = limit;
      else if (fd < -limit) fd = -limit;

      // Yon sirpanishga qarshilik
      let fs = -vs * mEff * TICK_HZ * LATERAL_GRIP;

      // Ishqalanish doirasi: natijaviy kuch μ·N dan oshmaydi
      const cap = p.mu * w.normalN * f.grip;
      const mag = Math.sqrt(fd * fd + fs * fs);
      if (mag > cap && mag > 0) {
        const k = cap / mag;
        fd *= k;
        fs *= k;
      }

      this.impulse.x = (fx * fd + sx * fs) * DT;
      this.impulse.y = 0;
      this.impulse.z = (fz * fd + sz * fs) * DT;
      body.applyImpulseAtPoint(this.impulse, this.point, true);
    }

    // Magnitlar: po'lat dohyoga pastga tortadi
    if (p.magnetForce > 0) {
      rotate(q, p.magnetX, 0, 0, this.tmp);
      const px = t.x + this.tmp.x;
      const py = t.y + this.tmp.y;
      const pz = t.z + this.tmp.z;
      if (py < 0.008 && py > -0.01 && px * px + pz * pz < r2) {
        this.point.x = px;
        this.point.y = py;
        this.point.z = pz;
        this.impulse.x = 0;
        this.impulse.y = -p.magnetForce * DT;
        this.impulse.z = 0;
        body.applyImpulseAtPoint(this.impulse, this.point, true);
      }
    }
  }

  /** Sensor ko'rsatkichlarini yangilaydi. Masofa — sm, chiziq — true/false. */
  readSensors(i: number): { distance: number[]; line: boolean[] } {
    const body = this.bodies[i];
    const p = this.phys[i];
    const t = body.translation();
    const q = body.rotation();
    const dist = this.distValues[i];
    const rayGroups = groups(0xffff, robotGroup(1 - i));
    const boost = this.fx[i].range;
    const hidden = this.fx[1 - i].stealth;

    for (let k = 0; k < p.dist.length; k++) {
      const s = p.dist[k];
      if (this.tick % s.every !== 0) continue;
      rotate(q, s.x, s.y, s.z, this.tmp);
      this.ray.origin.x = t.x + this.tmp.x;
      this.ray.origin.y = t.y + this.tmp.y;
      this.ray.origin.z = t.z + this.tmp.z;
      let best = -1;
      for (const r of hidden ? [] : s.rays) {
        rotate(q, r.dx, 0, r.dz, this.tmp);
        this.ray.dir.x = this.tmp.x;
        this.ray.dir.y = this.tmp.y;
        this.ray.dir.z = this.tmp.z;
        const hit = this.world.castRay(this.ray, s.max * boost, true, undefined, rayGroups);
        if (hit && (best < 0 || hit.timeOfImpact < best)) best = hit.timeOfImpact;
      }
      let m = s.max;
      if (best >= 0) {
        m = best + this.noise[i].gauss() * s.noise;
        if (m < s.min) m = s.min;
        // Kuchaytirilgan masofada ko'rilgan raqib "chegarada ko'rindi" deb beriladi
        else if (m > s.max - 0.025) m = boost > 1 ? s.max - 0.025 : Math.min(m, s.max);
      }
      dist[k] = Math.round(m * 1000) / 10;
    }

    const line = this.lineValues[i];
    const inner = this.dohyoRadius - this.border;
    const inner2 = inner * inner;
    const outer2 = this.dohyoRadius * this.dohyoRadius;
    for (let k = 0; k < p.line.length; k++) {
      const s = p.line[k];
      rotate(q, s.x, 0, s.z, this.tmp);
      const px = t.x + this.tmp.x;
      const py = t.y + this.tmp.y;
      const pz = t.z + this.tmp.z;
      const d2 = px * px + pz * pz;
      line[k] = d2 >= inner2 && d2 <= outer2 && py < 0.02 && py > -0.01;
    }
    return { distance: dist, line };
  }

  /** Robot ringdan tashqariga chiqdimi: polga tegdi yoki markazi ring tashqarisida 0.5 s turdi. */
  isOut(i: number): boolean {
    if (this.outTicks[i] > TICK_HZ / 2) return true;
    const body = this.bodies[i];
    const b = this.phys[i].box;
    const t = body.translation();
    const q = body.rotation();
    const limit = this.floorY + 0.004;
    for (let c = 0; c < 8; c++) {
      rotate(q, c & 1 ? b.x1 : b.x0, c & 2 ? b.y1 : 0, c & 4 ? b.hz : -b.hz, this.tmp);
      if (t.y + this.tmp.y < limit) return true;
    }
    return false;
  }

  /** Ikki robot orasidagi bo'shliq (korpus chetlari orasida), metr */
  gap(): number {
    const a = this.bodies[0].translation();
    const b = this.bodies[1].translation();
    const d = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
    return d - this.phys[0].radius * 0.75 - this.phys[1].radius * 0.75;
  }

  /** Robotni dohyo markazi tomonga itaradi ("So'nggi imkoniyat") */
  kickToCenter(i: number): void {
    const body = this.bodies[i];
    const t = body.translation();
    const d = Math.sqrt(t.x * t.x + t.z * t.z);
    if (d < 1e-4) return;
    const v = 0.9 * (this.dohyoRadius / 0.385);
    const j = this.phys[i].mass * v;
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.applyImpulse({ x: (-t.x / d) * j, y: 0, z: (-t.z / d) * j }, true);
  }

  /** Dohyo markazigacha gorizontal masofa */
  centerDistance(i: number): number {
    const t = this.bodies[i].translation();
    return Math.sqrt(t.x * t.x + t.z * t.z);
  }

  /** Kuchli to'qnashuvni aniqlaydi (vizual effektlar uchun). Kuchini yoki 0 ni qaytaradi. */
  detectImpact(out: Vec3): number {
    const a = this.bodies[0];
    const b = this.bodies[1];
    const ta = a.translation();
    const tb = b.translation();
    const va = a.linvel();
    const vb = b.linvel();
    const dx = va.x - vb.x;
    const dz = va.z - vb.z;
    const rel = Math.sqrt(dx * dx + dz * dz);
    const px = ta.x - tb.x;
    const pz = ta.z - tb.z;
    const dist = Math.sqrt(px * px + pz * pz);
    const drop = this.prevRel - rel;
    this.prevRel = rel;
    if (this.impactCooldown > 0) {
      this.impactCooldown--;
      return 0;
    }
    const reach = this.phys[0].radius + this.phys[1].radius + 0.01;
    const threshold = 0.18 * (this.dohyoRadius / 0.385);
    if (dist < reach && drop > threshold) {
      this.impactCooldown = TICK_HZ / 4;
      out.x = (ta.x + tb.x) / 2;
      out.y = (ta.y + tb.y) / 2 + 0.02;
      out.z = (ta.z + tb.z) / 2;
      return drop / threshold;
    }
    return 0;
  }

  /** Holatni FNV-1a xeshiga qo'shadi */
  hashInto(h: number): number {
    for (let i = 0; i < 2; i++) {
      const b = this.bodies[i];
      const t = b.translation();
      const q = b.rotation();
      const v = b.linvel();
      const w = b.angvel();
      const vals = [t.x, t.y, t.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z];
      for (let k = 0; k < vals.length; k++) {
        f32[0] = vals[k];
        h = Math.imul(h ^ u32[0], 0x01000193) >>> 0;
      }
    }
    return h;
  }

  snapshotRobot(i: number, motors: [number, number]): RobotSnapshot {
    const b = this.bodies[i];
    const t = b.translation();
    const q = b.rotation();
    return {
      p: [t.x, t.y, t.z],
      q: [q.x, q.y, q.z, q.w],
      motors,
      distance: this.distValues[i].slice(),
      line: this.lineValues[i].slice(),
    };
  }

  free(): void {
    this.world.free();
  }
}
