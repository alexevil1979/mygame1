export interface CircleBody {
  x: number;
  z: number;
  r: number;
}

export interface RectBody {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export function circleIntersectsCircle(a: CircleBody, b: CircleBody): boolean {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const rr = a.r + b.r;
  return dx * dx + dz * dz <= rr * rr;
}

export function circleIntersectsRect(c: CircleBody, r: RectBody): boolean {
  const closestX = Math.max(r.x - r.halfW, Math.min(c.x, r.x + r.halfW));
  const closestZ = Math.max(r.z - r.halfD, Math.min(c.z, r.z + r.halfD));
  const dx = c.x - closestX;
  const dz = c.z - closestZ;
  return dx * dx + dz * dz <= c.r * c.r;
}

export function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
