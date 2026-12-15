import { surface } from '../world/textures'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const vec = (...a) => new T.Vector3(...a)
export const std = (
  color,
  metalness = 0.3,
  roughness = 0.34,
  kind = metalness >= 0.55 ? 'metal' : 'detail',
) =>
  new T.MeshStandardMaterial({
    ...surface(kind),
    color,
    metalness,
    roughness,
    normalScale: new T.Vector2(0.18, 0.18),
    side: T.DoubleSide,
  })
export function mesh(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  parent.add(o)
  return o
}
export function panel(parent, m, rows) {
  const p = [],
    uv = [],
    indices = [],
    n = rows[0].length
  rows.forEach((row, i) =>
    row.forEach((a, j) => {
      p.push(...a)
      uv.push(j / (n - 1), i / (rows.length - 1))
      const k = i * n + j
      if (i && j) indices.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
    }),
  )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(parent, g, m)
}
export function tube(parent, m, points, r = 0.012, smooth = false) {
  const path = new T.CatmullRomCurve3(
    points.map((p) => vec(...p)),
    false,
    'catmullrom',
    smooth ? 0.46 : 0,
  )
  return mesh(parent, new T.TubeGeometry(path, (points.length - 1) * (smooth ? 6 : 1), r, 6), m)
}
export function plate(parent, m, points, z, depth = 0.015, b = 0.005) {
  const s = new T.Shape(points.map((p) => new T.Vector2(...p)))
  return mesh(
    parent,
    new T.ExtrudeGeometry(s, { depth, bevelSegments: 2, bevelThickness: b, bevelSize: b }),
    m,
    0,
    0,
    z,
  )
}
export function batch(parent) {
  const byMaterial = new Map()
  for (const o of [...parent.children]) {
    if (!o.isMesh) continue
    if (!byMaterial.has(o.material)) byMaterial.set(o.material, [])
    o.updateMatrix()
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.applyMatrix4(o.matrix)
    byMaterial.get(o.material).push(g)
    parent.remove(o)
    o.geometry.dispose()
  }
  for (let [m, gs] of byMaterial) {
    const obj = mesh(parent, mergeGeometries(gs), m)
    obj.castShadow = !m.transparent
    obj.receiveShadow = true
    gs.forEach((g) => g.dispose())
  }
}
