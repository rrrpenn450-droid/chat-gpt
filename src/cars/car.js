import { bodyRain } from './rainBeads'
import { exteriorHardware, cockpitHardware } from './hardware'
import { finish } from './finish'
import { windscreen } from './windscreen'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mesh, vec, plate, panel, tube, std, batch } from './geometry'
import { details, shapeShell, loft } from './coachwork'
import { driver } from './driver'
import { wheels } from './wheels'
import { surface, decal, canvas } from '../world/textures'
const H = Math.PI / 2,
  signs = [-1, 1]
export function paintCar(car, { color, paint, livery = 1 }) {
  car.setLivery?.(livery)
  const m = car.paint
  m.color.set(color)
  m.roughness = [0.148, 0.204, 0.16, 0.68][paint]
  m.metalness = [0.69, 0.86, 0.76, 0.35][paint]
  m.iridescence = paint === 2 ? 1 : 0
  m.clearcoat = paint === 3 ? 0.18 : 1
  m.map = paint === 3 ? surface('carbon').map : null
  m.needsUpdate = true
}
export function makeCar(model, options, cheap = false) {
  const car = new T.Group(),
    body = new T.Group()
  car.add(body)
  car.body = body
  const hyper = model === 1,
    gt = model === 2,
    drift = model === 3,
    jdm = !model
  const paint = (car.paint = new T.MeshPhysicalMaterial({
    color: options.color,
    metalness: 0.85,
    clearcoat: 1,
    roughness: 0.12,
    clearcoatRoughness: 0.05,
    side: T.DoubleSide,
    envMapIntensity: 1.55,
  }))
  paintCar(car, options)
  const black = std(0x090b0f, 0.3, 0.44),
    dark = std(0x242631, 0.65, 0.32),
    silver = std(0xb9c3cf, 0.87, 0.23),
    carbon = new T.MeshStandardMaterial({
      ...surface('carbon'),
      roughness: 0.5,
      metalness: 0.56,
      side: T.DoubleSide,
    })
  if (!cheap) {
    const flakes = decal(
      'flake',
      (c, w, h) => {
        const im = c.createImageData(w, h)
        for (let i = 0; i < w * h; i++) {
          im.data.set([128 + Math.random() * 52 - 26, 128 + Math.random() * 52 - 26, 255, 255], i * 4)
        }
        c.putImageData(im, 0, 0)
      },
      256,
      256,
    )
    flakes.colorSpace = T.NoColorSpace
    flakes.repeat.set(8, 6)
    paint.normalMap = flakes
    paint.normalScale.set(0.115, 0.115)
  }
  const glass = (car.glass = std(0x102039, 0.48, 0.085))
  glass.transparent = true
  glass.opacity = cheap ? 1 : 0.886
  glass.depthWrite = false
  const lamp = (car.lamp = new T.MeshBasicMaterial({
    color: new T.Color(2, 3.8, 5),
    side: T.DoubleSide,
  }))
  const stop = (car.stop = new T.MeshBasicMaterial({
    color: new T.Color(2, 0.012, 0.014),
    side: T.DoubleSide,
  }))
  const box = (m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.012) =>
    mesh(
      body,
      cheap ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r),
      m,
      x,
      y,
      z,
      rx,
      ry,
      rz,
    )
  const ball = (m, w, h, d, x, y, z) => {
    let o = mesh(body, new T.SphereGeometry(1, cheap ? 8 : 18, 10), m, x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  const line = (m, p, r, s) => tube(body, m, p, r, s)
  const face = (m, pts, z, d, b) => plate(body, m, pts, z, d, b)
  const curve = (a, t) => a.getPoint(t)
  // Longitudinal stations: distance, half beam, shoulder height and crown.
  const nose = hyper ? 0.562 : gt ? 0.658 : drift ? 0.648 : 0.769,
    rear = gt ? 0.845 : hyper ? 0.796 : 0.85
  const stations = [
    [-2.31, 0.86, rear - 0.08, rear - 0.045],
    [-2.19, 1, rear, rear],
    [-1.85, 1.055, 0.865, rear + 0.035],
    [-1.41, 1.072, 0.895, 0.903],
    [-0.96, 1.018, 0.846, 0.872],
    [-0.45, 0.983, 0.808, 0.843],
    [0.27, 0.99, 0.798, 0.834],
    [0.82, 1.016, 0.812, 0.84],
    [1.39, 1.065, gt ? 0.885 : 0.848, hyper ? 0.695 : 0.806],
    [1.74, 1.052, 0.811, hyper ? 0.655 : 0.774],
    [2.12, 0.986, nose + 0.007, nose - 0.006],
    [2.32, 0.861, nose - 0.069, nose - 0.078],
  ]
  const profile = new T.CatmullRomCurve3(stations.map((a) => vec(...a.slice(0, 3)))),
    crown = new T.CatmullRomCurve3(stations.map((a) => vec(a[0], a[3], 0)))
  const count = cheap ? 72 : 202
  const rows = []
  for (let i = 0; i <= count; i++) {
    const { x: z, y: w, z: h } = curve(profile, i / count),
      mid = curve(crown, i / count).y
    const d = Math.abs(Math.abs(z) - 1.41),
      cut = d < 0.415 ? 0.357 + Math.sqrt(0.415 ** 2 - d ** 2) : 0.126
    const half = [
      [0, mid],
      [0.36, mid - 0.009],
      [0.49, mid - 0.019],
      [0.57, mid - 0.03],
      [0.63, mid - 0.021],
      [0.713 * w, mid * 0.34 + h * 0.66 - 0.012],
      [0.765 * w, h - 0.005],
      [0.84 * w, h + 0.012],
      [0.89 * w, h - 0.002],
      [0.94 * w, h - 0.021],
      [0.966 * w, h - 0.037],
      [0.994 * w, h - 0.072],
      [w, Math.max(cut, h - 0.117)],
      [w - 0.01, Math.max(cut, h - 0.166)],
      [w - 0.022, Math.max(cut, 0.558)],
      [w - 0.041, Math.max(cut, 0.452)],
      [w - 0.039, Math.max(cut, 0.397)],
      [w - 0.025, Math.max(cut, 0.346)],
      [w - 0.014, Math.max(cut, 0.29)],
      [w - 0.016, Math.max(cut, 0.211)],
      [w - 0.036, cut],
      [0.76, cut - 0.008],
    ]
    const row = half
      .slice(1)
      .reverse()
      .map(([x, y]) => [-x, y, z])
      .concat(half.map(([x, y]) => [x, y, z]))
    rows.push(row)
  }
  // Leave the central floor open for the steering column and seats.
  const back = rows.findIndex((row) => row[0][2] > -1.42),
    front = rows.findIndex((row) => row[0][2] > 0.69)
  panel(body, paint, rows.slice(0, back + 1))
  panel(body, paint, rows.slice(front))
  const center = rows.slice(back, front + 1)
  panel(
    body,
    paint,
    center.map((row) => row.slice(0, 16)),
  )
  panel(
    body,
    paint,
    center.map((row) => row.slice(-16)),
  )
  box(black, 1.52, 0.16, 2.25, 0, 0.342, -0.36)
  for (let s of signs) box(black, 0.142, 0.46, 2.25, s * 0.747, 0.6, -0.36)
  box(black, 1.55, 0.479, 0.302, 0, 0.646, -1.34)
  for (const row of [rows[0], rows[count]]) {
    const cap = row.slice(8, -8)
    panel(body, paint, [
      cap,
      ...[0.92, 0.76, 0.53, 0.26, 0.06, 0].map((k) =>
        cap.map(([x, y, z]) => [
          x * (1 + 0.043 * Math.sin(k * 3.14)),
          0.124 + k * (y - 0.124),
          z + Math.sign(z) * 0.013 * Math.sin(k * 3.14),
        ]),
      ),
    ])
    for (const sign of signs) {
      const f = sign === 1 ? row.slice(-9) : row.slice(0, 9).reverse()
      panel(body, paint, [
        f,
        f.map(([x, y, z], i) => [f[0][0], 0.124 + (f[0][1] - 0.124) * (1 - i / 8), z]),
      ])
    }
  }
  box(black, 1.59, 0.18, 4, 0, 0.218, 0)
  const roof = [1.322, 1.19, 1.313, 1.263][model],
    base = hyper ? 1.236 : 0.958
  const roofRear = [-0.867, -0.82, -0.732, -0.78][model],
    roofFront = hyper ? 0.29 : 0.078
  // Curved windshield, rear glass, metal roof and A-pillars
  const section = (z, h, w, bow, bulge) =>
    Array.from({ length: 19 }, (_, i) => {
      const f = (i - 9) / 9
      return [w * f, h + bow * (1 - f * f), z + bulge * (1 - f * f)]
    })
  const cab = [
    section(base, 0.817, 0.835, 0.02, 0.105),
    section((base + roofFront) * 0.5, roof * 0.5 + 0.423, 0.766, 0.044, 0.091),
    section(roofFront, roof - 0.073, 0.64, 0.06, 0.058),
    section(roofFront - 0.107, roof - 0.042, 0.655, 0.049, 0.036),
    section(-0.501, roof - 0.032, 0.66, 0.048, 0),
    section(roofRear, roof - 0.079, 0.615, 0.051, -0.079),
    section(-1.36, roof * 0.5 + 0.409, 0.702, 0.046, -0.06),
    section(hyper ? -1.731 : -1.907, 0.86, 0.814, 0.04, -0.079),
  ]
  loft(body, glass, cab, cheap ? 2 : 6, 0, 2)
  loft(body, hyper ? carbon : paint, cab, cheap ? 2 : 6, 2, 5)
  loft(body, glass, cab, cheap ? 2 : 6, 5, 7)
  if (!cheap) {
    const trim = std(0x282832, 0.02, 0.92)
    trim.emissive.set(0x11131b)
    loft(
      body,
      trim,
      cab.map((row) => row.map(([x, y, z]) => [x * 0.99, y - 0.012, z])),
      6,
      2,
      5,
    )
    line(
      trim,
      cab[2].map(([x, y, z]) => [x * 0.99, y - 0.015, z - 0.006]),
      0.008,
      true,
    )
    line(
      dark,
      cab[2].map(([x, y, z]) => [x * 0.99, y - 0.019, z - 0.012]),
      0.0028,
      true,
    )
    for (let s of signs)
      line(
        black,
        cab.slice(0, 4).map((row) => {
          const [x, y, z] = row[s > 0 ? 18 : 0]
          return [x * 0.985, y - 0.011, z - 0.008]
        }),
        0.031,
        true,
      )
  }
  for (const i of [0, 2, 5, 7]) line(black, cab[i], 0.016)
  for (const s of signs) {
    const edge = cab.map((row) => row[s > 0 ? 18 : 0])
    const sill = edge.map(([x, y, z]) => [
      s * (0.854 + 0.036 * Math.abs(z)),
      0.815 + 0.02 * Math.abs(z),
      z,
    ])
    const sides = edge.map((p, i) => [p, sill[i]])
    loft(body, glass, sides, cheap ? 2 : 6, 0, 5)
    loft(body, paint, sides, cheap ? 2 : 6, 5, 7)
    line(black, sides[5], 0.014)
    line(black, sill, 0.02, true)
    line(black, edge, 0.03, true)
    line(
      paint,
      edge.map(([x, y, z]) => [x + s * 0.013, y + 0.01, z]),
      0.027,
      true,
    )
    line(
      black,
      [
        [s * 0.67, roof - 0.06, -0.66],
        [s * 0.89, 0.827, -0.78],
      ],
      0.032,
    )
    line(
      black,
      [
        [s * 0.87, 0.844, 0.672],
        [s * 1.086, 0.929, 0.608],
      ],
      0.035,
    )
    ball(black, 0.151, 0.06, 0.083, s * 1.095, 0.94, 0.611)
    ball(paint, 0.152, 0.054, 0.084, s * 1.095, 0.963, 0.614)
    // Wide arches with a rolled outer lip and fasteners
    for (const z of [-1.41, 1.41]) {
      const arc = Array.from({ length: 33 }, (_, i) => {
        const a = -0.42 + (i * (Math.PI + 0.84)) / 32
        return [0.399, 0.423, 0.46].map((r, j) => [
          s * (1.076 + 0.017 * Math.sin(a) - (j === 2 ? 0.045 : 0)),
          0.36 + r * Math.sin(a),
          z + r * Math.cos(a),
        ])
      })
      panel(body, paint, arc)
      line(
        black,
        arc.map((r) => r[0]),
        0.009,
      )
      if (!cheap && (jdm || drift))
        for (let i = 4; i <= 28; i += 4) ball(dark, 0.006, 0.012, 0.012, ...arc[i][1])
    }
    line(
      black,
      [
        [s * 1.014, 0.73, -0.84],
        [s * 0.981, 0.44, -0.783],
        [s * 0.981, 0.235, -0.655],
        [s * 0.994, 0.235, 0.787],
        [s * 1.018, 0.71, 0.86],
        [s * 0.89, 0.824, 0.718],
      ],
      0.006,
    )
    box(dark, 0.027, 0.028, 0.193, s * 0.987, 0.679, -0.565)
    box(carbon, 0.165, 0.086, 2.1, s * 0.977, 0.134, 0, 0, 0, 0, 0.026)
    line(
      paint,
      [
        [s * 1.039, 0.212, -0.953],
        [s * 1.019, 0.175, 0.094],
        [s * 1.043, 0.21, 0.97],
      ],
      0.024,
      true,
    )
    if (hyper || drift)
      panel(body, black, [
        [
          [s * 1.045, 0.682, -0.94],
          [s * 1.018, 0.57, -0.417],
        ],
        [
          [s * 1.043, 0.243, -0.945],
          [s * 1.02, 0.37, -0.629],
        ],
      ])
    // Hood ducts and seam
    line(
      dark,
      [
        [s * 0.664, 0.837, 0.97],
        [s * 0.647, hyper ? 0.746 : 0.807, 1.364],
        [s * 0.584, hyper ? 0.662 : 0.773, 1.772],
        [s * 0.458, nose - 0.037, 2.23],
      ],
      0.005,
      true,
    )
    if (!gt) {
      const y = hyper ? 0.708 : 0.799
      box(black, 0.19, 0.015, 0.366, s * 0.389, y, 1.46, hyper ? 0.188 : 0.095, s * 0.19, 0, 0.007)
      for (let i = 0; i < 4; i++)
        box(
          dark,
          0.177,
          0.017,
          0.024,
          s * (0.415 - i * 0.011),
          y + 0.025 - i * (hyper ? 0.012 : 0.006),
          1.367 + i * 0.067,
          0.3,
          s * 0.19,
        )
    } else
      for (let i = 0; i < 5; i++)
        box(black, 0.144, 0.016, 0.044, s * 0.9, 0.881 - i * 0.006, 1.39 + i * 0.06, 0.15)
  }
  // Front fascia
  const grill = std(0x15171b)
  grill.map = decal('mesh', (c, w, h) => {
    c.fillStyle = '#444'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 12)
      for (let x = 0; x < w; x += 12) {
        c.fillStyle = '#fff'
        c.fillRect(x, y, 10, 9)
      }
  })
  face(
    carbon,
    [
      [-0.99, 0.105],
      [-0.78, 0.084],
      [0.78, 0.084],
      [0.99, 0.105],
      [0.94, 0.137],
      [-0.94, 0.137],
    ],
    2.024,
    0.353,
    0.011,
  )
  const fy = nose - 0.126
  face(
    black,
    [
      [-0.623, 0.163],
      [-0.547, 0.39],
      [-0.467, fy],
      [0.467, fy],
      [0.547, 0.39],
      [0.623, 0.163],
    ],
    2.32,
    0.035,
    0.014,
  )
  face(
    grill,
    [
      [-0.545, 0.19],
      [-0.491, 0.361],
      [0.491, 0.361],
      [0.545, 0.19],
    ],
    2.356,
    0.009,
  )
  for (let i = 0; i < 7; i++) box(dark, 0.928, 0.009, 0.011, 0, 0.2 + i * 0.024, 2.374)
  box(dark, 1.124, 0.054, 0.04, 0, 0.394, 2.363)
  for (let s of signs) {
    const poly = (m, p, z = 0.0, d = 0.02) =>
      face(
        m,
        p.map(([x, y]) => [x * s, y]),
        z,
        d,
      )
    poly(
      paint,
      [
        [0.555, 0.145],
        [0.874, 0.137],
        [0.875, 0.436],
        [0.846, 0.489],
        [0.614, 0.476],
      ],
      2.167,
      0.137,
    )
    poly(
      black,
      [
        [0.662, 0.185],
        [0.636, 0.429],
        [0.862, 0.413],
        [0.869, 0.226],
      ],
      2.308,
    )
    for (let i = 0; i < 3; i++)
      box(carbon, 0.239, 0.023, 0.037, s * 0.761, 0.225 + i * 0.065, 2.335, 0.16)
    poly(
      paint,
      [
        [0.572, 0.408],
        [0.657, 0.16],
        [0.616, 0.156],
        [0.518, 0.381],
      ],
      2.337,
    )
    if (gt) {
      ball(black, 0.169, 0.103, 0.207, s * 0.752, 0.72, 2.03)
      line(
        lamp,
        Array.from({ length: 25 }, (_, i) => [
          s * (0.754 + 0.131 * Math.cos((i * Math.PI) / 12)),
          0.745 + 0.063 * Math.sin((i * Math.PI) / 12),
          2.095 - 0.1 * Math.sin((i * Math.PI) / 12),
        ]),
        0.014,
      )
    } else {
      const top = [
        [0.486, fy - 0.014, 2.365],
        [0.688, fy + 0.017, 2.355],
        [0.88, fy + 0.052, 2.315],
        [0.994, nose + 0.046, 2.063],
        [1.026, nose + 0.06, 1.906],
      ]
      const bot = [
        [0.536, fy - 0.134, 2.368],
        [0.69, fy - 0.128, 2.354],
        [0.872, fy - 0.091, 2.311],
        [0.996, nose - 0.049, 2.06],
        [1.026, nose + 0.06, 1.906],
      ]
      const side = (a) => a.map(([x, y, z]) => [s * x, y, z])
      panel(body, black, [side(top), side(bot)])
      line(dark, side(top), 0.015)
      line(dark, side(bot), 0.015)
      line(
        lamp,
        side([
          [0.509, fy - 0.047, 2.379],
          [0.557, fy - 0.111, 2.378],
          [0.865, fy - 0.068, 2.339],
          [0.993, nose - 0.006, 2.093],
          [1.023, nose + 0.049, 1.93],
        ]),
        0.012,
      )
      for (let i = 0; i < 3; i++) {
        let x = s * (0.619 + i * 0.094),
          y = fy - 0.041 + i * 0.012,
          z = 2.375 - 0.011 * i
        ball(silver, 0.041, 0.039, 0.023, x, y, z)
        ball(lamp, 0.027, 0.024, 0.016, x, y, z + 0.016)
      }
    }
  }
  face(
    silver,
    [
      [-0.052, 0.521],
      [0, 0.46],
      [0.052, 0.521],
    ],
    2.36,
  )
  face(
    stop,
    [
      [-0.031, 0.513],
      [0, 0.484],
      [0.031, 0.513],
    ],
    2.376,
  )
  // Tail, diffuser and exhaust
  panel(
    body,
    black,
    Array.from({ length: 41 }, (_, j) => {
      const x = j / 20 - 1
      return [
        [x * 0.924, rear - 0.101, -2.308],
        [x * 0.944, rear - 0.131, -2.36],
        [x * 0.944, rear - 0.283, -2.36],
        [x * 0.916, rear - 0.329, -2.32],
      ]
    }),
  )
  box(carbon, 1.876, 0.195, 0.336, 0, 0.214, -2.223)
  const plateMat = new T.MeshBasicMaterial({
    map: decal(
      'name',
      (c, w, h) => {
        c.fillStyle = '#ededeb'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#151520'
        c.font = 'italic 900 78px sans-serif'
        c.textAlign = 'center'
        c.fillText('FJ • 3776', 256, 100)
      },
      512,
      144,
    ),
  })
  mesh(body, new T.PlaneGeometry(0.461, 0.131), plateMat, 0, rear - 0.224, -2.369, 0, Math.PI)
  const exhaust = std(0x7373bf, 0.79, 0.19)
  car.flames = []
  for (const s of signs) {
    if (jdm)
      for (let j of [0, 1]) {
        const x = s * (0.508 + j * 0.226),
          y = rear - 0.209
        mesh(body, new T.TorusGeometry(0.081, 0.019, 8, 32), stop, x, y, -2.368)
        ball(dark, 0.061, 0.061, 0.02, x, y, -2.371)
      }
    else
      for (let j = 0; j < 2; j++)
        line(
          stop,
          [
            [s * 0.292, rear - 0.218 + j * 0.052, -2.372],
            [s * 0.82, rear - 0.213 + j * 0.052, -2.372],
            [s * 0.958, rear - 0.192 + j * 0.052, -2.19],
          ],
          0.016,
        )
    if (!drift) {
      const pts = [
        [s * 0.585, 0.733, -1.902],
        [s * 0.582, 0.99, -2.113],
        [s * 0.58, 1.083, -2.095],
      ]
      line(jdm ? silver : black, pts, 0.024)
      line(black, [[s * 0.585, 0.78, -2.136], pts[1]], 0.017)
    }
    for (const x of jdm ? [0.659, 0.843] : [0.753]) {
      mesh(body, new T.CylinderGeometry(0.089, 0.078, 0.236, 20), exhaust, s * x, 0.248, -2.352, H)
      mesh(body, new T.CylinderGeometry(0.073, 0.073, 0.012, 20), black, s * x, 0.248, -2.47, H)
      const f = mesh(
        body,
        new T.ConeGeometry(0.076, 0.605, 10),
        new T.MeshBasicMaterial({ color: new T.Color(0.14, 1.7, 6), transparent: true, opacity: 0.88 }),
        s * x,
        0.248,
        -2.751,
        -H,
      )
      body.remove(f)
      car.flames.push(f)
    }
  }
  box(stop, 0.432, 0.019, 0.027, 0, 0.905, -1.862)
  if (drift) {
    box(silver, 1.139, 0.208, 0.106, 0, 0.398, -2.379)
    for (let i = 0; i < 10; i++) box(dark, 1.115, 0.009, 0.031, 0, 0.307 + i * 0.02, -2.445)
    line(
      silver,
      [
        [-0.84, 0.395, -2.401],
        [-0.513, 0.438, -2.493],
        [0.513, 0.438, -2.493],
        [0.84, 0.395, -2.401],
      ],
      0.035,
    )
  } else {
    const wing = (car.wing = new T.Group())
    body.add(wing)
    wing.position.set(0, 1.084, -2.091)
    mesh(wing, new RoundedBoxGeometry(2.093, 0.055, 0.308, 2, 0.023), carbon)
    for (let s of signs)
      plate(
        wing,
        carbon,
        [
          [-0.16, -0.077],
          [0.16, -0.084],
          [0.12, 0.057],
          [-0.14, 0.093],
        ],
        0,
        0.02,
      ).rotation.y = H
    wing.children.slice(1).forEach((o, i) => (o.position.x = signs[i] * 1.023))
  }
  if (hyper)
    for (const s of signs)
      for (let i = 0; i < 6; i++)
        box(silver, 0.16, 0.099, 0.061, s * 0.24, 0.947, -1.113 - i * 0.079, 0, 0, s * 0.44)
  if (gt) {
    ball(carbon, 0.205, 0.073, 0.369, 0, roof, -0.513)
    ball(black, 0.149, 0.046, 0.069, 0, roof + 0.017, -0.231)
    for (let s of signs)
      line(
        paint,
        [
          [s * 0.709, 0.541, -0.706],
          [s * 0.584, 1.183, -0.756],
          [-s * 0.59, 0.49, -0.796],
        ],
        0.028,
      )
  }
  details(car, model, cheap, {
    black,
    dark,
    paint,
    carbon,
    silver,
    lamp,
    stop,
    box,
    ball,
    line,
    nose,
    rear,
  })
  if (!cheap) {
    cockpit(car, model, box, ball, line, black, dark, paint, silver, carbon)
    // Machined grille surround, sill endplates, splitters and red tow eye.
    const warm = std(0xd4b478, 0.78, 0.27)
    for (let s of signs) {
      for (let i = 0; i < 6; i++)
        box(dark, 0.126, 0.014, 0.028, s * 0.784, 0.226 + i * 0.032, 2.371, 0.17, -s * 0.075)
      line(
        silver,
        [
          [s * 0.934, 0.317, 2.24],
          [s * 0.888, 0.218, 2.35],
          [s * 0.844, 0.188, 2.38],
          [s * 0.653, 0.182, 2.39],
          [s * 0.59, 0.214, 2.38],
        ],
        0.005,
        true,
      )
      line(
        warm,
        [
          [s * 1.059, 0.133, -0.925],
          [s * 1.064, 0.122, -0.86],
          [s * 1.053, 0.122, 0.69],
          [s * 1.064, 0.156, 0.906],
        ],
        0.004,
        true,
      )
      line(
        silver,
        [
          [s * 0.875, 0.827, 0.668],
          [s * 0.836, 0.831, 0.348],
          [s * 0.853, 0.836, -0.335],
          [s * 0.89, 0.84, -0.91],
        ],
        0.005,
        true,
      )
      line(
        black,
        [
          [s * 0.873, 0.827, 0.683],
          [s * 0.846, 0.824, 0.347],
          [s * 0.863, 0.825, -0.335],
          [s * 0.891, 0.829, -0.91],
        ],
        0.011,
        true,
      )
      for (let i = 0; i < 8; i++) {
        const x = 0.3 + i * 0.079
        ball(silver, 0.006, 0.006, 0.006, s * x, 0.177, 2.416 - 0.044 * x)
      }
      if (model !== 1) {
        for (let i = 0; i < 4; i++) {
          const z = 1.258 + i * 0.087
          line(
            carbon,
            [
              [s * 0.775, 0.861, z],
              [s * 0.842, 0.866, z + 0.006],
              [s * 0.906, 0.863, z + 0.036],
            ],
            0.01,
            true,
          )
        }
      }
    }
    const red = std(0xc41324, 0.55, 0.31)
    mesh(body, new T.TorusGeometry(0.042, 0.009, 9, 28), red, -0.353, 0.292, 2.412)
    box(red, 0.02, 0.025, 0.077, -0.353, 0.333, 2.391)
  }
  exteriorHardware(body, model, !cheap, { paint, carbon, black, silver })
  batch(body)
  shapeShell(body, model)
  finish(car, model, options.livery ?? 1)
  if (!cheap) windscreen(car, cab, black, dark)
  car.rain = bodyRain(car, cheap)
  body.add(...car.flames)
  car.flames.forEach((f) => (f.visible = false))
  wheels(car, model, cheap)
  const shadow = (key, w, h, opacity) =>
    new T.MeshBasicMaterial({
      map: decal(
        key,
        (c, width, height) => {
          c.translate(width / 2, height / 2)
          c.scale(width / 2, height / 2)
          const fade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
          fade.addColorStop(0, '#06070b')
          fade.addColorStop(0.44, '#06070bef')
          fade.addColorStop(0.72, '#06070b80')
          fade.addColorStop(1, '#06070b00')
          c.fillStyle = fade
          c.fillRect(-1, -1, 2, 2)
        },
        w,
        h,
      ),
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  car.contact = mesh(
    car,
    new T.PlaneGeometry(3.55, 6.05),
    shadow('chassis-ao', 128, 256, 0.84),
    0,
    0.012,
    0,
    -H,
  )
  car.contact.renderOrder = 2
  const tyres = shadow('tyre-ao', 64, 64, 0.89)
  car.tyreShadows = car.wheels.map(({ pivot }) => {
    const o = mesh(
      car,
      new T.PlaneGeometry(0.58, 0.8),
      tyres,
      pivot.position.x,
      0.021,
      pivot.position.z,
      -H,
    )
    o.renderOrder = 2
    return o
  })
  return car
}
function cockpit(car, model, box, ball, line, black, dark, paint, silver, carbon) {
  const dashboard = canvas(384, 144, (c) => c.fillRect(0, 0, 384, 144))
  const display = new T.MeshBasicMaterial({ map: dashboard })
  mesh(car.body, new T.PlaneGeometry(0.325, 0.125), display, 0.396, 0.841, 0.34, 0, Math.PI)
  car.dashboard = dashboard
  for (let s of signs) {
    box(black, 0.537, 0.33, 0.41, s * 0.398, 0.57, -0.361)
    box(black, 0.511, 0.691, 0.156, s * 0.398, 0.756, -0.559, -0.212, 0, 0, 0.071)
    ball(black, 0.163, 0.142, 0.093, s * 0.398, 1.067, -0.646)
    for (let j of signs) box(paint, 0.045, 0.36, 0.19, s * 0.398 + j * 0.217, 0.842, -0.473, -0.2)
  }
  box(black, 1.627, 0.313, 0.44, 0, 0.71, 0.57)
  box(dark, 0.279, 0.361, 0.825, 0, 0.513, 0.071)
  box(dark, 0.367, 0.145, 0.031, 0.396, 0.841, 0.362)

  const wheel = (car.steering = new T.Group())
  wheel.position.set(0.4, 0.846, 0.145)
  car.body.add(wheel)
  cockpitHardware(car.body, wheel, model, { black, dark, silver, carbon })
  driver(car, wheel, black, dark, paint)
}
