import * as T from 'three'
import { mesh, vec, panel, tube, std } from './geometry'
import { decal } from '../world/textures'

// Subdivide longitudinal rails with exactly shared end positions at the glass seams.
export function loft(parent, m, sections, steps, start = 0, end = sections.length - 1) {
  const curves = sections[0].map(
    (_, j) => new T.CatmullRomCurve3(sections.map((row) => vec(...row[j]))),
  )
  return panel(
    parent,
    m,
    Array.from({ length: steps * (end - start) + 1 }, (_, i) =>
      curves.map((c) => c.getPoint((start + i / steps) / (sections.length - 1)).toArray()),
    ),
  )
}

// Use a smooth spatial profile for the front overhang and boat tail. Apply its
// inverse-transpose Jacobian to normals, so reflections also bend around the corners.
export function shapeShell(body, model) {
  const width = [0.125, 0.202, 0.233, 0.177][model]
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
  const bow = (x, y, z) => {
    const u = Math.abs(x),
      f = smooth((z - 1.76) / 0.55),
      r = smooth((-z - 1.82) / 0.45)
    const nose = width * (u * u * 0.24 + u ** 4 * 0.76) + 0.032 * (y - 0.52) ** 2
    return -f * nose + r * (0.143 * u ** 4 + 0.025 * u * u)
  }
  for (const o of body.children) {
    if (!o.isMesh) continue
    const p = o.geometry.attributes.position,
      n = o.geometry.attributes.normal
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      if (Math.abs(z) < 1.76) continue
      const dz = bow(x, y, z),
        dx = (bow(x + 0.001, y, z) - dz) * 1000,
        dy = (bow(x, y + 0.001, z) - dz) * 1000
      const nz = n.getZ(i) / (1 + (bow(x, y, z + 0.001) - dz) * 1000)
      const nx = n.getX(i) - dx * nz,
        ny = n.getY(i) - dy * nz,
        k = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
      n.setXYZ(i, nx * k, ny * k, nz * k)
      p.setZ(i, z + dz)
    }
    o.geometry.computeBoundingSphere()
  }
}

function honeycomb() {
  const mat = std(0xb7bdc8, 0.68, 0.49)
  mat.map = decal(
    'hex',
    (c, w, h) => {
      c.fillStyle = '#0a0c11'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 36; i++)
        for (let j = 0; j < 12; j++) {
          const x = 15 * i,
            y = 17.32 * (j + 0.5 * (i % 2))
          c.beginPath()
          for (let k = 0; k < 7; k++)
            c.lineTo(x + 10 * Math.cos((k * Math.PI) / 3), y + 10 * Math.sin((k * Math.PI) / 3))
          c.strokeStyle = '#555966'
          c.lineWidth = 2
          c.stroke()
          c.strokeStyle = '#90969c'
          c.lineWidth = 0.85
          c.beginPath()
          c.moveTo(x - 5, y + 8.66)
          c.lineTo(x + 5, y + 8.66)
          c.stroke()
        }
    },
    512,
    140,
  )
  return mat
}
export function details(car, model, cheap, kit) {
  const { black, dark, paint, carbon, silver, lamp, stop, box, ball, line, nose, rear } = kit
  const body = car.body,
    meshMat = honeycomb()
  const reverse = (car.reverseLight = new T.MeshBasicMaterial({ color: 0xadbece }))
  const lightRed = std(0x72000f, 0.53, 0.21)
  const h = rear - 0.209
  const radiator = (x, y, z, w, ht) =>
    panel(
      body,
      meshMat,
      Array.from({ length: 19 }, (_, i) => {
        const u = (i / 18 - 0.5) * w + x
        return [
          [u, y - ht / 2, z],
          [u, y + ht / 2, z],
        ]
      }),
    )
  radiator(0, 0.288, 2.382, 1.005, 0.168)
  radiator(0, 0.335, -2.401, 1.027, 0.149)
  // Curved painted rear quarters and integrated ducktail
  const sweep = (m, points, width) =>
    panel(
      body,
      m,
      Array.from({ length: 49 }, (_, i) => {
        let t = i / 24 - 1
        return points.map(([y, z]) => [t * width, y + 0.019 * (1 - t * t), z + 0.033 * t * t])
      }),
    )
  sweep(
    paint,
    [
      [rear - 0.045, -2.297],
      [rear - 0.01, -2.345],
      [rear - 0.012, -2.383],
      [rear - 0.074, -2.375],
      [rear - 0.1, -2.332],
    ],
    0.878,
  )
  sweep(
    carbon,
    [
      [0.31, -2.36],
      [0.201, -2.424],
      [0.118, -2.409],
      [0.109, -2.232],
    ],
    0.947,
  )
  for (let s of [-1, 1]) {
    const side = (a) => a.map(([x, y, z]) => [s * x, y, z])
    const band = (m, arr, r) => line(m, side(arr), r, true)
    band(
      paint,
      [
        [0.238, 0.467, -2.347],
        [0.48, 0.473, -2.397],
        [0.898, 0.475, -2.36],
        [0.966, 0.5, -2.206],
        [1.017, 0.537, -2.045],
      ],
      0.042,
    )
    band(
      carbon,
      [
        [0.486, 0.174, -2.42],
        [0.61, 0.137, -2.439],
        [0.925, 0.147, -2.402],
        [1.014, 0.178, -2.06],
      ],
      0.024,
    )
    band(
      lightRed,
      [
        [0.597, 0.363, -2.425],
        [0.75, 0.376, -2.407],
        [0.9, 0.384, -2.365],
      ],
      0.023,
    )
    band(
      stop,
      [
        [0.63, 0.365, -2.45],
        [0.754, 0.378, -2.43],
        [0.878, 0.386, -2.392],
      ],
      0.007,
    )
    band(
      reverse,
      [
        [0.267, h - 0.052, -2.38],
        [0.337, h - 0.052, -2.387],
      ],
      0.014,
    )
    if (model === 0 || model === 3) {
      for (let j = 0; j < 2; j++) {
        const x = s * (0.508 + 0.226 * j),
          y = h,
          r = j ? 0.09 : 0.075
        for (let [m, radius, rad, z] of [
          [dark, r + 0.023, 0.012, -2.371],
          [lightRed, r, 0.019, -2.386],
          [stop, r, 0.008, -2.402],
          [stop, r - 0.022, 0.003, -2.402],
          [silver, r - 0.034, 0.004, -2.388],
        ]) {
          mesh(body, new T.TorusGeometry(radius, rad, 6, cheap ? 18 : 40), m, x, y, z)
        }
        ball(lightRed, 0.041, 0.041, 0.022, x, y, -2.389)
        if (!cheap)
          for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8
            ball(
              stop,
              0.004,
              0.004,
              0.003,
              x + (r - 0.011) * Math.sin(a),
              y + (r - 0.011) * Math.cos(a),
              -2.407,
            )
          }
      }
    } else if (model === 1) {
      for (let k = 0; k < 9; k++) {
        const u = 0.326 + k * 0.064
        line(
          stop,
          side([
            [u, h - 0.035, -2.39],
            [u + 0.041, h + 0.054, -2.391],
          ]),
          0.008,
        )
      }
    } else {
      band(
        stop,
        [
          [0.24, h + 0.068, -2.39],
          [0.771, h + 0.068, -2.39],
          [0.934, h + 0.077, -2.298],
          [1.004, h + 0.098, -2.144],
        ],
        0.009,
      )
    }
    for (const x of model === 0 ? [0.659, 0.843] : [0.753]) {
      mesh(body, new T.TorusGeometry(0.081, 0.008, 8, 32), silver, s * x, 0.248, -2.477)
      mesh(body, new T.TorusGeometry(0.064, 0.004, 6, 28), dark, s * x, 0.248, -2.479)
    }
    band(
      carbon,
      [
        [0.542, 0.182, 2.406],
        [0.625, 0.147, 2.409],
        [0.96, 0.144, 2.4],
        [1.001, 0.16, 2.177],
        [1.02, 0.185, 1.903],
      ],
      0.023,
    )
    band(
      paint,
      [
        [0.541, 0.398, 2.377],
        [0.604, 0.457, 2.361],
        [0.778, 0.462, 2.338],
        [0.893, 0.469, 2.31],
        [0.973, 0.47, 2.114],
      ],
      0.022,
    )
    if (model === 1 || model === 3) {
      band(
        carbon,
        [
          [1.041, 0.685, -0.916],
          [1.034, 0.587, -0.515],
          [1.012, 0.464, 0.185],
          [1.006, 0.418, 0.511],
        ],
        0.014,
      )
      for (let i = 0; i < 3; i++)
        band(
          dark,
          [
            [1.049, 0.335 + i * 0.078, -0.906],
            [1.04, 0.385 + i * 0.054, -0.696],
            [1.032, 0.408 + i * 0.048, -0.53],
          ],
          0.011,
        )
    }
    // Sill blades and side scallops
    band(
      carbon,
      [
        [1.072, 0.194, -0.992],
        [1.04, 0.124, -0.487],
        [1.029, 0.12, 0.559],
        [1.074, 0.159, 0.951],
      ],
      0.019,
    )
    band(
      paint,
      [
        [1.067, 0.217, -0.912],
        [0.997, 0.248, -0.168],
        [0.997, 0.293, 0.48],
        [1.042, 0.335, 0.908],
      ],
      0.013,
    )
    if (cheap) continue
    // Flush door pull, repeater and shark-gill vents
    ball(dark, 0.016, 0.028, 0.113, s * 0.99, 0.69, -0.55)
    box(silver, 0.021, 0.014, 0.162, s * 1.005, 0.693, -0.559)
    band(
      lamp,
      [
        [1.121, 0.938, 0.688],
        [1.194, 0.94, 0.674],
        [1.227, 0.946, 0.633],
      ],
      0.004,
    )
    if (model !== 1)
      for (let k = 0; k < 3; k++) {
        let z = 0.919 - 0.064 * k
        band(
          carbon,
          [
            [1.02 - 0.006 * k, 0.684, z],
            [1.008 - 0.006 * k, 0.603, z - 0.025],
            [0.993 - 0.005 * k, 0.53, z - 0.058],
          ],
          0.016,
        )
        band(
          dark,
          [
            [1.029 - 0.006 * k, 0.684, z - 0.017],
            [1.017 - 0.006 * k, 0.612, z - 0.04],
            [0.999 - 0.005 * k, 0.53, z - 0.07],
          ],
          0.004,
        )
      }
    const fy = nose - 0.126
    if (model !== 2)
      for (let i = 0; i < 3; i++) {
        const x = s * (0.619 + i * 0.094),
          y = fy - 0.041 + i * 0.012,
          z = 2.375 - 0.011 * i
        mesh(body, new T.TorusGeometry(0.036, 0.005, 7, 28), dark, x, y, z + 0.028)
        mesh(body, new T.TorusGeometry(0.031, 0.0027, 6, 28), lamp, x, y, z + 0.031)
      }
    if (model !== 2)
      band(
        lamp,
        [
          [0.498, fy - 0.016, 2.382],
          [0.72, fy + 0.022, 2.372],
          [0.885, fy + 0.061, 2.332],
          [1.013, nose + 0.062, 1.956],
        ],
        0.005,
      )
    if (model === 2) {
      for (let dx of [-1, 1])
        for (let dy of [-1, 1])
          ball(
            lamp,
            0.022,
            0.015,
            0.017,
            s * (0.751 + dx * 0.045),
            0.76 + dy * 0.019,
            2.198 - dy * 0.02,
          )
    }
    for (let j = 0; j < 2; j++) {
      const z = 2.097 - 0.08 * j
      band(
        carbon,
        [
          [0.917, 0.234 + 0.068 * j, 2.31],
          [1.004, 0.26 + 0.068 * j, z],
          [1.04, 0.302 + 0.068 * j, 1.911],
        ],
        0.013,
      )
    }
  }
  if (!cheap) {
    const badge = std(0xffffff, 0.22, 0.46)
    badge.map = decal(
      'brand' + model,
      (c, w, h) => {
        c.fillStyle = '#11131b'
        c.fillRect(0, 0, w, h)
        c.fillStyle = 'white'
        c.font = 'italic 900 60px sans-serif'
        c.textAlign = 'center'
        c.fillText(['R • 35', 'V 12', 'GT • S', 'RX • 7'][model], w / 2, 75)
      },
      272,
      104,
    )
    mesh(body, new T.PlaneGeometry(0.165, 0.049), badge, 0.34, h + 0.029, -2.384, 0, Math.PI)
    for (let i = -6; i <= 6; i++) box(black, 0.012, 0.159, 0.009, i * 0.069, 0.287, 2.385)
  }
}
