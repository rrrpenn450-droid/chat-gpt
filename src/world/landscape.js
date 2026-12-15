import { contours } from './navigation'
import { needles, pineMaterial } from './grove'
import * as T from 'three'
import { route, bridge, tunnel, length, clamp, mix } from './track'
import { decal, glow, surface } from './textures'
const { sin, cos, PI, abs, pow } = Math
function seed(x, z) {
  const v = sin(127.1 * x + 311.7 * z) * 43758.5453
  return v - Math.floor(v)
}
function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = x - a,
    v = z - b
  const t = u * u * (3 - 2 * u)
  return mix(
    mix(seed(a, b), seed(a + 1, b), t),
    mix(seed(a, b + 1), seed(a + 1, b + 1), t),
    v * v * (3 - 2 * v),
  )
}
function field(x, z) {
  return (
    noise(x, z) * 0.56 +
    noise(x * 2.15, z * 2.15) * 0.27 +
    noise(x * 4.54, z * 4.54) * 0.12 +
    noise(x * 10.15, z * 10.15) * 0.05
  )
}
export function clouds() {
  return decal(
    'clouds',
    (c, w, h) => {
      const im = c.createImageData(w, h)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const n =
            field(x / 37, y / 37) * 0.59 + field(x / 13, y / 13) * 0.25 + field(x / 4, y / 4) * 0.16
          const i = (y * w + x) * 4
          im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.sqrt(n) * 255
          im.data[i + 3] = 255
        }
      c.putImageData(im, 0, 0)
    },
    512,
    512,
  )
}
function terrain(root, n, m, sample, far = false) {
  const geo = new T.PlaneGeometry(1, 1, n, m)
  const pos = geo.attributes.position,
    colors = []
  const c = new T.Color()
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = sample(i / n, j / m, c)
      pos.setXYZ(j * (n + 1) + i, x, y, z)
      colors.push(c.r, c.g, c.b)
    }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const ground = surface('rock')
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 85, pos.getZ(i) / 85)
  const mat = new T.MeshStandardMaterial({
    normalMap: ground.normalMap,
    roughnessMap: ground.roughnessMap,
    normalScale: new T.Vector2(0.36, 0.36),
    roughness: 0.98,
    vertexColors: true,
    side: T.DoubleSide,
    fog: !far,
  })
  const mesh = new T.Mesh(geo, mat)
  root.add(mesh)
  return mesh
}
export function mountain(root) {
  const snow = new T.Color(0xfff6fa),
    shade = new T.Color(0x5d7396),
    base = new T.Color(0x34425c)
  // A mountain fixed in world coordinates with radial erosion channels and a crater rim.
  return terrain(
    root,
    320,
    96,
    (u, v, c) => {
      const a = u * 2 * PI,
        r = 13 + v * 937,
        x = r * cos(a),
        z = r * sin(a)
      const branch = field(x * 0.021, z * 0.021) - 0.5
      const grooves =
        sin(44 * a + 2.7 * branch) +
        0.55 * sin(86 * a + v * 7 + branch * 4) +
        0.44 * sin(119 * a + v * 6) +
        0.18 * sin(227 * a - v * 8)
      const y =
        423 * pow(1 - v, 1.58) +
        grooves * 6 * Math.min(1, v * 12) +
        branch * 29 +
        field(x * 0.09, z * 0.09) * 6 -
        23
      const snowline = 241 + branch * 54 + grooves * 19 + noise(x * 0.22, z * 0.22) * 11
      c.copy(base)
        .lerp(shade, clamp(y / 195, 0, 1))
        .lerp(snow, clamp(0.05 * (y - snowline), 0, 1))
        .multiplyScalar(0.69 + branch * 0.27 + grooves * 0.13)
      return [x - 112, y, z + 1580]
    },
    true,
  )
}
export function landscape(root, rand) {
  const fuji = mountain(root)
  fuji.layers.enable(2)
  const ridges = []
  for (let layer = 0; layer < 2; layer++) {
    ridges.push(
      terrain(
        root,
        384,
        31,
        (u, v, c) => {
          let a = u * PI * 2,
            r = (layer ? 1110 : 690) + 600 * v,
            x = r * cos(a),
            z = r * sin(a)
          const f = field(x * 0.007, z * 0.007)
          const y =
            -73 +
            (layer ? 436 : 248) * f * pow(sin(v * 2.74), 0.7) +
            18 * noise(x * 0.05, z * 0.05) -
            105 * Math.max(0, sin(a + 0.245)) ** 7
          c.set(layer ? 0x4c607f : 0x273d4c).multiplyScalar(0.66 + f * 0.43)
          return [x - 300, y, z + 190]
        },
        true,
      ),
    )
  }
  // A continuous valley floor. Lower the ground under the viaduct and raise a ridge above the tunnel.
  const data = []
  const hill = terrain(root, 188, 192, (u, v, c) => {
    const x = -940 + 1176 * u,
      z = -403 + 1230 * v
    let d = 1e9,
      index = 0
    for (let i = 0; i < route.length; i += 7) {
      const p = route[i].p,
        dist = (p.x - x) ** 2 + (p.z - z) ** 2
      if (dist < d) {
        d = dist
        index = i
      }
    }
    d = Math.sqrt(d)
    const s = (index * length) / route.length,
      road = route[index].p.y
    let valley = bridge(s),
      cut = tunnel(s) && Math.min(s - length * 0.373, length * 0.469 - s)
    let f = field(x * 0.014, z * 0.014)
    const rise = (f - 0.53) * 166 + 30 * sin(x * 0.02 - z * 0.01)
    const overlook = clamp(1 - abs(x + 55) / 308, 0, 1) * clamp((z - 313) / 85, 0, 1)
    let y = road - 1 + clamp((d - 16) / 65, 0, 1) * (rise * (1 - overlook) - overlook * 31)
    if (valley) y = Math.min(y, road - 47 + f * 10)
    if (cut && cut > 11 && d > 21) y = road + 14 + f * 14
    if (d < 15 && !cut) y = Math.min(y, road - 1.6)
    if (d < 24 && cut && cut < 12) y = road - 2
    if (d > 33 && y > -19 && rand() < 0.52) data.push([x, y, z])
    c.set(0x253e38)
      .lerp(new T.Color(0x7d8554), f)
      .multiplyScalar(0.51 + rand() * 0.28)
    return [x, y, z]
  })
  root.userData.topography = contours(hill)
  const water = new T.PlaneGeometry(2910, 2910)
  const uv = water.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 78, uv.getY(i) * 121)
  const lake = new T.Mesh(
    water,
    new T.MeshStandardMaterial({
      color: 0x386479,
      metalness: 0.57,
      roughness: 0.23,
      ...surface('water'),
      normalScale: new T.Vector2(0.31, 0.31),
    }),
  )
  lake.rotation.x = -PI / 2
  lake.position.set(-285, -20, 166)
  root.add(lake)
  const pines = new T.InstancedMesh(needles(2), pineMaterial(), data.length)
  const tmp = new T.Object3D()
  data.forEach(([x, y, z], i) => {
    let h = 5 + rand() * 12
    tmp.position.set(x, y - 0.16 * h, z)
    tmp.scale.set(h, h, h)
    tmp.rotation.y = rand() * 6.28
    tmp.updateMatrix()
    pines.setMatrixAt(i, tmp.matrix)
  })
  root.add(pines)
  pines.userData.background = true
  const mist = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: glow(),
      color: 0xffe6d9,
      transparent: true,
      opacity: 0.37,
      depthWrite: false,
    }),
    58,
  )
  root.add(mist)
  const banks = Array.from({ length: 58 }, (_, i) => [
    -770 + rand() * 1010,
    7 + rand() * 42,
    -380 + rand() * 1120,
    160 + rand() * 340,
    32 + rand() * 43,
  ])
  return function update(g, cam, fogColor) {
    surface('water').normalMap.offset.set(g.elapsed * 0.014, g.elapsed * 0.009)
    const hazy = Math.max(g.fog, g.wet * 0.58)
    const haze = new T.Color(0xe0bfb4)
      .lerp(new T.Color(0x0e1936), g.night)
      .lerp(new T.Color(0xc8d7e3), g.fog)
    for (const [i, m] of [fuji, ...ridges].entries()) {
      const amount = clamp((i === 0 ? 0.14 : i === 1 ? 0.38 : 0.59) + hazy + g.fog * 0.51, 0, 1)
      m.material.emissive
        .copy(haze)
        .lerp(fogColor, clamp(g.fog * 1.98, 0, 1))
        .multiplyScalar(amount)
      m.material.color.setScalar((1 - amount) * (1 - g.night * 0.77))
    }
    pines.material.color.set(0x3e5b50).lerp(new T.Color(0xcddeea), g.snow)
    hill.material.color.setScalar(1 + g.snow * 1.25)
    mist.material.opacity = 0.127 + 0.28 * g.fog + 0.12 * g.wet
    mist.material.color.copy(haze)
    banks.forEach(([x, y, z, w, h], i) => {
      tmp.position.set(x + sin(i + g.elapsed * 0.047) * 48, y - g.fog * 12, z)
      tmp.quaternion.copy(cam.quaternion)
      tmp.scale.set(w, h, 1)
      tmp.updateMatrix()
      mist.setMatrixAt(i, tmp.matrix)
    })
    mist.instanceMatrix.needsUpdate = true
  }
}
