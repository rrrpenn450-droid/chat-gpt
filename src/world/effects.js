import * as T from 'three'
import { position, sample, mod, clamp, tunnel } from './track'
import { glow } from './textures'
const rand = Math.random
export function particles(root) {
  const tmp = new T.Object3D(),
    color = new T.Color()
  function pool(geo, mat, n) {
    const o = new T.InstancedMesh(geo, mat, n)
    o.count = 0
    o.frustumCulled = false
    root.add(o)
    return o
  }
  const petals = pool(
    new T.CircleGeometry(0.039, 6),
    new T.MeshBasicMaterial({ color: 0xff9fbe, side: T.DoubleSide }),
    390,
  )
  const rain = pool(
    new T.PlaneGeometry(0.013, 0.65),
    new T.MeshBasicMaterial({
      color: 0xa2c8e9,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    }),
    620,
  )
  const haze = pool(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: glow(), transparent: true, opacity: 0.54, depthWrite: false }),
    180,
  )
  const sparks = pool(
    new T.BoxGeometry(0.035, 0.035, 0.15),
    new T.MeshBasicMaterial({ color: new T.Color(3, 1, 0.28) }),
    500,
  )
  const marks = pool(
    new T.PlaneGeometry(0.215, 1),
    new T.MeshBasicMaterial({
      color: 0x101112,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    800,
  )
  let history = [],
    trails = [],
    last = -1
  function put(o, c) {
    if (o.count >= o.instanceMatrix.count) return
    tmp.updateMatrix()
    o.setMatrixAt(o.count, tmp.matrix)
    if (c) o.setColorAt(o.count, c)
    o.count++
  }
  function emit(p, v, life, tint, size = 0) {
    history.push({ p, v, life, total: life, tint, size })
  }
  const weather = Array.from({ length: 620 }, () => [rand() * 44 - 22, rand() * 17, rand() * 46 - 13])
  return (g, cam, dt, clock) => {
    for (let o of [petals, rain, haze, sparks, marks]) o.count = 0
    let p = g.p,
      t = g.elapsed
    if (g.phase === 'finish' && clock - last > 0.54) {
      last = clock
      const c = position(p.s + 36, rand() * 23 - 11, 13 + rand() * 12),
        tint = color.clone().setHSL(rand(), 1, 0.64).multiplyScalar(5)
      for (let j = 0; j < 90; j++)
        emit(c.clone(), new T.Vector3().randomDirection().multiplyScalar(rand() * 13), 1.85, tint)
    }
    tmp.scale.setScalar(1)
    petals.material.color.set(g.snow > 0.4 ? 0xffffff : 0xff9fbe)
    weather.forEach(([x, y, z], i) => {
      const snow = g.snow > 0.4,
        wet = g.wet > 0.49 && !snow,
        h = (y + 17 - ((t * (wet ? 26 : 1.75)) % 17)) % 17,
        twist = Math.sin(t * 3 + i)
      const s = p.s + mod(z - p.s + 17, 46) - 17
      tmp.position.copy(position(s, x + (wet ? 0 : twist * 0.68), h))
      tmp.scale.set(snow ? 0.62 : 1, snow ? 0.89 : 1, 1)
      tmp.rotation.set(wet ? 0 : t + i, wet ? 0 : t * 2 + i, wet ? 0.117 : twist)
      if (!tunnel(s) && (wet || snow || i < 180)) put(wet ? rain : petals)
    })
    if (dt > 0)
      for (let a of g.cars) {
        if (a.finish || a.v < 6 || Math.abs(a.s - p.s) > 150) continue
        const slip = a.slip || a.gravel
        for (let side of [-1, 1]) {
          let pos = position(a.s - 1.42, a.x + side * 0.91, 0.12)
          if ((slip || g.wet > 0.57) && !a.y) {
            emit(
              pos,
              new T.Vector3(rand() * 2 - 1, 1 + rand(), rand()),
              0.92,
              a.gravel ? 0xc7ad87 : 0xe1e7f2,
              1.95,
            )
            if (slip) trails.push([a.s - 1.42, a.x + side * 0.91, clamp(a.v * dt, 1, 6)])
          }
          if (a.gravel || (g.shake > 0.09 && a === p))
            for (let i = 0; i < 5; i++)
              emit(
                pos.clone(),
                new T.Vector3(rand() * 6 - 3, rand() * 5, rand() * 5),
                0.43,
                a.gravel ? 0x35271f : 0xff9c20,
              )
        }
      }
    history = history.filter((f) => (f.life -= dt) > 0).slice(-600)
    for (const f of history) {
      f.p.addScaledVector(f.v, dt)
      tmp.position.copy(f.p)
      let left = f.life / f.total
      if (f.size) {
        tmp.quaternion.copy(cam.quaternion)
        tmp.scale.setScalar(f.size * (1.3 - left))
        put(haze, color.set(f.tint).multiplyScalar(left))
      } else {
        f.v.y -= dt * 7
        tmp.scale.setScalar(left * 1.6)
        tmp.rotation.set(t, f.v.x, f.v.z)
        put(sparks, color.set(f.tint))
      }
    }
    trails = trails.slice(-800)
    for (const [s, x, d] of trails) {
      tmp.position.copy(position(s, x, 0.035))
      tmp.quaternion.copy(sample(s).q)
      tmp.rotateX(-Math.PI / 2)
      tmp.scale.set(1, d * 1.1, 1)
      put(marks)
    }
    for (const o of [petals, rain, haze, sparks, marks]) {
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
    }
  }
}
