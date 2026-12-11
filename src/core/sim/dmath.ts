// Deterministik matematika. Math.sin / Math.cos natijasi JS dvigateliga qarab
// oxirgi bitlarda farq qilishi mumkin, shuning uchun simulyatsiya ichida faqat
// shu funksiyalar ishlatiladi (ular + − × ÷ va Math.floor/Math.sqrt'dan iborat —
// bu amallar IEEE 754 bo'yicha hamma joyda bir xil natija beradi).

export const PI = 3.141592653589793;
export const TWO_PI = 6.283185307179586;
export const HALF_PI = 1.5707963267948966;
export const DEG = PI / 180;

export function dsin(x: number): number {
  const k = Math.floor((x + PI) / TWO_PI);
  x = x - k * TWO_PI;
  if (x > HALF_PI) x = PI - x;
  else if (x < -HALF_PI) x = -PI - x;
  const x2 = x * x;
  return (
    x *
    (1 -
      (x2 / 6) *
        (1 - (x2 / 20) * (1 - (x2 / 42) * (1 - (x2 / 72) * (1 - (x2 / 110) * (1 - (x2 / 156) * (1 - x2 / 210)))))))
  );
}

export function dcos(x: number): number {
  return dsin(x + HALF_PI);
}

export type Vec3 = { x: number; y: number; z: number };
export type Quat = { x: number; y: number; z: number; w: number };

/** Y o'qi atrofida burchakka burish kvaternioni. Oldinga yo'nalish: (cos a, 0, -sin a). */
export function quatYaw(angle: number): Quat {
  return { x: 0, y: dsin(angle / 2), z: 0, w: dcos(angle / 2) };
}

/** v vektorni q kvaternion bilan burish */
export function rotate(q: Quat, vx: number, vy: number, vz: number, out: Vec3): Vec3 {
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (q.y * vz - q.z * vy);
  const ty = 2 * (q.z * vx - q.x * vz);
  const tz = 2 * (q.x * vy - q.y * vx);
  // v' = v + w * t + cross(q.xyz, t)
  out.x = vx + q.w * tx + (q.y * tz - q.z * ty);
  out.y = vy + q.w * ty + (q.z * tx - q.x * tz);
  out.z = vz + q.w * tz + (q.x * ty - q.y * tx);
  return out;
}
