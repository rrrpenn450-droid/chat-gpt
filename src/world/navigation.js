import * as T from 'three'
import { sample, position, clamp, ramp, length } from './track'
import { autos } from '../cars/specs'
import { decal } from './textures'

// Derive a contour map from the very same height grid used in the scene.
// World north points up the display, and world right is local negative X.
export function contours(terrain) {
  const { widthSegments: n, heightSegments: m } = terrain.geometry.parameters
  const p = terrain.geometry.attributes.position
  const c = document.createElement('canvas')
  c.width = n * 3
  c.height = m * 3
  const ctx = c.getContext('2d')
  const height = (x, z) => p.getY(z * (n + 1) + x)
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const h = height(i, j),
        dx = height(i + 1, j) - h,
        dz = height(i, j + 1) - h
      const shade = clamp(20 + h * 0.114 + dx * 0.49 - dz * 0.43, 15, 37)
      const x = (n - i - 1) * 3,
        y = (m - j - 1) * 3
      ctx.fillStyle = h < -19 ? '#20577b' : 'hsl(165,21%,' + shade + '%)'
      ctx.fillRect(x, y, 3, 3)
      if (h > -19 && Math.floor(h / 13) !== Math.floor((h + dx + dz) / 13)) {
        ctx.fillStyle = '#cef8e027'
        ctx.fillRect(x, y, 2, 2)
      }
    }
  ctx.fillStyle = '#bd8765'
  for (let i = 0; i < 36; i++) {
    const v = position(2346 + (i % 21) * 11.25, i < 21 ? 18 : -18)
    ctx.fillRect(((236 - v.x) / 1176) * c.width, ((827 - v.z) / 1230) * c.height, 4, 4)
  }
  return c.toDataURL()
}

export function lineGuide(root) {
  const mat = new T.MeshBasicMaterial({
    map: decal(
      'apex-arrow',
      (c, w, h) => {
        c.fillStyle = 'white'
        c.beginPath()
        c.moveTo(w * 0.5, 0)
        c.lineTo(w, h * 0.61)
        c.lineTo(w, h)
        c.lineTo(w * 0.5, h * 0.47)
        c.lineTo(0, h)
        c.lineTo(0, h * 0.61)
        c.fill()
      },
      128,
      128,
    ),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const count = 34,
    markers = new T.InstancedMesh(new T.PlaneGeometry(1.02, 1.56), mat, count)
  markers.frustumCulled = false
  const tmp = new T.Object3D(),
    color = new T.Color()
  root.add(markers)
  const step = length / 720
  // Keep each chevron fixed in world space; only its advice changes with speed.
  return (g) => {
    const p = g.p
    markers.visible = g.showLine && p.v >= 0 && g.phase !== 'photo'
    if (!markers.visible) return
    const traction = autos[g.id].grip * (1 - 0.28 * g.wet - 0.055 * g.fog - 0.089 * g.snow)
    for (let i = 0; i < count; i++) {
      const s = step * (Math.floor(p.s / step) + i + 2)
      const k = sample(s).k
      const target = clamp(289 * k - 115 * sample(s + 42).k, -4.4, 4.4)
      let risk = 0
      for (let d = 0; d < 90; d += 8) {
        const r = Math.abs(sample(s + d).k)
        const maxV2 = traction * (16 / (r + 0.0001) + d * 26)
        risk = Math.max(risk, (p.v * p.v) / maxV2)
      }
      tmp.position.copy(position(s, target, ramp(s) + 0.05))
      tmp.quaternion.copy(sample(s).q)
      tmp.rotateX(Math.PI * 0.5 - (ramp(s) ? 0.078 : 0))
      tmp.updateMatrix()
      markers.setMatrixAt(i, tmp.matrix)
      markers.setColorAt(
        i,
        color.set(risk > 1 ? 0xff2951 : risk > 0.77 ? 0xffbc28 : 0x42ffca).multiplyScalar(1.5),
      )
    }
    markers.instanceColor.needsUpdate = markers.instanceMatrix.needsUpdate = true
  }
}
