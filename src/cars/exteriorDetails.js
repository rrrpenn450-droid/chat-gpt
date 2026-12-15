import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batch, mesh, panel, std, tube } from './geometry'
import { surfaceDecal } from '../world/textures'

// Front cross sections of the imported lamps and intake opening in chassis
// coordinates. Fit every part to the actual body depth, including curves.
const fascia = {
  0: {
    lamp: [
      [0.4, 0.548, 0.623],
      [0.53, 0.544, 0.636],
      [0.78, 0.555, 0.674],
      [0.924, 0.59, 0.651],
    ],
    projector: [
      [0.566, 0.592],
      [0.71, 0.605],
      [0.83, 0.619],
    ],
    intake: [0.385, 0.231, 0.443],
    tail: [
      [0.493, 0.595],
      [0.624, 0.616],
      [0.775, 0.637],
      [0.875, 0.669],
    ],
    plate: [0, 0.386],
  },
  2: {
    lamp: [
      [0.559, 0.51, 0.554],
      [0.68, 0.532, 0.619],
      [0.82, 0.579, 0.698],
      [0.957, 0.646, 0.711],
    ],
    projector: [
      [0.706, 0.581],
      [0.832, 0.638],
      [0.904, 0.675],
    ],
    intake: [0.406, 0.207, 0.354],
    tail: [
      [0.48, 0.569],
      [0.612, 0.577],
      [0.749, 0.595],
      [0.883, 0.621],
    ],
    plate: [0, 0.472],
  },
  3: {
    lamp: [
      [0.444, 0.678, 0.789],
      [0.48, 0.666, 0.809],
      [0.774, 0.663, 0.809],
      [0.856, 0.681, 0.782],
    ],
    projector: [
      [0.553, 0.739],
      [0.725, 0.739],
    ],
    intake: [0.492, 0.281, 0.35],
    tail: [
      [0.47, 0.555],
      [0.607, 0.559],
      [0.774, 0.571],
      [0.902, 0.598],
    ],
    plate: [0, 0.499],
  },
}

const licensePlate = () =>
  surfaceDecal(
    'imported-license',
    (c, w, h) => {
      c.fillStyle = '#edeef0'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#202632'
      c.lineWidth = 2
      c.strokeRect(4, 4, w - 8, h - 8)
      c.fillStyle = '#222b36'
      c.textAlign = 'center'
      c.font = 'bold 19px sans-serif'
      c.fillText('富士  300', w / 2, 26)
      c.font = 'bold 35px sans-serif'
      c.fillText('FUJI • 03', w / 2, 66)
    },
    220,
    82,
  )

export function refineFascia(car, exterior, model, cheap) {
  const shape = fascia[model]
  if (!shape) return
  const bodyParts = ['BakedSkin', 'HeadLights', 'TailLights']
    .map((name) => exterior.getObjectByName(name))
    .filter(Boolean)
  const detail = new T.Group()
  detail.name = 'Fitted lamp housings, lenses and radiator'
  exterior.add(detail)
  exterior.updateWorldMatrix(true, true)

  const ray = new T.Raycaster(),
    point = new T.Vector3(),
    axis = new T.Vector3()
  const lenses = new T.MeshPhysicalMaterial({
    color: 0x889daf,
    side: T.DoubleSide,
    metalness: 0.36,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.74,
    emissive: 0x283c55,
  })
  const head = new T.MeshPhysicalMaterial({
    color: 0xa2c8e8,
    metalness: 0.15,
    roughness: 0.23,
    emissive: 0x7bbaff,
    emissiveIntensity: 0.34,
    clearcoat: 0.8,
  })
  const tail = new T.MeshPhysicalMaterial({
    color: 0x930e20,
    metalness: 0.1,
    roughness: 0.26,
    clearcoat: 0.75,
    emissive: 0xff0730,
    emissiveIntensity: 0.48,
  })
  const black = std(0x10141b, 0.06, 0.61)
  const trim = std(0x303d4b, 0.66, 0.28)
  const fins = std(0x242b34, 0.44, 0.56)
  car.importedHead = head
  car.importedTail = tail
  // The downloaded lamps are part of the silhouette, so keep their geometry
  // behind the new bezels and let the new emitters drive the light response.
  for (const name of ['HeadLights', 'TailLights']) {
    exterior.getObjectByName(name)?.material.emissive.set(0)
  }

  function sample(x, y, side, offset) {
    ray.set(point.set(x, y, side * 4.5), axis.set(0, 0, -side))
    const z = ray.intersectObjects(bodyParts, false)[0]?.point.z
    return z === undefined ? null : [x, y, z + offset * side]
  }

  function outline(material, coords, side, offset, radius) {
    const points = coords.map(([x, y]) => sample(x, y, side, offset)).filter(Boolean)
    if (points.length > 1) tube(detail, material, points, radius, true)
  }

  function patch(material, sections, side, offset) {
    const rows = sections
      .map(([x, low, high]) =>
        [0, 0.5, 1].map((t) => sample(x, T.MathUtils.lerp(low, high, t), side, offset)),
      )
      .filter((row) => row.every(Boolean))
    if (rows.length >= 2) panel(detail, material, rows)
  }

  // The lens shapes are anchored to the source car, rather than sharing a
  // single front-end shape between the three donor meshes.
  for (const side of [-1, 1]) {
    const outlinePoints = shape.lamp.map(([x, lo, hi]) => [x * side, lo, hi])
    patch(black, outlinePoints, 1, 0.021)
    const inset = outlinePoints.map(([x, lo, hi], i) => [
      x + (i === 0 ? 0.011 * side : i === outlinePoints.length - 1 ? -0.011 * side : 0),
      lo + 0.012,
      hi - 0.009,
    ])
    patch(lenses, inset, 1, 0.029)
    outline(
      trim,
      outlinePoints.map(([x, , hi]) => [x, hi]),
      1,
      0.028,
      0.008,
    )
    for (const [x, y] of shape.projector) {
      const p = sample(x * side, y, 1, 0.036)
      if (!p) continue
      const radius = model === 3 ? 0.043 : 0.027
      mesh(detail, new T.TorusGeometry(radius, 0.008, 6, cheap ? 12 : 22), trim, ...p)
      const glass = mesh(detail, new T.SphereGeometry(1, cheap ? 10 : 20, 10), head, ...p)
      glass.scale.set(radius * 0.8, radius * 0.8, 0.01)
    }
    if (model !== 3) {
      const running = inset.map(([x, lo, hi]) => [x, T.MathUtils.lerp(lo, hi, 0.25)])
      outline(head, running, 1, 0.034, 0.006)
    }
    const rear = shape.tail.map(([x, y]) => [x * side, y])
    patch(
      black,
      rear.map(([x, y]) => [x, y - 0.032, y + 0.038]),
      -1,
      0.018,
    )
    outline(tail, rear, -1, 0.034, 0.011)
    outline(
      tail,
      rear.map(([x, y]) => [x, y + 0.018]),
      -1,
      0.033,
      0.007,
    )
  }

  const [width, low, high] = shape.intake
  const opening = Array.from({ length: 10 }, (_, i) => {
    const side = (i / 9) * 2 - 1
    return [width * side, low + 0.026 * side ** 6, high - 0.022 * side ** 6]
  })
  patch(black, opening, 1, 0.025)
  for (let i = 1; i <= (model === 3 ? 2 : 5); i++) {
    outline(
      fins,
      opening.map(([x, y0, y1]) => [x * 0.95, T.MathUtils.lerp(y0, y1, i / (model === 3 ? 3 : 6))]),
      1,
      0.041,
      0.007,
    )
  }
  if (!cheap) {
    for (let i = -4; i <= 4; i++) {
      const x = (width * i) / 5
      outline(
        fins,
        [
          [x, low + 0.013],
          [x, (low + high) * 0.5],
          [x, high - 0.017],
        ],
        1,
        0.038,
        0.004,
      )
    }
  }

  const plate = sample(...shape.plate, -1, 0.043)
  if (plate) {
    mesh(detail, new RoundedBoxGeometry(0.351, 0.102, 0.016, 2, 0.008), black, ...plate)
    mesh(
      detail,
      new T.PlaneGeometry(0.325, 0.082),
      new T.MeshStandardMaterial({
        map: licensePlate(),
        roughness: 0.48,
        side: T.FrontSide,
      }),
      plate[0],
      plate[1],
      plate[2] - 0.009,
      0,
      Math.PI,
    )
  }
  batch(detail)
}
