import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { surface, surfaceWithColor, surfaceDecal } from './textures'
const up = new T.Vector3(0, 1, 0)
const branch = (a, b, r1, r2) => {
  const d = b.clone().sub(a)
  const g = new T.CylinderGeometry(r2, r1, d.length(), 6, 1, true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()))
  return g.translate(...a.clone().lerp(b, 0.5).toArray())
}
export function grove(tree) {
  const bark = new T.MeshStandardMaterial({ ...surface('bark'), color: 0x49332d, roughness: 0.92 })
  const flowers = surfaceDecal(
    'petalClusters',
    (ctx, w, h) => {
      const t = tree.image
      ctx.drawImage(t, t.width * 0.205, t.height * 0.065, t.width * 0.6, t.height * 0.308, 0, 0, w, h)
      const width = ctx.canvas.width,
        height = ctx.canvas.height
      const im = ctx.getImageData(0, 0, width, height)
      for (let j = 0; j < height; j++)
        for (let i = 0; i < width; i++) {
          const x = (i / width) * 2 - 1,
            y = (j / height) * 2 - 1,
            u = (i * w) / width,
            v = (j * h) / height,
            k = (j * width + i) * 4
          const n =
            0.105 * Math.sin(u * 0.27) * Math.cos(v * 0.24) +
            0.04 * Math.sin(u * 1.336 + v * 0.72) +
            0.13 * Math.sin(u * 0.074 + v * 0.077)
          const r = Math.hypot(x, y)
          im.data[k + 3] *= Math.min(1, Math.max(0, Math.min(0.95 - r, 0.78 + n - r) * 17))
        }
      ctx.putImageData(im, 0, 0)
    },
    384,
    256,
  )
  const blossom = new T.MeshStandardMaterial({
    ...surfaceWithColor('leaf', flowers),
    roughness: 0.82,
    normalScale: new T.Vector2(0.24, 0.24),
    alphaTest: 0.39,
    side: T.DoubleSide,
    emissive: 0x260d14,
  })
  const V = (...x) => new T.Vector3(...x)
  const branches = [branch(V(0, -0.05, 0), V(0.034, 0.32, 0.021), 0.051, 0.032)]
  const batches = []
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      r = i === 7 ? 0.13 : 0.34 + 0.136 * Math.sin(i * 3.1)
    const joint = V(Math.cos(a) * r * 0.58, 0.455 + i * 0.024, Math.sin(a) * r * 0.58)
    const outer = V(Math.cos(a) * r, 0.604 + i * 0.036, Math.sin(a) * r)
    branches.push(
      branch(V(0.034, 0.309, 0.021), joint, 0.025, 0.018),
      branch(joint, outer, 0.018, 0.008),
    )
    for (let j of [-1, 1]) {
      const end = outer.clone().add(V(0.155 * Math.sin(a) * j, 0.065 * j, -0.155 * Math.cos(a) * j))
      branches.push(branch(joint, end, 0.013, 0.004))
      for (let layer = 0; layer < 3; layer++) {
        const g = new T.PlaneGeometry(0.608, 0.43, 3, 2)
        const p = g.attributes.position
        for (let k = 0; k < p.count; k++) p.setZ(k, 0.053 * Math.sin(i + j + k))
        g.rotateX(layer === 2 ? -1.27 : -0.32 + 0.14 * j)
        g.rotateY(a + layer * 1.57 + j * 0.45)
        g.translate(...end.toArray())
        g.computeVertexNormals()
        batches.push(g)
      }
    }
  }
  const limbs = mergeGeometries(branches),
    crown = mergeGeometries(batches)
  return { limbs, crown, bark, blossom, pine: needles(4) }
}

// Three-dimensional tiers of foliage around each trunk, also used for the distant forest.
export function needles(layers) {
  const tiers = []
  for (let i = 0; i < layers; i++) {
    const g = new T.PlaneGeometry(0.604, 1, 2, 1)
    g.attributes.position.setZ(1, 0.044)
    g.attributes.position.setZ(4, 0.062)
    g.rotateY((Math.PI * i) / layers)
    g.translate(0, 0.5, 0)
    tiers.push(g)
  }
  return mergeGeometries(tiers)
}

export function pineMaterial() {
  const map = surfaceDecal(
    'spruce',
    (ctx, w, h) => {
      let state = 615
      const rand = () => (state = Math.imul(state, 16807) >>> 0) / 4294967296
      function brush(x, y, a, l, weight, d, shade) {
        ctx.strokeStyle = 'hsl(160,15%,' + shade + '%)'
        ctx.lineWidth = weight
        ctx.beginPath()
        ctx.moveTo(x, y)
        const dx = Math.cos(a) * l,
          dy = Math.sin(a) * l
        ctx.lineTo(x + dx, y + dy)
        ctx.stroke()
        if (!d) return
        for (let j = 1; j <= 9; j++) {
          const t = (j + rand()) / 11
          brush(
            x + t * dx,
            y + t * dy,
            a + (j % 2 ? 1 : -1) * (0.4 + rand() * 0.78),
            l * (0.14 + 0.27 * (1 - t)) * (1 + rand() * 0.46),
            Math.max(1.44, weight * 0.49),
            d - 1,
            shade + rand() * 12,
          )
        }
      }
      ctx.fillStyle = '#504135'
      ctx.fillRect(188, 24, 8, h - 24)
      for (let i = 0; i < 151; i++) {
        const k = i / 151,
          r = (0.7 + rand() * 0.5) * (1 - k * 0.93) * 161
        const ang = 0.15 + rand() * 0.68
        brush(192, 601 - k * 573, i % 2 ? ang : Math.PI - ang, r, 5, 3, 22 + rand() * 43 + k * 22)
      }
    },
    384,
    704,
  )
  return new T.MeshStandardMaterial({
    ...surfaceWithColor('leaf', map),
    roughness: 0.88,
    normalScale: new T.Vector2(0.3, 0.3),
    color: 0x426253,
    alphaTest: 0.29,
    side: T.DoubleSide,
  })
}
