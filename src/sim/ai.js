import { sample, clamp, length, mod } from '../world/track.js'
export function distance(a, b) {
  return mod(b.s - a.s + length * 0.5, length) - length * 0.5
}
export function pilot(a, cars, wet, dt) {
  let target = 75 + a.skill * 8,
    turn = 0
  for (let d = 0; d < 165; d += 8) {
    let k = sample(a.s + d).k
    if (d < 48) turn += k
    target = Math.min(target, Math.sqrt((14 + a.skill * 3) / (Math.abs(k) + 0.0004) + d * 26))
  }
  target *= 1 - 0.14 * wet
  let tx = clamp(turn * 44, -4, 4) + a.lane
  for (let b of cars) {
    if (a === b || b.finish) continue
    let d = distance(a, b)
    if (d >= -3 && d < 32 && Math.abs(b.x - a.x) < 3.15) {
      const side = b.x > 3 ? -1 : b.x < -3 ? 1 : a.x > b.x ? 1 : -1
      tx = b.x + side * 3.1
      if (d > 0 && d < 9 && Math.abs(b.x - a.x) < 2.13) target = Math.min(target, b.v * 0.93)
    }
  }
  a.ax = clamp((target - a.v) * 2, -19, (10 + a.skill * 2) * (1 - 0.006 * a.v))
  a.v = Math.max(0, a.v + a.ax * dt)
  a.dx += (clamp((clamp(tx, -6.5, 6.5) - a.x) * 2.1, -7, 7) - a.dx) * dt * 6
  a.x = clamp(a.x + a.dx * dt, -7.3, 7.3)
  a.yaw = Math.atan2(a.dx, a.v + 6)
  a.brake = a.ax < -3
  a.slip = Math.abs(sample(a.s).k) * a.v * a.v > 16 || a.ax < -10
}
