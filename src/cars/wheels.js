import * as T from 'three'
import { mesh, std, batch, vec } from './geometry'
const H = Math.PI / 2
export function wheels(car, model, cheap) {
  const tire = std(0x121318, 0, 0.79),
    metal = std([0x535360, 0x353743, 0x404249, 0xc0ad8e][model], 0.84, 0.22),
    silver = std(0xc9cbd1, 0.88, 0.22),
    caliper = std(0xff3511),
    disc = std(0x85858a, 0.8, 0.42)
  car.disc = disc
  car.wheels = []
  const n = cheap ? 20 : 52
  for (let side of [-1, 1])
    for (let front of [-1, 1]) {
      const pivot = new T.Group(),
        spin = new T.Group()
      pivot.position.set(side * 0.926, 0.362, front * 1.41)
      car.add(pivot)
      pivot.add(spin)
      car.wheels.push({ pivot, spin, front, side })
      const ring = (m, r, d, x) => mesh(spin, new T.CylinderGeometry(r, r, d, n), m, x, 0, 0, 0, 0, H)
      const tor = (m, r, d, x) => mesh(spin, new T.TorusGeometry(r, d, 8, n), m, x, 0, 0, 0, H)
      const X = side * 0.144
      const path = [
        [0.26, -0.14],
        [0.32, -0.14],
        [0.35, -0.127],
        [0.363, -0.105],
        [0.363, 0.105],
        [0.35, 0.127],
        [0.32, 0.14],
        [0.26, 0.14],
        [0.26, -0.14],
      ]
      mesh(
        spin,
        new T.LatheGeometry(
          path.map((a) => new T.Vector2(...a)),
          n,
        ),
        tire,
        0,
        0,
        0,
        0,
        0,
        H,
      )
      ring(tire, 0.267, 0.16, 0)
      tor(metal, 0.261, 0.016, X)
      tor(silver, 0.272, 0.004, X)
      ring(disc, 0.217, 0.024, side * 0.096)
      ring(metal, 0.084, 0.055, side * 0.115)
      ring(silver, 0.035, 0.01, side * 0.151)
      mesh(pivot, new T.BoxGeometry(0.046, 0.18, 0.082), caliper, side * 0.109, 0, -0.179)
      const count = [10, 7, 12, 6][model]
      for (let i = 0; i < count; i++) {
        let a = (i * Math.PI * 2) / count
        for (let j of cheap ? [1] : [-1, 1]) {
          let start = vec(side * 0.14, 0.05 * Math.cos(a), 0.05 * Math.sin(a)),
            end = vec(side * 0.141, 0.259 * Math.cos(a + j * 0.135), 0.259 * Math.sin(a + j * 0.135))
          let obj = mesh(
            spin,
            new T.BoxGeometry(0.026, start.distanceTo(end), cheap ? 0.031 : 0.017),
            metal,
            ...start.clone().lerp(end, 0.5).toArray(),
          )
          obj.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(start).normalize())
        }
        if (!cheap)
          for (let k = 0; k < 4; k++) {
            let b = a + (k * Math.PI * 0.5) / count,
              r = 0.181 + 0.012 * (k % 2)
            mesh(
              spin,
              new T.CylinderGeometry(0.006, 0.006, 0.003, 6),
              tire,
              side * 0.109,
              r * Math.cos(b),
              r * Math.sin(b),
              0,
              0,
              H,
            )
          }
      }
      if (!cheap) {
        for (let i = 0; i < 5; i++)
          mesh(
            spin,
            new T.CylinderGeometry(0.009, 0.009, 0.019, 6),
            silver,
            side * 0.146,
            0.056 * Math.cos(i * 1.257),
            0.056 * Math.sin(i * 1.257),
            0,
            0,
            H,
          )
        for (let r of [0.296, 0.341]) tor(tire, r, 0.003, X)
      }
      batch(spin)
    }
}
