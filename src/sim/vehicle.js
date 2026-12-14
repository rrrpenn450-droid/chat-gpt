import { sample, clamp, curb, ramp, mix } from '../world/track.js'
import { autos } from '../cars/specs.js'

const approach = (x, target, d) => x + clamp(target - x, -d, d)
const { abs, sin, cos, atan2 } = Math

// A conservative speed profile for the assisted braking option. Preview the actual
// radius at our lateral offset. Limit acceleration instead of changing velocity.
function speedLimit(p, car, mu) {
  let squared = 1e6
  for (let d = 0; d <= 280; d += 4) {
    const k = sample(p.s + d).k
    const curve = Math.abs(k) / (1 - k * p.x)
    const corner = (mu * (15.9 + Math.min(1.8, p.v * 0.039))) / (curve + 0.00018)
    squared = Math.min(squared, corner + Math.max(0, d - p.v * 0.175) * car.brake * mu * 1.24)
  }
  return Math.sqrt(squared)
}
// Driver advisory only. Convert the sharpest relevant turn to an entry speed
// and compare stopping distance with remaining road, allowing for reaction time.
export function brakingHint(g) {
  const { v, s } = g.p
  if (v < 16 || !g.assist) return null
  const car = autos[g.id]
  const traction = car.grip * (1 - 0.28 * g.wet - 0.055 * g.fog - 0.089 * g.snow)
  let hint = null,
    worst = 0
  for (let d = 6; d <= 230; d += 4) {
    const k = sample(s + d).k
    const goal = Math.sqrt((16.7 * traction) / (abs(k) + 0.0001))
    if (goal >= v - 1.6) continue
    const deficit = (v * v - goal * goal) / (1.46 * car.brake * traction) + v * 0.39 - d
    if (deficit > worst) {
      hint = { direction: Math.sign(k), kph: Math.round(goal * 0.72) * 5 }
      worst = deficit
    }
  }
  return hint
}
export function chassis() {
  return {
    rate: 0,
    turn: 0,
    ay: 0,
    heave: 0,
    bank: 0,
    slope: 0,
    reverseHold: 0,
    airborne: false,
    wheelGround: [0, 0, 0, 0],
    compression: [0, 0, 0, 0],
    roadGrip: [1, 1, 1, 1],
  }
}

// Velocity is expressed in the tangent/normal frame of the track. Heading and
// angular velocity belong to the chassis. Front/rear contact patches are 2.82 m apart.
export function drive(g, dt) {
  const p = g.p,
    k = g.keys,
    a = autos[g.id],
    t = sample(p.s)
  const [, boost, down, ratio] = g.options.tune
  const keyAxis = Number(!!(k.KeyD || k.ArrowRight)) - Number(!!(k.KeyA || k.ArrowLeft))
  const steer = keyAxis || g.axis || 0
  const gas = k.KeyW || k.ArrowUp ? 1 : g.throttle || 0,
    stop = k.KeyS || k.ArrowDown ? 1 : g.pedal || 0
  const up = gas > 0.04,
    back = stop > 0.04
  const speed = abs(p.v),
    dir = p.v < 0 ? -1 : 1,
    forward = p.v >= 0
  if (back && !up && p.v === 0 && !k.Space) p.reverseHold += dt
  else if (!back || up) p.reverseHold = 0
  const reversing = back && !up && (p.v < 0 || p.reverseHold > 0.32)
  p.brake = (back && !reversing) || (up && !forward)
  g.gas = (up && !p.brake) || reversing
  g.boost = !!(
    (k.ShiftLeft || k.ShiftRight) &&
    g.nitro > (g.boost ? 0 : 0.1) &&
    up &&
    !p.brake &&
    !k.Space
  )
  g.nitro = clamp(g.nitro + dt * (g.boost ? -0.19 : 0.033), 0, 1)
  g.steer = approach(g.steer, steer, dt * (steer === 0 ? 7.7 : g.steer * steer < 0 ? 9.5 : 5.85))
  const top = (a.top / 3.6) * (1 + (ratio - 50) * 0.002 - (down - 50) * 0.001)
  const thrust =
    a.acc * (1 + (boost - 50) * 0.004 - (ratio - 50) * 0.003) * clamp(1 - (0.84 * speed) / top, 0.13, 1)
  const grip =
    a.grip *
    (1 - 0.28 * g.wet - 0.055 * g.fog - 0.089 * g.snow) *
    (1 + speed * speed * (0.00004 + down * 0.00000062))
  const gripF = (grip * (p.roadGrip[1] + p.roadGrip[3])) / 2,
    gripR = (grip * (p.roadGrip[0] + p.roadGrip[2])) / 2
  const gripAvg = (gripF + gripR) * 0.5
  p.gravel = p.roadGrip.includes(0.51)
  const sliding = k.Space && speed > 5
  const surface = a.grip * (1 - 0.28 * g.wet - 0.055 * g.fog - 0.089 * g.snow)
  const guide =
    g.assist &&
    g.cornerAssist &&
    speed > 13 &&
    forward &&
    !sliding &&
    !g.boost &&
    !p.brake &&
    !p.airborne
  if (guide && (p.nextGuide == null || p.nextGuide <= g.elapsed)) {
    p.vLimit = speedLimit(p, a, surface)
    p.nextGuide = g.elapsed + 0.047
  }
  if (!guide) p.nextGuide = null
  const extra = guide ? clamp((speed - p.vLimit) * 3.95, 0, a.brake * gripAvg * 0.82) : 0
  g.assistBrake = extra > 1.3
  const braking = p.brake ? a.brake * gripAvg * (forward ? stop : gas) : k.Space ? 11 : extra
  let motor = reversing
    ? -7.3 * stop
    : up && !p.brake
      ? (g.shift > 0 ? 0 : thrust * gas) + (g.boost ? 10 : 0)
      : 0
  if (guide && motor > 0) motor *= clamp((p.vLimit - speed) * 0.63, 0, 1)
  if (g.assistBrake) p.brake = true
  const traction = gripAvg * (a.drive === 'AWD' ? 19 : 16)
  const drag =
    (g.gas || p.brake ? 0.16 : 1.55) + speed * speed * 0.0003 + (p.gravel ? 2 + speed * 0.116 : 0)
  const old = p.v
  if (!p.airborne) {
    const dv = (clamp(motor, -traction, traction) - t.f.y * 9.81) * dt
    p.v = approach(p.v + dv, 0, (braking + drag) * dt)
    if ((p.brake || !g.gas) && speed < 0.13) p.v = 0
    if (p.v > top && !g.boost) p.v = approach(p.v, top, dt * 6.5)
    p.v = clamp(p.v, -13, top + 18)
  }
  p.ax = (p.v - old) / dt
  g.shift = Math.max(0, g.shift - dt)
  const gear = p.v < 0 || reversing ? 'R' : clamp(1 + Math.floor((speed / top) * 6.45), 1, 7)
  if (g.gear !== gear) {
    g.gear = gear
    g.shift = 0.103
    g.events.push('shift')
  }
  g.rpm = clamp(
    gear === 'R'
      ? 950 + speed * 400
      : (gear === 1 ? 950 : 4330) +
          (((speed / top) * 6.45) % 1) * (gear === 1 ? 7550 : 4210) +
          (g.gas ? 320 : 0),
    900,
    8780,
  )

  // Nonlinear slip saturation and friction circle, with longitudinal load transfer.
  const pathK = t.k / (1 - t.k * p.x),
    frameRate = pathK * p.v
  const slip = atan2(p.dx * cos(p.yaw) - p.v * sin(p.yaw), Math.max(speed, 3))
  const angleLimit = (g.id === 3 ? 0.74 : 0.56) / (1 + speed * speed * 0.0055) + 0.028
  const assist = g.assist && forward && !sliding
  // Smooth the first part of a keypress and respond faster when countersteering.
  const axis = g.steer * (0.57 + 0.43 * abs(g.steer)) * g.sensitivity
  let demand = axis * angleLimit
  if (assist) {
    const preview = sample(p.s + speed * 0.092).k
    const radius = mix(pathK, preview / (1 - preview * p.x), 0.68)
    const target = axis * clamp(speed * 0.372, 0, 4.55)
    const load = clamp((radius * speed * speed) / (gripAvg * 20.8), -0.94, 0.94)
    const rearSlip = Math.atanh(load) / 11.7
    const heading = atan2(target, Math.max(7, speed)) + rearSlip - 1.41 * radius
    const feed = radius * 2.82 + Math.atanh(clamp(load * 1.05, -0.96, 0.96)) * 0.1 - rearSlip
    demand =
      feed +
      1.02 * (heading - p.yaw) +
      (0.72 * (target - p.dx)) / (speed + 9) +
      0.054 * (radius * speed - p.rate)
    demand = mix(axis * angleLimit, demand, clamp((speed - 1) / 8, 0, 1))
  }
  p.turn = approach(p.turn, clamp(demand, -0.7, 0.7), dt * (1.9 + 1.8 * clamp(1 - speed / 23, 0, 1)))
  const inverse = 1 / Math.max(6, speed)
  const front = p.turn * dir - slip - p.rate * 1.41 * inverse
  const rear = -slip + p.rate * 1.41 * inverse
  const load = clamp(-p.ax * 0.009, -0.15, 0.16)
  const budget = Math.sqrt(Math.max(0.26, 1 - 0.72 * (p.ax / Math.max(11, 23 * gripAvg)) ** 2))
  const frontForce = (0.5 + load) * gripF * 19.8 * budget * Math.tanh(front * 10)
  const rearForce = (0.5 - load) * gripR * 20.8 * (sliding ? 0.24 : budget) * Math.tanh(rear * 11.7)
  const roadPull = pathK * p.v * p.v
  const blend = forward ? clamp((speed - 4) / 8, 0, 1) : 0
  const yawAccel = (frontForce - rearForce) * 0.82 - p.rate * (sliding ? 0.52 : 1.45)
  const lowRate = (p.v * Math.tan(p.turn)) / 2.82
  if (!p.airborne) {
    p.rate = mix(lowRate, p.rate + dt * yawAccel, blend)
    p.rate = clamp(p.rate, -1.72, 1.72)
    p.ay = frontForce + rearForce
    const lowDX = p.v * Math.sin(p.yaw + p.turn * 0.46)
    p.dx = mix(lowDX, p.dx + dt * (p.ay - roadPull), blend)
    p.dx = clamp(p.dx, -speed * 0.78, speed * 0.78)
    p.v = approach(p.v, 0, dt * (abs(slip) * 3.2 + Math.max(0, abs(p.dx) - 4) * 0.26))
  } else p.dx -= roadPull * dt
  p.yaw = clamp(p.yaw + (p.rate - frameRate) * dt, -1.12, 1.12)
  if (speed > 0.3 && !p.airborne) {
    // Yaw stability controller. The handbrake relaxes it for sustained oversteer.
    const heading = atan2(p.dx * dir, Math.max(1, speed))
    const limit = sliding ? 0.64 : 0.23
    p.yaw = approach(p.yaw, clamp(p.yaw, heading - limit, heading + limit), dt * 2.3)
  }
  p.x += dt * p.dx
  p.slip =
    sliding || (speed > 10 && (abs(slip) > 0.135 || abs(front) > 0.16 || (p.brake && speed > 48)))
  g.heat = clamp(g.heat + dt * (p.brake && speed > 17 ? 0.75 : -0.17), 0, 1)
  g.shake = Math.max(0, g.shake - dt * 1.6)
}

// Geometry matches the road mesh. Four unsprung contact points follow the
// pavement; only the suspended mass is filtered by the spring/damper system.
export function suspension(a, dt, stiffness) {
  const floor = ramp(a.s)
  const wasFlying = a.airborne
  a.vy -= dt * 12
  a.y += a.vy * dt
  a.airborne = a.y > floor + 0.004
  if (!a.airborne) {
    if (wasFlying && a.vy < -1) a.springs.fill(Math.max(-2.2, a.vy * 0.24))
    a.y = floor
    a.vy = floor > 0 ? a.v * 0.078 : 0
  }
  const lift = clamp(a.y - floor, 0, 0.085)
  const spring = 176 + stiffness * 3.1,
    damping = Math.sqrt(spring) * 1.46
  const w = a.compression
  for (let i = 0; i < 4; i++) {
    // Road right is local -X. The mesh stores its left wheels first.
    const front = i % 2 ? 1 : -1,
      side = i < 2 ? -1 : 1
    const x = Math.abs(a.x + side * 0.926 * cos(a.yaw) + front * 1.41 * sin(a.yaw))
    const s = a.s + front * 1.41 * cos(a.yaw) - side * 0.926 * sin(a.yaw)
    const onCurb = x >= 6.96 && x <= 8 && curb(s)
    a.roadGrip[i] = x >= 8 ? 0.51 : onCurb ? 0.78 : 1
    const kerb =
      x < 7.3 ? 0.009 + (x - 6.96) * 0.22 : x < 7.95 ? 0.084 - (x - 7.3) * 0.026 : (8 - x) * 1.34
    let ground = onCurb ? kerb : x >= 8 ? 0.011 * sin(s * 4 + i) : 0
    if (floor) ground += front * 0.11 * cos(a.yaw)
    else if (!a.airborne && ramp(s) < 0.125) ground += ramp(s)
    a.wheelGround[i] = ground
    a.wheels[i] = a.airborne ? -lift : ground
    const target = a.airborne ? 0 : ground
    if (!a.airborne) a.springs[i] += ((target - w[i]) * spring - a.springs[i] * damping) * dt
    else a.springs[i] *= 0.85
    w[i] = clamp(w[i] + a.springs[i] * dt, -0.19, 0.21)
  }
  a.heave = (w[0] + w[1] + w[2] + w[3]) * 0.25
  a.bank = (w[0] + w[1] - w[2] - w[3]) * 0.27
  a.slope = (w[0] + w[2] - w[1] - w[3]) * 0.177
  if (a.airborne) a.slope = mix(a.slope, clamp(-a.vy / Math.max(16, abs(a.v)), -0.12, 0.14), dt * 5)
  a.roll = mix(a.roll, clamp(-a.ay * 0.0031, -0.068, 0.068) * (1.32 - stiffness * 0.006), dt * 8)
  a.pitch = mix(a.pitch, clamp(-a.ax * 0.002, -0.04, 0.054), dt * 7)
}
