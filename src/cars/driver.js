import * as T from 'three'
import { mesh, std, panel, tube, vec, batch, plate } from './geometry'
import { decal } from '../world/textures'

// Elliptic cross-sections along a bone, with variable thickness and a stitched cuff.
function skin(parent, m, rings, n = 16) {
  return panel(
    parent,
    m,
    rings.map(([x, y, z, rx, ry]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i * Math.PI * 2) / n
        return [x + rx * Math.cos(a), y + ry * Math.sin(a), z]
      }),
    ),
  )
}
function oval(o, m, x, y, z, w, h, d) {
  const e = mesh(o, new T.SphereGeometry(1, 14, 10), m, x, y, z)
  e.scale.set(w, h, d)
  return e
}
export function driver(car, wheel, black, dark, paint) {
  const ivory = std(0xfaf5e9, 0.09, 0.49),
    red = std(0xdf1339, 0.1, 0.51),
    metal = std(0x9aa3b0, 0.85, 0.25)
  const suede = std(0x171b23, 0, 0.81),
    pad = std(0x33394a, 0.07, 0.63)
  const blue = new T.MeshBasicMaterial({ color: 0x74d9ff })
  const body = car.body
  wheel.rotation.order = 'XYZ'
  wheel.rotation.x = 0.175
  const rim = Array.from({ length: 65 }, (_, i) => {
    let a = (i * Math.PI) / 32
    return [0.166 * Math.cos(a), Math.max(-0.139, 0.166 * Math.sin(a)), 0]
  })
  tube(wheel, black, rim, 0.019)
  tube(wheel, red, rim.slice(15, 18), 0.0204)
  tube(
    wheel,
    red,
    rim.map(([x, y, z]) => [x * 0.939, y * 0.943, z - 0.016]),
    0.0015,
  )
  for (let s of [-1, 1]) {
    const pts = [
      [0.018, 0.029],
      [0.149, 0.028],
      [0.159, -0.008],
      [0.058, -0.043],
      [0.024, -0.027],
    ]
    plate(
      wheel,
      pad,
      pts.map(([x, y]) => [x * s, y]),
      -0.016,
      0.033,
      0.005,
    )
    for (let j = 0; j < 3; j++) {
      oval(wheel, black, s * (0.066 + 0.023 * j), 0.008, -0.024, 0.011, 0.011, 0.006)
      oval(wheel, [red, blue, ivory][j], s * (0.066 + 0.023 * j), 0.008, -0.03, 0.004, 0.004, 0.0015)
    }
    tube(
      wheel,
      metal,
      [
        [s * 0.036, -0.018, -0.005],
        [s * 0.036, -0.101, 0],
        [s * 0.019, -0.132, 0],
      ],
      0.007,
      true,
    )
    oval(body, dark, 0.4 + s * 0.119, 0.855, 0.192, 0.023, 0.079, 0.011)
    tube(
      body,
      ivory,
      [
        [0.4 + s * 0.111, 0.899, 0.182],
        [0.4 + s * 0.126, 0.899, 0.182],
      ],
      0.0015,
    )
    if (s < 0)
      tube(
        body,
        ivory,
        [
          [0.4 + s * 0.119, 0.891, 0.182],
          [0.4 + s * 0.119, 0.907, 0.182],
        ],
        0.0015,
      )
  }
  for (let [m, r, z] of [
    [black, 0.056, -0.02],
    [metal, 0.044, -0.035],
    [dark, 0.041, -0.04],
  ]) {
    mesh(wheel, new T.CylinderGeometry(r, r, 0.017, 32), m, 0, 0, z, Math.PI / 2)
  }
  for (let i = 0; i < 6; i++)
    oval(
      wheel,
      metal,
      0.034 * Math.cos(i * 1.047),
      0.034 * Math.sin(i * 1.047),
      -0.05,
      0.003,
      0.003,
      0.002,
    )
  plate(
    wheel,
    red,
    [
      [-0.024, -0.011],
      [0, 0.016],
      [0.024, -0.011],
      [0.011, -0.011],
      [0, 0.002],
      [-0.011, -0.011],
    ],
    -0.051,
    0.002,
    0.001,
  )
  batch(wheel)
  const brand = new T.MeshBasicMaterial({
    map: decal(
      'fr',
      (ctx) => {
        ctx.fillStyle = '#131723'
        ctx.fillRect(0, 0, 256, 80)
        ctx.font = 'italic 900 52px sans-serif'
        ctx.fillStyle = 'white'
        ctx.fillText('FUJI', 3, 60)
        ctx.fillStyle = '#ff2740'
        ctx.fillText('RUSH', 116, 60)
      },
      256,
      80,
    ),
  })
  // Additional dashboard rails, perforated air vents, illuminated centre stack.
  for (let s of [-0.61, -0.262, 0.042, 0.69]) {
    oval(body, metal, s, 0.786, 0.347, 0.068, 0.066, 0.02)
    oval(body, black, s, 0.786, 0.34, 0.061, 0.059, 0.022)
    for (let i = -2; i <= 2; i++)
      tube(
        body,
        dark,
        [
          [s - 0.051, 0.786 + i * 0.016, 0.316],
          [s + 0.051, 0.786 + i * 0.016, 0.316],
        ],
        0.004,
      )
  }
  tube(
    body,
    red,
    [
      [-0.754, 0.86, 0.368],
      [-0.438, 0.863, 0.337],
      [0.085, 0.866, 0.343],
      [0.209, 0.889, 0.362],
    ],
    0.003,
    true,
  )
  mesh(body, new T.PlaneGeometry(0.224, 0.083), brand, -0.104, 0.783, 0.333, 0, Math.PI)
  for (let i = 0; i < 5; i++)
    oval(body, i === 4 ? red : metal, -0.21 + 0.047 * i, 0.69, 0.34, 0.017, 0.017, 0.014)
  // Hands are fixed to two grips on the rim. Sleeves follow two-segment
  // shoulder/elbow/wrist chains in body space instead of rotating with the wheel.
  const rig = new T.Group()
  body.add(rig)
  const limbs = []
  for (let side of [-1, 1]) {
    const glove = new T.Group()
    rig.add(glove)
    const pt = (x, y, z) => [x * side, y, z]
    const seam = (m, points, r) =>
      tube(
        glove,
        m,
        points.map((p) => pt(...p)),
        r,
        true,
      )
    skin(glove, suede, [
      [0.012 * side, -0.036, -0.094, 0.04, 0.036],
      [0.008 * side, -0.021, -0.063, 0.043, 0.039],
      [0.008 * side, -0.006, -0.035, 0.04, 0.051],
      [0.011 * side, 0, -0.013, 0.035, 0.053],
      [0.019 * side, 0.003, 0.008, 0.021, 0.046],
    ])
    for (let j = 0; j < 4; j++) {
      const y = 0.036 - j * 0.023
      const reach = [0.028, 0.034, 0.03, 0.021][j]
      seam(
        black,
        [
          [0.018, y, -0.027],
          [0.032, y, 0.001],
          [0.016, y, 0.029],
          [-0.01, y, 0.032],
          [-reach, y, 0.013],
        ],
        0.0118 - j * 0.0004,
      )
      seam(
        ivory,
        [
          [0.034, y, -0.026],
          [0.041, y, 0.001],
          [0.029, y, 0.023],
        ],
        0.0032,
      )
      oval(glove, pad, side * 0.024, y, -0.031, 0.017, 0.009, 0.012)
    }
    seam(
      suede,
      [
        [-0.006, -0.015, -0.055],
        [-0.025, 0.009, -0.039],
        [-0.031, 0.041, -0.017],
        [-0.025, 0.062, -0.002],
      ],
      0.0162,
    )
    seam(
      ivory,
      [
        [-0.016, 0.005, -0.059],
        [-0.032, 0.034, -0.034],
        [-0.031, 0.059, -0.014],
      ],
      0.003,
    )
    for (let j = 0; j < 3; j++)
      seam(
        j === 0 ? red : ivory,
        [
          [0.042, 0.016 - j * 0.014, -0.058],
          [0.024, 0.026 - j * 0.014, -0.069],
          [-0.008, 0.03 - j * 0.014, -0.068],
        ],
        0.004,
      )
    skin(glove, red, [
      [0.012 * side, -0.036, -0.103, 0.045, 0.04],
      [0.012 * side, -0.033, -0.081, 0.044, 0.04],
    ])
    skin(glove, ivory, [
      [0.012 * side, -0.036, -0.109, 0.0455, 0.041],
      [0.012 * side, -0.036, -0.102, 0.0455, 0.041],
    ])
    batch(glove)
    const sleeve = new T.Group()
    rig.add(sleeve)
    skin(sleeve, suede, [
      [0, 0, 0, 0.061, 0.059],
      [0, 0, 0.27, 0.059, 0.054],
      [0, 0, 0.51, 0.054, 0.05],
      [0, 0, 0.59, 0.056, 0.053],
      [0, 0, 0.87, 0.045, 0.044],
      [0, 0, 1.08, 0.042, 0.04],
    ])
    for (let [m, z] of [
      [red, 0.68],
      [ivory, 0.74],
      [red, 0.8],
    ])
      skin(sleeve, m, [
        [0, 0, z, 0.055, 0.052],
        [0, 0, z + 0.04, 0.054, 0.051],
      ])
    batch(sleeve)
    const upper = mesh(rig, new T.CylinderGeometry(0.062, 0.076, 1, 16), suede)
    limbs.push({ side, glove, sleeve, upper })
  }
  const zAxis = vec(0, 0, 1),
    yAxis = vec(0, 1, 0)
  car.pose = (angle, visible) => {
    wheel.rotation.z = angle
    rig.visible = visible
    if (!visible) return
    for (const { side, glove, sleeve, upper } of limbs) {
      glove.quaternion.copy(wheel.quaternion)
      glove.position
        .set(side * 0.165, 0.014, 0)
        .applyQuaternion(wheel.quaternion)
        .add(wheel.position)
      const wrist = vec(side * 0.012, -0.036, -0.092)
        .applyQuaternion(glove.quaternion)
        .add(glove.position)
      const shoulder = vec(0.4 + side * 0.182, 0.944, -0.375)
      const reach = wrist.clone().sub(shoulder),
        axis = reach.clone().normalize()
      const bend = vec(side * 0.6, -1, 0.1)
      bend.addScaledVector(axis, -bend.dot(axis)).normalize()
      const elbow = shoulder
        .clone()
        .lerp(wrist, 0.49)
        .addScaledVector(bend, Math.sqrt(Math.max(0.003, 0.302 ** 2 - reach.lengthSq() * 0.25)))
      sleeve.position.copy(elbow)
      sleeve.scale.z = elbow.distanceTo(wrist)
      sleeve.quaternion.setFromUnitVectors(zAxis, wrist.clone().sub(elbow).normalize())
      upper.position.copy(shoulder).lerp(elbow, 0.5)
      upper.scale.y = elbow.distanceTo(shoulder)
      upper.quaternion.setFromUnitVectors(yAxis, elbow.sub(shoulder).normalize())
    }
  }
  car.pose(0, false)
}
