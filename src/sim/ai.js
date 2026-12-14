import { sample, clamp, length, mod, mix } from '../world/track.js'
import { autos } from '../cars/specs.js'
export function distance(a, b) {
  return mod(b.s - a.s + length * 0.5, length) - length * 0.5
}
function plan(a, cars, wet, pace) {
  const spec = autos[a.id],
    skill = a.skill
  let target = (spec.top / 3.6) * (0.91 + 0.06 * skill),
    corner = 0,
    entry = 0
  const grip = spec.grip * (1 - 0.265 * wet)
  const cornering = (13.2 + 5 * skill) * grip,
    brake = (10 + 4 * skill) * grip
  // Backwards braking envelope over the next 220 m, including the driver's reaction time.
  for (let d = 0; d < 220; d += 5) {
    const k = sample(a.s + d).k
    if (d < 22) corner += k / 5
    else if (d < 67) entry += k / 9
    target = Math.min(
      target,
      Math.sqrt(cornering / (Math.abs(k) + 0.0001) + Math.max(0, d - a.v * 0.14) * 2 * brake),
    )
  }
  target *= pace
  const ideal = clamp(350 * corner - 166 * entry, -4.65, 4.65) + a.lane * 0.62
  let best = Infinity,
    choice = ideal
  // Compare passing lanes at several future instants. Penalize switching mid-pass.
  const traffic = []
  for (let b of cars) {
    if (a === b || b.finish) continue
    let gap = distance(a, b)
    if (gap < -17 || gap > 66) continue
    traffic.push({ b, gap })
  }
  for (let x of [ideal, a.goal ?? a.x, -5.7, -2.85, 0, 2.85, 5.7]) {
    let cost = (x - ideal) ** 2 * 0.31 + (x - a.x) ** 2 * 0.12 + Math.abs(x - (a.goal ?? a.x)) * 0.53
    for (let { b, gap } of traffic) {
      for (let h of [0.26, 0.64, 1.13]) {
        let z = gap + (b.v - a.v) * h
        const px = mix(a.x, x, Math.min(1, h * 1.36)),
          other = clamp(b.x + b.dx * h * 0.5, -8, 8)
        if (z < -5 || z > 19) continue
        cost +=
          Math.max(0, 3.05 - Math.abs(other - px)) ** 2 *
          (z < 6 ? 42 : Math.max(0, 18 - z) * (b.v < a.v + 2 ? 0.75 : 0.2))
      }
    }
    if (cost < best) {
      best = cost
      choice = x
    }
  }
  a.goal = clamp(choice, -6.5, 6.5)
  for (let { b, gap } of traffic) {
    if (gap <= 0 || Math.abs(a.x - b.x) > 2.4) continue
    const clearance = gap - 4.9 - a.v * 0.047
    if (clearance < Math.max(2.4, (a.v - b.v) * 0.84))
      target = Math.min(target, Math.max(0, b.v + clearance * 1.35))
  }
  a.target = target
}
function freeRear(a, cars) {
  return !cars.some(
    (b) =>
      b !== a && !b.finish && Math.abs(a.x - b.x) < 2.78 && distance(a, b) < 0 && distance(a, b) > -11,
  )
}
export function pilot(a, cars, wet, dt, level = 1) {
  const pace = [0.796, 0.916, 1.016][level]
  // With no room to turn, back out only after checking for approaching traffic.
  if (a.backOut > 0) {
    const clear = freeRear(a, cars)
    a.backOut = clear ? Math.max(0, a.backOut - dt) : 0
    a.ax = a.backOut > 0.42 ? -4.1 : 12
    a.v = clear ? clamp(a.v + dt * a.ax, -4, 0) : 0
    a.brake = a.ax > 0
    a.dx = a.yaw = a.turn = a.ay = 0
    a.slip = false
    a.untilPlan = 0
    return
  }
  const blocked =
    a.v < 0.46 &&
    cars.some(
      (b) =>
        b !== a &&
        !b.finish &&
        Math.abs(a.x - b.x) < 2.35 &&
        distance(a, b) > 0 &&
        distance(a, b) < 6.7,
    )
  a.blocked = blocked ? (a.blocked || 0) + dt : 0
  if (a.blocked > 0.65 && freeRear(a, cars)) {
    a.backOut = 1.68
    a.blocked = 0
  }
  a.untilPlan = (a.untilPlan ?? 0) - dt
  if (a.untilPlan <= 0) {
    plan(a, cars, wet, pace)
    a.untilPlan = 0.081 + (1 - a.skill) * 0.065
  }
  const spec = autos[a.id],
    k = sample(a.s).k
  const push = pace * spec.acc * (0.76 + 0.18 * a.skill) * (1 - (0.78 * a.v) / (spec.top / 3.6))
  a.ax = a.airborne ? 0 : clamp((a.target - a.v) * 2.65, -spec.brake * (1 - 0.21 * wet), push)
  a.v = Math.max(0, a.v + a.ax * dt)
  const lateral = clamp((a.goal - a.x) * 9 - a.dx * 5.4, -12, 12) * (1 - 0.24 * wet)
  a.ay = k * a.v * a.v + lateral
  if (!a.airborne) a.dx += lateral * dt
  a.dx = clamp(a.dx, -Math.min(7, a.v * 0.53), Math.min(7, a.v * 0.53))
  a.x = clamp(a.x + a.dx * dt, -8.7, 8.7)
  a.yaw = Math.atan2(a.dx, a.v + 1)
  a.turn = clamp(Math.atan2(2.82 * a.ay, a.v * a.v + 30), -0.48, 0.48)
  a.brake = a.ax < -2.5
  a.slip = Math.abs(a.ay) > 19 * spec.grip * (1 - 0.26 * wet) || a.ax < -15
}
