import * as T from 'three'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { mesh, std } from './geometry'
import { decal } from '../world/textures'

// Sculpt one continuous hand in millimetres around a 38 mm steering rim.
// Each joint has a radius. A soft union blends webbing into the palm while
// leaving gaps between the distal phalanges. Mirror the result for the other grip.
let template
function sculpt() {
  const n = 86,
    step = 2.24,
    mid = [4, -2, -37]
  const grid = new MarchingCubes(n, undefined, false, false, 75000)
  grid.isolation = 0
  const f = grid.field
  f.fill(-1000)
  const index = (x, y, z) => x + n * (y + n * z)
  const coord = (i, k) => (i - n / 2) * step + mid[k]
  const loc = (x, k) => Math.round((x - mid[k]) / step + n / 2)
  function link(a, b, blend) {
    const [x, y, z, r] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z,
      dr = b[3] - r
    const w = Math.max(r, b[3]) + blend + step * 4,
      inv = 1 / (dx * dx + dy * dy + dz * dz || 1)
    const lo = mid.map((_, k) => Math.max(0, loc(Math.min(a[k], b[k]) - w, k)))
    const hi = mid.map((_, k) => Math.min(n - 1, loc(Math.max(a[k], b[k]) + w, k)))
    for (let k = lo[2]; k <= hi[2]; k++)
      for (let j = lo[1]; j <= hi[1]; j++) {
        const Y = coord(j, 1) - y,
          Z = coord(k, 2) - z
        for (let i = lo[0]; i <= hi[0]; i++) {
          const X = coord(i, 0) - x
          const t = Math.max(0, Math.min(1, (X * dx + Y * dy + Z * dz) * inv))
          const d = r + t * dr - Math.sqrt((X - dx * t) ** 2 + (Y - dy * t) ** 2 + (Z - dz * t) ** 2)
          const v = index(i, j, k),
            h = Math.max(0, blend - Math.abs(f[v] - d))
          f[v] = Math.max(d, f[v]) + (h * h) / (4 * blend)
        }
      }
  }
  const chain = (width, ...joints) => joints.slice(1).forEach((b, i) => link(joints[i], b, width))
  chain(8, [10, -43, -96, 25], [9, -27, -73, 25], [13, -13, -50, 21], [14, 1, -37, 17])
  chain(7, [-5, -38, -90, 19], [-5, -15, -57, 20], [-5, 9, -38, 17])
  chain(6, [16, -30, -66, 18], [23, -27, -33, 15], [24, -25, -14, 12])
  const rows = [
    [33, 11.1, 29, 25],
    [10, 11.5, 31, 31],
    [-12, 10.45, 30, 27],
    [-32, 9.1, 25, 19],
  ]
  rows.forEach(([y, r, x, reach], i) => {
    const dz = [0, 3, -2, -8][i]
    const joint = [x, y, -10 + dz * 0.4, r + 1.5]
    chain(
      6.6,
      [12, -28 + y * 0.47, -75, 12.2],
      [21, -8 + y * 0.81, -39 + dz, 14],
      [25, y, -21 + dz, r + 2.7],
      joint,
    )
    chain(
      2.2,
      joint,
      [x + 1, y + 1, 7, r - 0.6],
      [x - 8, y + 1, 22 + dz * 0.35, r],
      [3, y, 29 + dz * 0.36, r - 1.6],
      [-14, y - 0.7, 24 + dz * 0.39, r - 1.3],
      [-reach, y - 1.9, 10 + dz * 0.65, r - 2.2],
    )
  })
  // Thenar eminence, opposable thumb and tip lying across the inner edge.
  chain(7, [-5, -17, -61, 18], [-13, 3, -39, 18], [-21, 18, -28, 15.6])
  chain(4, [-21, 18, -28, 15.5], [-25, 36, -19, 13.7], [-24, 50, -11, 12.2], [-21, 61, -4, 10.2])
  grid.update()
  const geo = new T.BufferGeometry(),
    colors = [],
    uv = [],
    p = grid.positionArray.slice(0, grid.count * 3)
  const normals = grid.normalArray.slice(0, grid.count * 3)
  const c = new T.Color(),
    light = new T.Color('#bd805f'),
    joint = new T.Color('#bb5842')
  const sq = (x) => x * x
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] * n * 0.5 * step + mid[0],
      y = p[i + 1] * n * 0.5 * step + mid[1],
      z = p[i + 2] * n * 0.5 * step + mid[2]
    const fac = 1 / (Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1)
    const nx = (normals[i] *= fac),
      ny = (normals[i + 1] *= fac),
      nz = (normals[i + 2] *= fac)
    let ao = 1
    for (const d of [4, 10, 19]) {
      const sample = f[index(loc(x + nx * d, 0), loc(y + ny * d, 1), loc(z + nz * d, 2))]
      if (Number.isFinite(sample)) ao -= Math.min(1, Math.max(0, 1 + sample / d)) * 0.163
    }
    const warm =
      Math.exp(-sq((z + 10) / 19)) * Math.max(0, nx) + Math.exp(-sq((y - 39) / 10)) * Math.max(-nx, 0)
    const contact = Math.min(1, Math.max(0, (Math.hypot(x, z) - 18) * 0.106))
    const tendon = Math.exp(-sq((x - 30) / 13) - sq((z + 37) / 26)) * Math.cos((y - z * 0.28) * 0.29)
    c.copy(light)
      .lerp(joint, Math.min(1, warm * 0.8))
      .multiplyScalar(ao * (0.52 + 0.48 * contact) * (1 + 0.045 * tendon))
    const veins =
      (Math.exp(-sq((y - 0.4 * z - 3 - 2 * Math.sin(z * 0.29)) / 1.17)) +
        0.56 * Math.exp(-sq((y + 0.165 * z + 9 - 2 * Math.sin(z * 0.31)) / 1.4))) *
      Math.exp(-sq((z + 46) / 26))
    const thumbLine = y - 38 - (x + 23) * 0.22 + 0.017 * sq(x + 23)
    const folds =
      (Math.exp(-sq(thumbLine / 1.45)) + 0.48 * Math.exp(-sq((thumbLine + 3.8) / 1.1))) *
      Math.exp(-sq((x + 22) / 11)) *
      Math.max(0, -nz)
    const joints = Math.exp(-sq((z + 17) / 8)) * (0.5 + 0.5 * Math.cos(y * 0.28 - 2.67))
    const knuckles =
      Math.exp(-sq((x - 19) / 22)) * Math.exp(-sq((z + 30) / 19)) * Math.cos((y - z * 0.26) * 0.295)
    // Soft shadow under the cuff, and a deepening web where the thumb curls in.
    const cuff = Math.min(1, Math.max(0, (-z - 61) / 27))
    const web = Math.exp(-sq((x + 7) / 10) - sq((y - 21) / 19) - sq((z + 32) / 19))
    c.multiplyScalar(1 - 0.32 * joints + 0.165 * knuckles - 0.4 * cuff - 0.33 * web)
    c.r *= 1 - 0.28 * veins
    c.multiplyScalar(0.96 - 0.26 * folds + 0.04 * Math.sin(1.13 * y) * Math.sin(z * 1.52))
    colors.push(c.r, c.g, c.b)
    const bulge = tendon * 1.46 + veins * 0.45 - folds * 0.75 + knuckles * 1.32
    p[i] = (x + nx * bulge) * 0.001
    p[i + 1] = (y + ny * bulge) * 0.001
    p[i + 2] = (z + nz * bulge) * 0.001
    uv.push((x * 0.65 + z) / 46, (y + z * 0.18) / 46)
  }
  geo.setAttribute('position', new T.BufferAttribute(p, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  grid.geometry.dispose()
  grid.material.dispose()
  return geo
}
export function leather() {
  return decal(
    'pebbleGrain',
    (ctx, w, h) => {
      ctx.fillStyle = '#8c8c8c'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 16000; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff66' : '#00000066'
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.3, 1.8)
      }
      for (let i = 0; i < 105; i++) {
        const x = Math.random() * w,
          y = Math.random() * h
        ctx.strokeStyle = '#17171754'
        ctx.lineWidth = 0.72
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + 7, y - 4, x + 14, y + Math.random() * 8 - 4)
        ctx.stroke()
      }
    },
    256,
    256,
  )
}
export function makeHand(parent, side) {
  template ??= sculpt()
  const group = new T.Group()
  parent.add(group)
  group.scale.x = side
  const skin = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.54,
    bumpMap: leather(),
    bumpScale: 0.00028,
    emissive: 0x240e08,
  })
  const hand = mesh(group, template, skin)
  hand.receiveShadow = true
  // The back of the distal thumb faces the driver. Place a shallow curved
  // nail plate on the surface, in the thumb's tangent frame.
  const normal = vec3(-0.25, 0.515, -0.82).normalize()
  const thumb = vec3(-0.0228, 0.054, -0.009)
  const hit = new T.Raycaster(
    thumb.clone().addScaledVector(normal, 0.039),
    normal.clone().negate(),
  ).intersectObject(hand, false)[0]
  if (hit) {
    const nail = std(0xd6967c, 0, 0.5)
    const top = vec3(0.195, 0.79, 0.55)
    top.addScaledVector(normal, -normal.dot(top)).normalize()
    const frame = new T.Matrix4().makeBasis(top.clone().cross(normal), top, normal)
    const bed = mesh(group, new T.SphereGeometry(1, 20, 14), nail)
    bed.scale.set(0.0065, 0.0074, 0.00195)
    bed.position.copy(hit.point).addScaledVector(normal, -0.00142)
    bed.quaternion.setFromRotationMatrix(frame)
    const edge = mesh(group, new T.SphereGeometry(1, 18, 8), std(0xe6b9a2, 0, 0.5))
    edge.scale.set(0.0053, 0.0013, 0.00087)
    edge.position.copy(bed.position).addScaledVector(top, 0.00545).addScaledVector(normal, 0.00052)
    edge.quaternion.copy(bed.quaternion)
  }
  return group
}

// A small mechanical stopwatch on the driver's left wrist. Its second hand
// is driven by simulation time and remains at rest in photo mode.
export function chronograph(rig) {
  const watch = new T.Group()
  rig.add(watch)
  const metal = std(0x9ca6af, 0.91, 0.24),
    black = std(0x141820, 0.42, 0.3)
  const dial = new T.MeshBasicMaterial({
    map: decal(
      'chronograph',
      (c, w, h) => {
        c.translate(w * 0.5, h * 0.5)
        c.fillStyle = '#0a111d'
        c.fillRect(-w / 2, -h / 2, w, h)
        c.fillStyle = 'white'
        for (let i = 0; i < 60; i++) {
          c.fillRect(i % 5 ? -1 : -3, -121, i % 5 ? 2 : 6, i % 5 ? 6 : 23)
          c.rotate(Math.PI / 30)
        }
        c.textAlign = 'center'
        c.font = 'italic 900 18px sans-serif'
        c.fillText('F / R', 0, -43)
        c.fillStyle = '#ed233f'
        c.fillRect(-32, 53, 64, 5)
        for (let [a, l] of [
          [1.14, 78],
          [-0.81, 65],
        ]) {
          c.save()
          c.rotate(a)
          c.fillStyle = '#eee'
          c.fillRect(-4, -l, 8, l + 8)
          c.restore()
        }
      },
      256,
      256,
    ),
  })
  mesh(watch, new T.CylinderGeometry(0.025, 0.024, 0.009, 36), metal, 0, 0, 0, Math.PI / 2)
  mesh(watch, new T.TorusGeometry(0.022, 0.0027, 9, 38), black, 0, 0, 0.005)
  mesh(watch, new T.CircleGeometry(0.021, 48), dial, 0, 0, 0.006)
  const sweep = new T.Group()
  watch.add(sweep)
  mesh(sweep, new T.BoxGeometry(0.0015, 0.024, 0.001), std(0xff1630), 0, 0.007, 0.0068)
  mesh(watch, new T.CylinderGeometry(0.003, 0.003, 0.006, 12), metal, 0.024, 0, 0, 0, 0, Math.PI * 0.5)
  return (elbow, wrist, time) => {
    const up = wrist.clone().sub(elbow).normalize()
    const normal = vec3(0.38, 1, -0.38)
    normal.addScaledVector(up, -normal.dot(up)).normalize()
    const right = up.clone().cross(normal)
    watch.position.copy(elbow).lerp(wrist, 0.9).addScaledVector(normal, 0.0464)
    watch.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, normal))
    sweep.rotation.z = (-time * Math.PI) / 30
  }
}
function vec3(x, y, z) {
  return new T.Vector3(x, y, z)
}
