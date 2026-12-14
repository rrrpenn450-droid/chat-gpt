import { chassis, drive, suspension } from './vehicle.js'
import { seasons } from '../world/seasons.js'
import { sample, length, laps, clamp, mix, ramp, coneSites } from '../world/track.js'
import { pilot, distance } from './ai.js'
const names = ['Вы', 'Рэн', 'Юки', 'Акира', 'Хана', 'Кай']
export function createGame(id, options, weather) {
  const cars = names.map((name, i) => ({
    ...chassis(),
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
    ...seasons[weather],
    assist: true,
    sensitivity: 1,
    cornerAssist: true,
    axis: 0,
    gloves: false,
    level: 1,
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
  Object.assign(g.p, {
    ...chassis(),
    v: 0,
    yaw: 0,
    x: 0,
    dx: 0,
    y: ramp(g.p.s),
    vy: 0,
    wheels: [0, 0, 0, 0],
    springs: [0, 0, 0, 0],
    pitch: 0,
    roll: 0,
    slip: false,
    brake: false,
  })
  g.shake = 0
  g.gear = 1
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
    s = p.s,
    edge = Math.abs(p.x)
  drive(g, dt)
  const drift = g.keys.Space && p.v > 7
  const side = Math.sign(p.x)
  const wall = 9.0 - 1.42 * Math.abs(Math.sin(p.yaw))
  if (Math.abs(p.x) >= wall) {
    const hard = Math.abs(p.dx) > 6 || Math.abs(p.yaw) > 0.42
    p.x = side * (wall - 0.036)
    p.yaw *= 0.42
    p.rate = -side * 0.15 * Math.sign(p.v)
    if (p.dx * side < 0) return
    p.dx *= -0.33
    p.v *= hard ? 0.61 : 0.978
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
export function tick(g, dt) {
  if (!['count', 'race'].includes(g.phase)) return
  g.elapsed += dt
  for (const key of ['wet', 'fog', 'night', 'snow'])
    g[key] = mix(g[key], seasons[g.weather][key], dt * 1.04)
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
    if (a !== p) pilot(a, g.cars, g.wet + 0.32 * g.snow, dt, g.level)
    const travel = a.v * dt
    const delta = travel / Math.max(0.66, 1 - a.x * sample(a.s).k)
    a.s += delta
    a.spin += travel / 0.363
    suspension(a, dt, a === p ? g.options.tune[0] : 50)
    if (a.s >= length * laps) a.finish = g.time
  }
  for (const [i, a] of g.cars.entries())
    for (let b of g.cars.slice(i + 1)) {
      if (a.finish || b.finish || Math.abs(a.y - b.y) > 1.24) continue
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
          lead.v = Math.max(lead === p ? -13 : 0, speed + 1)
          back.v = Math.max(back === p ? -13 : 0, speed - 1)
        }
        back.s -= 4.47 - Math.abs(gap)
      } else {
        let push = (Math.sign(dx) || 1) * (2.06 - Math.abs(dx)) * 0.5
        a.x = clamp(a.x - push, -9, 9)
        b.x = clamp(b.x + push, -9, 9)
        if ((a.dx - b.dx) * push > 0) {
          const impulse = (a.dx - b.dx) * 0.61
          a.dx -= impulse
          b.dx += impulse
          if (i === 0 && Math.abs(impulse) > 2) g.shake = 0.22
        }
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
