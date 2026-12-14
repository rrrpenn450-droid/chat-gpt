import test from 'node:test'
import assert from 'node:assert/strict'
import { length, sample, position, curve, bridge, tunnel } from '../src/world/track.js'
import { createGame, tick, recover } from '../src/sim/physics.js'
import { brakingHint } from '../src/sim/vehicle.js'
import { defaults } from '../src/cars/specs.js'
const race = (id = 0, w = 0) => createGame(id, defaults()[id], w)
function run(g, seconds) {
  for (let i = 0; i < seconds * 100; i++) tick(g, 0.01)
}
test('Замкнутая трасса и секторы', () => {
  assert.ok(position(length).distanceTo(position(0)) < 0.001)
  assert.ok(tunnel(length * 0.41) && bridge(length * 0.7))
  assert.ok(sample(0).f.dot(sample(length - 0.05).f) > 0.999)
})
test('Каждый класс разгоняется, тормозит и восстанавливается', () => {
  for (let i = 0; i < 4; i++) {
    let g = race(i)
    g.cars = [g.p]
    g.keys = { KeyW: true, ShiftLeft: true }
    run(g, 3)
    assert.equal(g.p.v, 0)
    run(g, 3)
    assert.ok(g.p.v > 34 && g.nitro < 0.62)
    g.keys = { KeyS: true }
    for (let n = 0; n < 400 && g.p.v > 0; n++) tick(g, 0.01)
    assert.equal(g.p.v, 0)
    const stop = g.p.s
    run(g, 1.3)
    assert.equal(g.gear, 'R')
    assert.ok(g.p.v < 0 && g.p.s < stop)
    g.keys = { KeyW: true }
    run(g, 1.5)
    assert.ok(g.p.v > 0)
    recover(g)
    assert.equal(g.p.x, 0)
  }
})
test('Пауза фоторежима останавливает всю физику', () => {
  let g = race()
  run(g, 10)
  g.phase = 'photo'
  let before = structuredClone(g)
  run(g, 3)
  assert.deepEqual(g, before)
})
test('Три круга, времена, соперники и финиш', () => {
  for (let weather = 0; weather < 5; weather++) {
    const g = race(0, weather)
    g.keys.KeyW = true
    for (let i = 0; i < 30000 && g.phase !== 'finish'; i++) {
      if (i % 10 === 0) {
        const x = g.p.x + g.p.dx * 0.19
        g.keys.KeyD = x < -0.57
        g.keys.KeyA = x > 0.57
      }
      tick(g, 0.01)
    }
    assert.equal(g.phase, 'finish')
    assert.equal(g.times.length, 3)
    assert.ok(g.cars.every((a) => a.s > length))
  }
})
test('ИИ самостоятельно заканчивает три круга', () => {
  const g = race()
  run(g, 260)
  assert.ok(g.cars.slice(1).every((a) => a.finish > 0))
})
test('Удар сбрасывает цепочку, обычное завершение зачисляет очки', () => {
  const g = race()
  g.phase = 'race'
  g.p.v = 42
  g.p.dx = 8
  g.p.x = 9.04
  g.chain = 500
  g.mult = 2
  tick(g, 0.01)
  assert.equal(g.chain, 0)
  assert.equal(g.score, 0)
  recover(g)
  g.chain = 180
  g.mult = 1.6
  g.until = 0.2
  run(g, 0.3)
  assert.equal(g.score, 288)
})
test('Смена погоды плавная, машина отрывается от трамплина', () => {
  let g = race()
  g.phase = 'race'
  g.weather = 1
  run(g, 0.2)
  assert.ok(g.wet > 0 && g.wet < 1)
  g.p.s = length * 0.727
  g.p.v = 55
  run(g, 0.48)
  assert.ok(g.p.y > 1.4)
  assert.ok(g.air > 0.1)
})
test('При движении назад вычитается дистанция, за линией старта не засчитывается круг', () => {
  const g = race()
  g.phase = 'race'
  g.p.s = 1
  g.keys.ArrowDown = true
  run(g, 3)
  assert.ok(g.p.s < 0 && g.p.spin < 0)
  assert.equal(g.lap, 1)
  g.keys = { KeyW: true }
  run(g, 5)
  assert.equal(g.lap, 1)
})
test('Каждое колесо следует покрытию, колебания кузова затухают', () => {
  const g = race()
  g.phase = 'race'
  g.p.s = 300
  g.p.x = 6.55
  run(g, 0.03)
  assert.ok(g.p.wheels[2] > 0.05 && g.p.wheels[0] === 0)
  assert.ok(g.p.heave < g.p.wheels[2] * 0.5)
  g.p.x = 0
  run(g, 1)
  assert.ok(Math.abs(g.p.heave) < 0.0001)
})
test('Отключение помощи оставляет траекторию под контролем водителя', () => {
  const g = race()
  g.phase = 'race'
  g.assist = false
  g.p.s = 300
  g.p.v = 30
  run(g, 0.38)
  assert.ok(Math.abs(g.p.yaw) > 0.04)
})

test('ИИ освобождает место для манёвра и объезжает остановившийся автомобиль', () => {
  const g = race()
  g.phase = 'race'
  g.cars.length = 2
  const a = g.cars[1]
  a.s = 109
  g.p.s = 115
  g.p.x = a.x = 0
  let reverse = false
  for (let i = 0; i < 850; i++) {
    tick(g, 0.01)
    if (a.v < 0) reverse = true
  }
  assert.equal(reverse, true)
  assert.ok(a.s > g.p.s + 10)
  assert.equal(g.p.s, 115)
})
test('Если сзади есть машина, соперник не сдаёт назад', () => {
  const g = race()
  g.phase = 'race'
  g.cars.length = 3
  const a = g.cars[1],
    b = g.cars[2]
  a.s = 109
  b.s = 103
  g.p.s = 115
  g.p.x = a.x = b.x = 0
  for (let i = 0; i < 95; i++) {
    tick(g, 0.01)
    assert.ok(a.v >= 0)
  }
})
test('Подсказка о торможении учитывает погоду и настройку помощи', () => {
  const g = race()
  g.p.s = 230
  g.p.v = 62
  const caution = brakingHint(g)
  assert.equal(caution.direction, 1)
  g.wet = 1
  assert.ok(brakingHint(g).kph < caution.kph)
  g.assist = false
  assert.equal(brakingHint(g), null)
})
test('Перестроение и выравнивание на прямой на скорости 180 км/ч', () => {
  const g = race()
  g.phase = 'race'
  g.cars.length = 1
  g.p.s = 0
  g.p.x = 0
  g.p.v = 50
  g.keys.KeyD = true
  run(g, 1)
  assert.ok(g.p.x > 2.8 && g.p.x < 4.6)
  g.keys.KeyD = false
  run(g, 0.92)
  assert.ok(Math.abs(g.p.dx) < 0.3 && Math.abs(g.p.yaw) < 0.03)
})

test('Уровень соперников меняет темп независимо от положения игрока', () => {
  const progress = []
  for (let level = 0; level < 3; level++) {
    const g = race()
    g.level = level
    run(g, 35)
    progress.push(g.cars.slice(1).reduce((sum, a) => sum + a.s, 0) / 5)
    assert.equal(g.p.v, 0)
  }
  assert.ok(progress[0] < progress[1] && progress[1] < progress[2])
})

test('Помощник снижает скорость до поворота, его можно отключить', () => {
  const prepare = (enabled) => {
    const g = race()
    g.phase = 'race'
    g.p.s = 242
    g.p.v = 62
    g.cars.length = 1
    g.keys.KeyW = true
    g.cornerAssist = enabled
    return g
  }
  const guided = prepare(true),
    manual = prepare(false),
    nitro = prepare(true)
  nitro.keys.ShiftLeft = true
  for (const g of [guided, manual, nitro]) run(g, 0.18)
  assert.ok(guided.assistBrake && guided.p.v < manual.p.v - 2)
  assert.equal(manual.assistBrake, false)
  assert.ok(nitro.boost && !nitro.assistBrake)
})
test('Аналоговые газ и руль реагируют пропорционально, настройка чувствительности работает', () => {
  const move = (axis, power, scale) => {
    const g = race()
    g.phase = 'race'
    g.p.v = 23
    g.p.s = 0
    g.p.x = 0
    g.cars.length = 1
    g.sensitivity = scale
    g.axis = axis
    g.throttle = power
    run(g, 0.7)
    return g.p
  }
  const a = move(0.41, 0.5, 1),
    b = move(0.41, 1, 1.3),
    c = move(0.95, 1, 1.3)
  assert.ok(a.x > 0.1 && a.x < b.x && b.x < c.x)
  assert.ok(a.v < b.v)
  assert.ok(move(-0.41, 0.5, 1).x < 0)
})
test('После короткого нажатия руль возвращается, машину не раскачивает', () => {
  for (const speed of [15, 30, 50, 68]) {
    const g = race()
    g.p.v = speed
    g.p.s = 3
    g.p.x = 0
    g.phase = 'race'
    g.cars.length = 1
    g.keys.KeyA = true
    run(g, 0.12)
    g.keys.KeyA = false
    run(g, 0.65)
    assert.ok(g.p.x < -0.04 && g.p.x > -0.8)
    assert.ok(Math.abs(g.p.dx) < 0.21)
  }
})
test('На мосту все четыре машины приземляются на асфальт в дождь', () => {
  for (let model = 0; model < 4; model++) {
    const g = race(model, 1)
    g.phase = 'race'
    g.cars.length = 1
    g.p.s = length * 0.727 - 22
    g.p.x = 0
    g.p.v = 33
    g.keys.KeyW = true
    let air = false,
      landed = false
    for (let i = 0; i < 320; i++) {
      if (i % 10 === 0) {
        const x = g.p.x + g.p.dx * 0.31
        g.keys.KeyD = x < -0.57
        g.keys.KeyA = x > 0.57
      }
      tick(g, 0.01)
      if (g.p.airborne) air = true
      if (air && !g.p.airborne) landed = true
      assert.ok(Math.abs(g.p.x) < 7)
    }
    assert.ok(landed)
  }
})
