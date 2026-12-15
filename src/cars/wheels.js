import { tyrePrint } from './finish'
import * as T from 'three'
import { mesh, std, batch, vec, panel, tube } from './geometry'
const H = Math.PI / 2
export function wheels(car, model, cheap) {
  const tire = std(0x18191c, 0, 0.79, 'rubber'),
    metal = std([0x747785, 0x353743, 0x404249, 0xc0ad8e][model], 0.84, 0.22),
    silver = std(0xc9cbd1, 0.88, 0.22),
    caliper = std(0xff3511),
    disc = std(0x85858a, 0.8, 0.42)
  car.disc = disc
  car.wheels = []
  const springPaint = std([0xbb2637, 0xf0ac20, 0xcf3a30, 0x7160ad][model], 0.45, 0.34)
  const n = cheap ? 24 : 68
  for (let side of [-1, 1])
    for (let front of [-1, 1]) {
      const pivot = new T.Group(),
        spin = new T.Group()
      pivot.position.set(side * 0.926, 0.362, front * 1.41)
      car.add(pivot)
      pivot.add(spin)
      const strut = new T.Group()
      car.add(strut)
      strut.position.set(side * 0.745, 0.385, front * 1.41)
      if (!cheap) {
        mesh(strut, new T.CylinderGeometry(0.036, 0.039, 0.22, 14), metal, 0, 0.127, 0)
        mesh(strut, new T.CylinderGeometry(0.016, 0.016, 0.32, 12), silver, 0, 0.24, 0)
        for (const y of [0.14, 0.365])
          mesh(strut, new T.CylinderGeometry(0.066, 0.066, 0.029, 18), silver, 0, y, 0)
        tube(
          strut,
          springPaint,
          Array.from({ length: 66 }, (_, i) => {
            const t = i / 65,
              angle = t * Math.PI * 12
            return [0.053 * Math.cos(angle), 0.155 + t * 0.202, 0.053 * Math.sin(angle)]
          }),
          0.0075,
        )
        for (const sign of [-1, 1]) {
          tube(
            pivot,
            metal,
            [
              [side * -0.02, -0.029, 0],
              [side * -0.18, -0.087, sign * 0.15],
              [side * -0.29, -0.091, sign * 0.193],
            ],
            0.024,
          )
          mesh(pivot, new T.SphereGeometry(0.044, 12, 8), silver, -side * 0.026, -0.036, sign * 0.062)
        }
        batch(strut)
      }
      car.wheels.push({ pivot, spin, front, side, strut })
      const ring = (m, r, d, x) => mesh(spin, new T.CylinderGeometry(r, r, d, n), m, x, 0, 0, 0, 0, H)
      const tor = (m, r, d, x) => mesh(spin, new T.TorusGeometry(r, d, 8, n), m, x, 0, 0, 0, H)
      const X = side * 0.144
      const path = [
        [0.26, -0.14],
        [0.32, -0.14],
        [0.35, -0.127],
        [0.363, -0.105],
        ...(!cheap
          ? [-0.078, -0.027, 0.027, 0.078].flatMap((x) => [
              [0.363, x - 0.006],
              [0.354, x - 0.003],
              [0.354, x + 0.003],
              [0.363, x + 0.006],
            ])
          : []),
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
      if (!cheap) {
        tyrePrint(spin, side)
        mesh(pivot, new T.BoxGeometry(0.046, 0.087, 0.07), caliper, side * 0.114, 0.081, -0.156, 0.54)
        mesh(pivot, new T.BoxGeometry(0.046, 0.087, 0.07), caliper, side * 0.114, -0.081, -0.156, -0.54)
        for (let i of [-1, 1])
          mesh(
            pivot,
            new T.CylinderGeometry(0.008, 0.008, 0.006, 10),
            silver,
            side * 0.134,
            i * 0.052,
            -0.18,
            0,
            0,
            H,
          )
        tor(silver, 0.192, 0.0013, side * 0.109)
        tor(silver, 0.183, 0.0009, side * 0.109)
        tor(metal, 0.143, 0.0011, side * 0.109)
        tor(tire, 0.123, 0.0025, side * 0.109)
        tor(metal, 0.24, 0.006, side * 0.137)
        tor(silver, 0.217, 0.002, side * 0.108)
        tor(metal, 0.105, 0.004, side * 0.11)
        tor(metal, 0.066, 0.007, X)
        tor(silver, 0.034, 0.003, side * 0.157)
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI) / 16
          mesh(
            spin,
            new T.CylinderGeometry(0.004, 0.004, 0.012, 6),
            silver,
            side * 0.152,
            0.248 * Math.cos(a),
            0.248 * Math.sin(a),
            0,
            0,
            H,
          )
        }
      }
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
          if (cheap) {
            const obj = mesh(
              spin,
              new T.BoxGeometry(0.026, start.distanceTo(end), 0.031),
              metal,
              ...start.clone().lerp(end, 0.5).toArray(),
            )
            obj.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(start).normalize())
          } else {
            const profile = [
              [0.052, 0.137, 0.016],
              [0.087, 0.148, 0.014],
              [0.131, 0.156, 0.01],
              [0.199, 0.158, 0.008],
              [0.242, 0.151, 0.009],
              [0.264, 0.138, 0.016],
            ]
            const rails = profile.map(([r, x, w]) => {
              const angle = a + j * 0.161 * ((r - 0.052) / 0.212) ** 1.37
              return [
                [-0.021, -w],
                [0, -w],
                [0.004, -w * 0.49],
                [0.004, w * 0.5],
                [0, w],
                [-0.021, w],
              ].map(([u, t]) => [
                side * (x + u),
                r * Math.cos(angle) - t * Math.sin(angle),
                r * Math.sin(angle) + t * Math.cos(angle),
              ])
            })
            panel(spin, metal, rails)
          }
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
