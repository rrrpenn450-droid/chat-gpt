import * as T from 'three'
import { sample, position, length, curb, tunnel, bridge, ramp, coneSites } from './track'
import { surface, decal } from './textures'
const { PI } = Math
const paint = (color, map, roughness = 0.85) =>
  new T.MeshStandardMaterial({ color, ...(map ? surface(map) : {}), roughness, side: T.DoubleSide })
const unlit = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
function strip(root, mat, from, to, n, edge, repeat = 10) {
  const points = [],
    uv = [],
    ix = []
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n
    const p = edge(s)
    p.forEach(([x, y], j) => {
      points.push(...position(s, x, y).toArray())
      uv.push(j / (p.length - 1), (s - from) / repeat)
      const k = i * p.length + j
      if (i && j) ix.push(k - p.length - 1, k - p.length, k, k - p.length - 1, k, k - 1)
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  let o = new T.Mesh(g, mat)
  root.add(o)
  o.receiveShadow = true
  return o
}
function graphics(name, color, bg, width = 1024) {
  const map = decal(
    'sign' + name + bg,
    (c, w, h) => {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
      c.fillStyle = color
      c.textAlign = 'center'
      c.font = 'italic 1000 134px sans-serif'
      c.fillText(name, w / 2, 179, w * 0.91)
      for (let j = 0; j < 3; j++) {
        c.fillRect(0, 14 + j * 6, w, 2)
        c.fillRect(0, h - 14 - j * 6, w, 2)
      }
    },
    width,
  )
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}
export function makeWorld(tree) {
  const root = new T.Group(),
    items = new Map(),
    tmp = new T.Object3D()
  let seed = 68
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    plane = new T.PlaneGeometry(),
    pine = new T.ConeGeometry(0.5, 1, 7),
    rock = new T.DodecahedronGeometry(0.63, 0)
  const road = paint(0xffffff, 'road', 0.94)
  road.metalness = 0.23
  const gravel = paint(0xcfd2da, 'gravel'),
    cliff = paint(0xbbb2a4, 'rock'),
    brick = paint(0xffffff, 'curb'),
    concrete = paint(0xb7bdcf, 'concrete')
  const pink = unlit(new T.Color(3, 0.014, 0.15)),
    blue = unlit(new T.Color(0.029, 1.52, 3)),
    light = unlit(new T.Color(2.4, 1.8, 1.5))
  const steel = paint(0x353942),
    wood = paint(0xffffff, 'wood'),
    leaf = paint(0x244439),
    bark = paint(0x3e3131),
    grass = paint(0x51583f, 'rock')
  const sakura = new T.MeshLambertMaterial({ map: tree, side: T.DoubleSide, alphaTest: 0.49 })
  const banner = graphics('///  FUJI RUSH', 'white', '#e91043'),
    chevron = graphics('❯❯❯', '#f6f2de', '#201c27', 512),
    check = graphics('FUJI   //   RUSH', '#ffffff', '#151727')
  const grid = unlit(0xffffff)
  grid.map = decal(
    'start',
    (c, w, h) => {
      for (let i = 0; i < 28; i++)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = (i + j) % 2 ? '#141823' : '#eee'
          c.fillRect(i * 32, j * 32, 32, 32)
        }
    },
    896,
    96,
  )
  function add(geo, mat, s, x, y, w, h, d, ry = 0, rz = 0) {
    if (!items.has(mat)) items.set(mat, new Map())
    const map = items.get(mat)
    if (!map.has(geo)) map.set(geo, [])
    tmp.position.copy(position(s, x, y))
    tmp.quaternion.copy(sample(s).q)
    tmp.rotateY(ry)
    tmp.rotateZ(rz)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    map.get(geo).push(tmp.matrix.clone())
  }
  const box = (...args) => add(cube, ...args)
  const n = 1450
  strip(
    root,
    road,
    0,
    length,
    n,
    () => [
      [-7.65, 0],
      [7.65, 0],
    ],
    length / 199,
  )
  strip(
    root,
    grid,
    0,
    1.59,
    2,
    () => [
      [-7.62, 0.022],
      [7.62, 0.022],
    ],
    1.59,
  )
  strip(root, concrete, 0, length, n, () => [
    [-10.5, -1.34],
    [-10.5, -0.054],
    [10.5, -0.054],
    [10.5, -1.34],
  ])
  const start = length * 0.727
  strip(
    root,
    road,
    start,
    start + 18,
    5,
    (s) => [
      [-7.65, (s - start) * 0.078 + 0.013],
      [7.65, (s - start) * 0.078 + 0.013],
    ],
    18,
  )
  strip(root, concrete, start + 18, start + 18.01, 1, () => [
    [-7.62, 0],
    [7.62, 0],
    [7.62, 1.38],
    [-7.62, 1.38],
  ])
  strip(root, paint(0x887f85, 'concrete'), length * 0.37, length * 0.472, 164, () => [
    [-11, 0],
    [-10, 5],
    [-8, 7.6],
    [-4, 9],
    [4, 9],
    [8, 7.6],
    [10, 5],
    [11, 0],
  ])
  for (let side of [-1, 1]) {
    const X = (d) => side * d
    strip(root, gravel, 0, length, n, () => [
      [X(7.65), 0],
      [X(10.43), -0.003],
    ])
    for (let i = 0; i < n; i += 3) {
      let s = (i * length) / n,
        d = (length * 3) / n
      if (curb(s))
        strip(
          root,
          brick,
          s,
          s + d,
          3,
          () => [
            [X(6.96), 0.009],
            [X(7.3), 0.084],
            [X(7.95), 0.067],
            [X(8), 0],
          ],
          3.06,
        )
      box(concrete, s, X(10.34), 0.459, 0.59, 0.947, d + 0.21)
      box(steel, s, X(10.33), 1.01, 0.36, 0.15, d + 0.2)
      box(i % 2 ? pink : light, s, X(10.021), 0.69, 0.06, 0.134, 0.55)
      if (bridge(s)) {
        box(concrete, s, X(8), -25, 1.4, 49, 1.58)
        if (i % 12 === 0) box(steel, s, X(10.39), 2.1, 0.24, 4.2, 0.25)
        box(blue, s, X(10.39), 4.13, 0.19, 0.16, d + 0.23)
        continue
      }
      if (tunnel(s)) {
        for (let x of [5.65, 9.89])
          box(x < 6 ? light : blue, s, X(x), x < 6 ? 7.92 : 1.55, 0.29, 0.135, d - 0.65)
        continue
      }
      box(grass, s, X(24), -2.37, 27, 4.5, d + 3)
      let cut = (side > 0 && s > 330 && s < 1850) || (side < 0 && s > 1930 && s < 2340)
      if (cut) {
        add(rock, cliff, s, X(23 + rand() * 5), 3, 18, 14 + rand() * 27, 18, rand(), rand() * 0.28)
      }
      if (((s > 76 && s < length - 75) || side < 0) && rand() > 0.19) {
        const x = X(13.9 + rand() * 4),
          h = 7 + rand() * 7
        if (rand() > 0.36 || s < 300 || s > length - 150) {
          for (let j of [0, 1])
            add(plane, sakura, s, x, h * 0.5 - 0.4, h * 1.23, h, 1, j * PI * 0.5 + rand() * 0.23)
        } else {
          add(cylinder, bark, s, x, 3, 0.43, 7, 0.43)
          for (let j = 0; j < 3; j++)
            add(pine, leaf, s, x, h * (0.45 + j * 0.21), 6 - j, h * 0.71, 6 - j, rand())
        }
      }
      if (i % 15 === 0) {
        box(steel, s, X(10.7), 3.7, 0.15, 7.4, 0.15)
        box(steel, s, X(9.58), 7.44, 2.4, 0.13, 0.16)
        box(light, s, X(8.67), 7.29, 1.05, 0.17, 0.48)
      }
      const k = sample(s).k
      if (Math.abs(k) > 0.008 && k * side < 0 && i % 6 === 0) {
        add(plane, chevron, s, X(10.18), 1.92, 2.57, 1.36, 1, side < 0 ? PI - 0.71 : 0.71)
      }
      if (i % 24 === 0) {
        box(pink, s, X(10.33), 3, 0.085, 6, 0.085)
        add(plane, banner, s, X(10.31), 4, 4.7, 1.18, 1, PI / 2, -PI / 2)
      }
    }
    for (let i = 0; i < 5; i++) {
      let s = length - 45 + i * 21
      if (side > 0) {
        for (let j = 0; j < 5; j++) {
          box(steel, s, X(12 + j * 1.29), 0.8 + j * 0.56, 1.35, 1.66 + j * 1.1, 21)
          for (let k = 0; k < 19; k++) {
            let m = [pink, blue, steel, light][Math.floor(rand() * 4)]
            add(
              cylinder,
              m,
              s - 10 + k * 1.09,
              X(12 + j * 1.29),
              2.14 + j * 0.83,
              0.45,
              0.99,
              0.42,
              0,
              rand() * 0.32 - 0.16,
            )
            add(rock, bark, s - 10 + k * 1.09, X(12 + j * 1.29), 2.81 + j * 0.83, 0.338, 0.41, 0.38)
          }
        }
        box(steel, s, X(17), 3.7, 0.36, 9, 0.36)
        box(steel, s, X(15), 8, 9, 0.32, 21)
        box(pink, s, X(10.54), 7.92, 0.1, 0.14, 21)
      }
      add(plane, banner, s, X(10.039), 0.589, 6.17, 0.77, 1, side * PI * 0.5)
    }
  }
  // Forest and foothills below the elevated road
  for (let i = 0; i < 240; i++) {
    const angle = i * 2.4
    tmp.position.set(
      -325 + Math.cos(angle) * (700 + rand() * 600),
      -81,
      175 + Math.sin(angle) * (780 + rand() * 630),
    )
    tmp.scale.set(253, 95 + rand() * 135, 247)
    tmp.rotation.set(0, angle, 0)
    tmp.updateMatrix()
    items.get(cliff).get(rock).push(tmp.matrix.clone())
  }
  const valley = new T.Mesh(new T.PlaneGeometry(3400, 3400), paint(0x36474a))
  valley.rotation.x = -PI / 2
  valley.position.y = -44
  root.add(valley)
  for (const s of [118, 138, 158, 875, 1995, 2598, 2622]) {
    for (let side of [-1, 1]) {
      add(cylinder, wood, s, side * 9.12, 5.75, 0.87, 11.5, 0.87, 0, -side * 0.035)
      add(cylinder, steel, s, side * 9.28, 0.8, 1.12, 1.6, 1.12)
      box(wood, s, side * 10.56, 11.54, 4.85, 0.789, 1, 0, side * 0.138)
      box(steel, s, side * 10.56, 12.05, 4.96, 0.28, 1.24, 0, side * 0.138)
    }
    box(wood, s, 0, 8.94, 22, 0.58, 0.67)
    box(wood, s, 0, 10.12, 0.889, 2.46, 0.63)
    box(wood, s, 0, 11.226, 16.9, 0.799, 1)
    box(steel, s, 0, 11.74, 16.9, 0.29, 1.237)
  }
  for (let i = 0; i < 12; i++) {
    let s = (i * length) / 12
    for (let side of [-1, 1]) {
      box(steel, s, side * 9.05, 4, 0.853, 8.1, 1.26)
      for (let j of [-1, 1]) box(i % 2 ? blue : pink, s + j * 0.648, side * 9.07, 4, 0.38, 8, 0.097)
    }
    box(steel, s, 0, 7.92, 19.1, 1.981, 1.29)
    add(plane, i % 2 ? check : banner, s - 0.67, 0, 7.96, 12.46, 1.94, 1, PI)
    box(i % 2 ? blue : pink, s - 0.662, 0, 6.916, 19, 0.097, 0.139)
  }
  const groups = []
  for (let [mat, geos] of items)
    for (let [geo, models] of geos) {
      const inst = new T.InstancedMesh(geo, mat, models.length)
      models.forEach((m, i) => inst.setMatrixAt(i, m))
      if (models.length > 18) {
        groups.push({ inst, models })
        inst.frustumCulled = false
        inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
      }
      inst.castShadow = !mat.isMeshBasicMaterial
      inst.receiveShadow = true
      root.add(inst)
    }
  const bulbs = Array.from({ length: 3 }, (_, i) => {
    let o = new T.Mesh(new T.SphereGeometry(0.324, 15, 12), unlit(0x181a24))
    o.position.copy(position(-0.84, (i - 1) * 1.045, 6.48))
    root.add(o)
    return o
  })
  const cones = coneSites.map((c) => {
    const o = new T.Mesh(new T.ConeGeometry(0.259, 0.867, 10), paint(0xff5115))
    o.position.copy(position(c.s, c.x, 0.435))
    o.quaternion.copy(sample(c.s).q)
    root.add(o)
    o.add(new T.Mesh(new T.CylinderGeometry(0.115, 0.153, 0.127, 10), unlit(0xffffff)))
    return o
  })
  const last = new T.Vector3(1e4, 0, 0)
  let prev = -1
  function cull(camera, quality) {
    if (prev === quality && last.distanceToSquared(camera) < 100) return
    prev = quality
    last.copy(camera)
    for (const { inst, models } of groups) {
      inst.count = 0
      for (const m of models) {
        const x = m.elements[12] - camera.x,
          z = m.elements[14] - camera.z
        if (x * x + z * z < [210, 360, 540][quality] ** 2 || m.getMaxScaleOnAxis() > 100)
          inst.setMatrixAt(inst.count++, m)
      }
      inst.instanceMatrix.needsUpdate = true
    }
  }
  return { root, road, bulbs, cones, cull }
}
