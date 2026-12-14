import { autos } from '../cars/specs.js'
import { sample, wrap, length, laps, clamp, mix, curb, ramp, coneSites } from '../world/track.js'
import { pilot, distance } from './ai.js'
const names = ['Вы', 'Рэн', 'Юки', 'Акира', 'Хана', 'Кай']
export function createGame(id, options, weather) {
  const cars = names.map((name, i) => ({
    name,
    id: i ? [0, 2, 1, 3, 0, 2][i] : id,
    s: -26 + Math.floor(i / 2) * 9 + (i % 2) * 2,
    x: i % 2 ? 2.45 : -2.45,
    v: 0,
    dx: 0,
    ax: 0,
    yaw: 0,
    roll: 0,
    pitch: 0,
    y: 0,
    vy: 0,
    skill: 0.28 + i * 0.115,
    lane: ((i % 3) - 1) * 1.8,
    finish: 0,
    wheels: [0, 0, 0, 0],
    springs: [0, 0, 0, 0],
    spin: 0,
  }))
  return {
    id,
    options,
    cars,
    p: cars[0],
    phase: 'count',
    time: 0,
    count: 3.3,
    lap: 1,
    lapStart: 0,
    times: [],
    best: Infinity,
    keys: {},
    weather,
    wet: +(weather === 1),
    fog: +(weather === 2),
    cam: 0,
    nitro: 1,
    shake: 0,
    heat: 0,
    gear: 1,
    rpm: 900,
    score: 0,
    chain: 0,
    mult: 1,
    notice: '',
    until: 0,
    cool: {},
    cones: coneSites.map((c) => ({ ...c, hit: -100 })),
    events: [],
    rank: 6,
    steer: 0,
    shift: 0,
    air: 0,
    photo: { angle: -0.84, height: 0.25, d: 8, fov: 36, blur: 0, filter: 0 },
    elapsed: 0,
  }
}
export function recover(g) {
  Object.assign(g.p, { v: 0, yaw: 0, x: 0, dx: 0, y: 0, vy: 0 })
  g.shake = 0
  g.steer = 0
}
function trick(g, key, name, value, cooldown) {
  if (g.cool[key] > g.time) return
  g.cool[key] = g.time + cooldown
  g.notice = name
  g.mult = g.chain ? Math.min(5, g.mult + 0.2) : 1
  g.chain += value
  g.until = g.time + 3.1
}
function control(g, dt) {
  const p = g.p,
    k = g.keys,
    a = autos[g.id],
    s = p.s,
    t = sample(s),
    [spring, boost, down, ratio] = g.options.tune
  const steer = Number(!!(k.KeyD || k.ArrowRight)) - Number(!!(k.KeyA || k.ArrowLeft))
  p.brake = !!(k.KeyS || k.ArrowDown)
  g.gas = !!(k.KeyW || k.ArrowUp)
  g.steer = mix(g.steer, steer, dt * (steer ? 6 : 9))
  g.boost = !!((k.ShiftLeft || k.ShiftRight) && g.nitro > (g.boost ? 0 : 0.1) && g.gas && !p.brake)
  g.nitro = clamp(g.nitro + dt * (g.boost ? -0.19 : 0.033), 0, 1)
  const edge = Math.abs(p.x)
  p.gravel = edge > 8
  const grip =
    a.grip *
    (1 - 0.26 * g.wet - 0.045 * g.fog) *
    (p.gravel ? 0.49 : edge > 6.85 && curb(s) ? 0.77 : 1) *
    (0.975 + spring * 0.0005 + (down - 50) * 0.000025 * p.v)
  const top = (a.top / 3.6) * (1 + (ratio - 50) * 0.002 - (down - 50) * 0.001)
  const thrust =
    a.acc * (1 + (boost - 50) * 0.004 - (ratio - 50) * 0.003) * clamp(1 - (0.84 * p.v) / top, 0.13, 1)
  g.shift = Math.max(0, g.shift - dt)
  p.ax = p.brake ? -a.brake * grip : (g.gas ? (g.shift > 0 ? 0 : thrust) : -2.6) + (g.boost ? 11 : 0)
  p.ax -= p.v * p.v * 0.00029 + t.f.y * 9.81 + (p.gravel ? 5 + p.v * 0.14 : 0) + (k.Space ? 8 : 0)
  p.v = clamp(p.v + p.ax * dt, 0, top + (g.boost ? 18 : 0))
  const gear = clamp(1 + Math.floor((p.v / top) * 6.45), 1, 7)
  if (g.gear !== gear) {
    g.gear = gear
    g.shift = 0.11
    g.events.push('shift')
  }
  g.rpm = clamp(
    (gear === 1 ? 950 : 4330) +
      (((p.v / top) * 6.45) % 1) * (gear === 1 ? 7550 : 4210) +
      (g.gas ? 320 : 0),
    900,
    8780,
  )
  const drift = k.Space && p.v > 8,
    force = t.k * p.v * p.v
  const lateral = clamp(g.steer * (7.4 + 0.081 * p.v) * grip, -p.v * 0.65, p.v * 0.65)
  const slide = force * (1 - clamp(0.88 * grip - Math.abs(force) * 0.006, 0.12, 0.87))
  p.dx += dt * ((lateral - p.dx) * (drift ? 1.77 : 4.15 * grip) - slide * (drift ? 1.5 : 1))
  p.dx = clamp(p.dx, -p.v * 0.8, p.v * 0.8)
  p.x += dt * p.dx
  p.yaw = mix(p.yaw, Math.atan2(p.dx, p.v + 9) + g.steer * (drift ? 0.46 : 0.082), dt * 6)
  p.slip = drift || Math.abs(p.dx) > 9 || Math.abs(force) > 31 * grip || (p.brake && p.v > 44)
  p.roll = mix(
    p.roll,
    clamp((force + g.steer * 12) * 0.0022, -0.083, 0.083) * (1.3 - spring * 0.006),
    dt * 6,
  )
  p.pitch = mix(p.pitch, clamp(-p.ax * 0.002, -0.04, 0.054), dt * 6)
  g.heat = clamp(g.heat + dt * (p.brake && p.v > 17 ? 0.75 : -0.17), 0, 1)
  g.shake = Math.max(0, g.shake - dt * 1.6)
  if (Math.abs(p.x) >= 9.05) {
    const hard = Math.abs(p.dx) > 6 || Math.abs(p.yaw) > 0.42
    p.x = Math.sign(p.x) * 9
    p.dx *= -0.33
    p.v *= hard ? 0.66 : 0.983
    g.shake = hard ? 0.75 : 0.18
    if (hard) {
      g.events.push('crash')
      g.chain = 0
      g.mult = 1
      g.notice = 'Цепочка потеряна'
      g.until = g.time + 1.3
    }
  } else if (edge > 8.35 && p.v > 25) trick(g, 'wall', 'Впритирку', 180, 1.8)
  if (drift && Math.abs(p.yaw) > 0.26) trick(g, 'drift', 'Дрифт', 100, 0.62)
  if (p.v > 77.78) trick(g, 'max', 'Максимальная скорость', 240, 2)
  if (p.y > 0.3 && !ramp(s)) {
    g.air += dt
    if (g.air > 0.14) trick(g, 'air', 'Прыжок', 360, 2)
  } else g.air = 0
  if (g.time > g.until) {
    g.score += Math.round(g.chain * g.mult)
    g.mult = 1
    g.chain = 0
    g.notice = ''
  }
  for (let cone of g.cones) {
    if (g.time - cone.hit > 10 && Math.abs(distance(p, cone)) < 2.1 && Math.abs(p.x - cone.x) < 1.25) {
      cone.hit = g.time
      cone.speed = p.v
      g.events.push('cone')
    }
  }
}
function suspension(a, dt, stiffness) {
  const floor = ramp(a.s)
  a.vy -= dt * 12
  a.y += a.vy * dt
  if (a.y <= floor) {
    if (a.vy < -2) a.springs.fill(a.vy * 0.35)
    a.y = floor
    a.vy = floor > 0 ? a.v * 0.078 : 0
  }
  for (let i = 0; i < 4; i++) {
    const front = i % 2 ? 1 : -1,
      side = i < 2 ? 1 : -1,
      x = Math.abs(a.x + side * 0.93)
    const bump =
      x > 6.86 && x < 8 && curb(a.s + front * 1.41) ? 0.092 : x >= 8 ? 0.025 * Math.sin(a.s * 4 + i) : 0
    a.springs[i] += ((bump - a.wheels[i]) * (140 + stiffness * 2) - a.springs[i] * 18) * dt
    a.wheels[i] += a.springs[i] * dt
  }
}
export function tick(g, dt) {
  if (!['count', 'race'].includes(g.phase)) return
  g.elapsed += dt
  g.wet = mix(g.wet, +(g.weather === 1), dt * 1.19)
  g.fog = mix(g.fog, +(g.weather === 2), dt * 1.19)
  if (g.phase === 'count') {
    const c = Math.ceil(g.count)
    g.count -= dt
    if (Math.ceil(g.count) < c) g.events.push(g.count <= 0 ? 'go' : 'beep')
    if (g.count <= 0) g.phase = 'race'
    return
  }
  g.time += dt
  const p = g.p
  control(g, dt)
  for (const a of g.cars) {
    if (a.finish) continue
    if (a !== p) pilot(a, g.cars, g.wet, dt)
    let delta = a.v * Math.max(0.7, Math.cos(a.yaw)) * dt
    a.s += delta
    a.spin += delta / 0.36
    suspension(a, dt, a === p ? g.options.tune[0] : 50)
    if (a.s >= length * laps) a.finish = g.time
  }
  for (const [i, a] of g.cars.entries())
    for (let b of g.cars.slice(i + 1)) {
      if (a.finish || b.finish) continue
      const gap = distance(a, b),
        dx = b.x - a.x
      if (i === 0 && gap < 0 && gap > -2 && p.v > b.v && Math.abs(dx) < 3.54)
        trick(g, b.name, 'Опасный обгон', 300, 6)
      if (Math.abs(gap) > 4.47 || Math.abs(dx) > 2.04) continue
      if (Math.abs(gap) > 3.76) {
        const lead = gap > 0 ? b : a,
          back = gap > 0 ? a : b
        if (back.v > lead.v) {
          if (i === 0 && back.v - lead.v > 6) {
            g.events.push('crash')
            g.shake = 0.38
          }
          let speed = (back.v + lead.v) * 0.5
          lead.v = speed + 1
          back.v = Math.max(0, speed - 1)
        }
        back.s -= 4.47 - Math.abs(gap)
      } else {
        let push = (Math.sign(dx) || 1) * (2.06 - Math.abs(dx)) * 0.5
        a.x -= push
        b.x += push
      }
    }
  g.rank = 1 + g.cars.slice(1).filter((a) => a.s > p.s || (a.finish && a.finish < p.finish)).length
  if (p.s >= length * g.lap) {
    const t = g.time - g.lapStart
    g.times.push(t)
    g.best = Math.min(g.best, t)
    g.lapStart = g.time
    if (g.lap < laps) {
      g.lap++
      g.events.push('go')
    } else {
      g.score += Math.round(g.chain * g.mult)
      g.chain = 0
      g.phase = 'finish'
      g.events.push('finish')
    }
  }
}
