import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mesh, panel, plate, std, tube, vec } from './geometry'
import { decal, surface } from '../world/textures'

export function exteriorHardware(body, model, detailed, { paint, carbon, black, silver }) {
  const opening = std(0x171b22, 0.31, 0.45)
  const wire = std(0x4d535c, 0.81, 0.35)
  const radius = detailed ? 0.019 : 0.034
  // Hexagonal wires cross an open space in front of the recessed radiator core.
  for (
    let column = -Math.floor(0.47 / (radius * 1.5));
    column <= Math.floor(0.47 / (radius * 1.5));
    column++
  ) {
    for (let row = -4; row <= 4; row++) {
      const x = column * radius * 1.5
      const y = 0.28 + (row + (column % 2 !== 0 ? 0.5 : 0)) * radius * Math.sqrt(3)
      if (y - radius < 0.191 || y + radius > 0.367) continue
      const point = (index) =>
        vec(
          x + radius * Math.cos((Math.PI * index) / 3),
          y + radius * Math.sin((Math.PI * index) / 3),
          2.396 + 0.009 * (1 - 4 * x * x),
        )
      for (let k = 0; k < 3; k++) {
        const a = point(k),
          b = point(k + 1)
        const rod = mesh(
          body,
          new T.CylinderGeometry(0.0019, 0.0028, a.distanceTo(b) + 0.001, 4),
          wire,
          ...a.clone().lerp(b, 0.5),
        )
        rod.quaternion.setFromUnitVectors(vec(0, 1, 0), b.sub(a).normalize())
      }
    }
  }

  const handle = new RoundedBoxGeometry([0.153, 0.126, 0.168, 0.151][model], 0.024, 0.025, 2, 0.011)
  const recess = new RoundedBoxGeometry(0.203, 0.043, 0.016, 2, 0.007)
  const glass = new T.MeshPhysicalMaterial({
    ...surface('glass'),
    normalScale: new T.Vector2(0.08, 0.08),
    color: 0xc4d8e6,
    metalness: 1,
    roughness: 0.047,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.28,
  })
  for (const sign of [-1, 1]) {
    const z = [-0.606, -0.493, -0.65, -0.58][model]
    const y = [0.735, 0.714, 0.744, 0.723][model]
    const pick = new T.Raycaster(vec(sign * 1.4, y, z), vec(-sign, 0, 0))
    body.updateMatrixWorld(true)
    const hit = pick.intersectObjects(
      body.children.filter((o) => o.material === paint),
      false,
    )[0]
    const skin = hit?.point.x ?? sign * 0.981
    const handlePaint = model < 2 ? paint : silver
    mesh(body, recess.clone(), opening, skin + sign * 0.002, y, z, 0, (sign * Math.PI) / 2)
    mesh(
      body,
      handle.clone(),
      handlePaint,
      skin + sign * 0.015,
      y + 0.002,
      z + 0.009,
      0,
      (sign * Math.PI) / 2,
      sign * 0.036,
    )
    const edge = mesh(body, new T.SphereGeometry(1, 28, 12), black, sign * 1.095, 0.944, 0.524)
    edge.scale.set(0.131, 0.049, 0.016)
    const mirror = mesh(body, new T.SphereGeometry(1, 32, 16), glass, sign * 1.095, 0.944, 0.516)
    mirror.scale.set(0.121, 0.041, 0.013)
  }
  handle.dispose()
  recess.dispose()

  const fins = [7, 9, 9, 5][model]
  for (let i = 0; i < fins; i++) {
    const x = (i / (fins - 1) - 0.5) * 1.11
    // Extrude the tapered side profile through the thickness of the carbon vane.
    const fin = plate(
      body,
      carbon,
      [
        [-2.52, 0.173],
        [-2.49, 0.086],
        [-2.23, 0.102],
        [-1.91, 0.158],
        [-1.97, 0.243],
        [-2.35, 0.206],
      ],
      0,
      0.014,
      0.006,
    )
    fin.rotation.y = -Math.PI / 2
    fin.position.x = x
    tube(
      body,
      silver,
      [
        [x, 0.097, -2.467],
        [x, 0.117, -2.237],
        [x, 0.147, -2.044],
      ],
      0.0025,
    )
  }
  panel(
    body,
    carbon,
    [-0.84, -0.58, 0, 0.58, 0.84].map((x) => [
      [x, 0.1 + 0.11 * Math.abs(x), -1.87],
      [x, 0.121, -2.16],
      [x, 0.206, -2.472 + 0.07 * Math.abs(x)],
    ]),
  )
}

export function cockpitHardware(body, wheel, model, { black, dark, silver, carbon }) {
  const belt = std([0x8c172c, 0x494c56, 0xc23a1c, 0x513070][model], 0.04, 0.88, 'fabric')
  mesh(
    body,
    new T.CylinderGeometry(0.047, 0.05, 0.23, 20),
    black,
    0.4,
    0.783,
    0.274,
    Math.PI / 2 + 0.31,
  )
  mesh(
    body,
    new T.CylinderGeometry(0.051, 0.055, 0.073, 24),
    dark,
    0.4,
    0.816,
    0.174,
    Math.PI / 2 + 0.31,
  )
  for (const s of [-1, 1]) {
    plate(
      wheel,
      carbon,
      [
        [0.082, 0.035],
        [0.128, 0.104],
        [0.156, 0.098],
        [0.149, 0.068],
        [0.123, 0.013],
      ].map(([x, y]) => [s * x, y]),
      0.023,
      0.008,
      0.003,
    )
    mesh(
      wheel,
      new RoundedBoxGeometry(0.019, 0.047, 0.01, 1, 0.004),
      silver,
      s * 0.132,
      0.073,
      0.021,
      0,
      0,
      -s * 0.43,
    )
  }
  for (const seat of [-0.398, 0.398]) {
    for (const s of [-1, 1]) {
      const path = [
        [seat + s * 0.133, 1.015, -0.517],
        [seat + s * 0.133, 0.942, -0.442],
        [seat + s * 0.12, 0.832, -0.425],
        [seat + s * 0.08, 0.69, -0.389],
        [seat + s * 0.022, 0.624, -0.214],
      ]
      panel(
        body,
        belt,
        path.map(([x, y, z]) => [
          [x - 0.026, y, z],
          [x + 0.026, y, z],
        ]),
      )
      mesh(
        body,
        new RoundedBoxGeometry(0.062, 0.04, 0.019, 2, 0.005),
        silver,
        seat + s * 0.126,
        0.866,
        -0.411,
      )
      tube(
        body,
        belt,
        [
          [seat + s * 0.207, 0.592, -0.35],
          [seat + s * 0.15, 0.598, -0.213],
          [seat, 0.61, -0.211],
        ],
        0.016,
        true,
      )
    }
    mesh(body, new RoundedBoxGeometry(0.081, 0.063, 0.029, 2, 0.008), black, seat, 0.628, -0.203)
    mesh(body, new RoundedBoxGeometry(0.038, 0.03, 0.007, 2, 0.003), silver, seat, 0.635, -0.185)
  }
  const screen = new T.MeshBasicMaterial({
    map: decal(
      'centre-telemetry',
      (c, w, h) => {
        c.fillStyle = '#061017'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#87e8fa'
        c.font = '600 25px monospace'
        c.fillText('FUJI / TELEMETRY', 14, 38)
        c.strokeStyle = '#285b63'
        c.strokeRect(14, 50, 148, 60)
        c.strokeStyle = '#7ededa'
        c.beginPath()
        for (let i = 0; i < 50; i++) c.lineTo(17 + i * 2.85, 98 - i * 0.69 + 5 * Math.sin(i * 0.27))
        c.stroke()
        c.font = '600 17px monospace'
        c.fillStyle = '#f8ba6e'
        c.fillText('OIL  94°', 171, 75)
        c.fillText('MAP  01', 171, 100)
      },
      272,
      128,
    ),
  })
  const center = -0.09
  mesh(body, new RoundedBoxGeometry(0.234, 0.119, 0.039, 2, 0.012), black, center, 0.648, 0.309, -0.17)
  mesh(body, new T.PlaneGeometry(0.21, 0.097), screen, center, 0.648, 0.284, 0.17, Math.PI)
  for (let i = 0; i < 3; i++) {
    const x = center + (i - 1) * 0.059
    mesh(body, new T.CylinderGeometry(0.018, 0.021, 0.022, 14), dark, x, 0.569, 0.289, Math.PI / 2)
    mesh(body, new T.TorusGeometry(0.019, 0.002, 5, 16), silver, x, 0.569, 0.276)
  }
  tube(
    body,
    silver,
    [
      [0.017, 0.51, -0.079],
      [0.012, 0.653, -0.059],
      [-0.008, 0.679, -0.045],
    ],
    0.009,
    true,
  )
  mesh(body, new RoundedBoxGeometry(0.047, 0.054, 0.047, 2, 0.012), black, -0.008, 0.683, -0.045)
}
