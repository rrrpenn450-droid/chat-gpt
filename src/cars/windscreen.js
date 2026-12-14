import * as T from 'three'
import { vec, mesh } from './geometry'
import { decal } from '../world/textures'

// Follow the exact loft used by the windscreen. The centre of the glass is more
// curved than the sides, so each segment has its own pair of attachment points.
export function windscreen(car, cab, rubber, metal) {
  const curves = cab[0].map((_, i) => new T.CatmullRomCurve3(cab.map((row) => vec(...row[i]))))
  const glass = (x, h, offset = 0) => {
    const t = (Math.min(1, h) * 2) / (cab.length - 1)
    const f = Math.max(0.001, Math.min(17.999, 9 * (x / curves[18].getPoint(t).x + 1))),
      i = Math.floor(f)
    const p = curves[i].getPoint(t).lerp(curves[i + 1].getPoint(t), f - i)
    p.y += offset
    return p
  }
  const root = new T.Group()
  car.body.add(root)
  const pivots = [-0.57, 0.085]
  const arms = pivots.map((x) => {
    const parts = []
    for (let i = 0; i < 6; i++)
      parts.push(mesh(root, new T.CylinderGeometry(0.008, 0.009, 1, 6), rubber))
    parts.push(mesh(root, new T.CylinderGeometry(0.006, 0.011, 1, 6), metal))
    return parts
  })
  const beads = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      opacity: 0.6,
      map: decal(
        'bead',
        (ctx, w) => {
          const g = ctx.createRadialGradient(14, 11, 0, 16, 16, 14)
          g.addColorStop(0, '#12183139')
          g.addColorStop(0.64, '#15203366')
          g.addColorStop(0.86, '#e1f3ffd9')
          g.addColorStop(1, '#ffffff00')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, w, w)
          ctx.fillStyle = '#fff'
          ctx.beginPath()
          ctx.arc(11, 10, 2, 0, Math.PI * 2)
          ctx.fill()
        },
        32,
        32,
      ),
    }),
    420,
  )
  beads.renderOrder = 5
  root.add(beads)
  const tmp = new T.Object3D()
  const drops = Array.from({ length: 420 }, () => {
    const h = Math.random() * 0.93 + 0.04
    const x = (Math.random() * 1.92 - 0.96) * curves[18].getPoint((h * 2) / 7).x
    const distances = pivots.map((p) => Math.hypot(x - p, h - 0.046))
    const angles = pivots.map((p) => Math.atan2(h - 0.046, x - p))
    return {
      point: glass(x, h, -0.005),
      size: 0.004 + Math.random() ** 3 * 0.017,
      phase: Math.random(),
      distances,
      angles,
      last: -1,
    }
  })
  const up = vec(0, 1, 0)
  let prev = -1
  car.wipe = (time, wet, inside) => {
    const amount = T.MathUtils.smoothstep(wet, 0.42, 0.8)
    const angle = 0.035 + amount * 0.842 * (1 - Math.cos(time * 4.76))
    if (angle !== prev)
      arms.forEach((parts, i) => {
        const at = (d, k) => glass(pivots[i] + d * Math.cos(angle), 0.046 + d * Math.sin(angle), k)
        parts.forEach((part, j) => {
          const start = j === 6 ? at(0, 0.026) : at(0.104 + 0.091 * j, 0.014)
          const end = j === 6 ? at(0.382, 0.028) : at(0.104 + 0.091 * (j + 1), 0.014)
          part.position.copy(start).lerp(end, 0.5)
          part.scale.y = end.distanceTo(start) + 0.002
          part.quaternion.setFromUnitVectors(up, end.sub(start).normalize())
        })
      })
    beads.visible = inside && amount > 0
    if (beads.visible) {
      beads.count = 0
      for (const drop of drops) {
        if (
          drop.angles.some(
            (a, i) =>
              drop.distances[i] < 0.66 &&
              drop.distances[i] > 0.1 &&
              a >= Math.min(angle, prev) &&
              a <= Math.max(angle, prev),
          )
        )
          drop.last = time
        const age = (time * 0.44 + drop.phase) % 1
        if (time - drop.last < 0.14 + drop.phase * 0.78 || age > 0.65 * amount) continue
        tmp.position.copy(drop.point)
        tmp.rotation.x = -1.05
        tmp.scale.set(drop.size, drop.size * (1 + age), 1)
        tmp.updateMatrix()
        beads.setMatrixAt(beads.count++, tmp.matrix)
      }
      beads.instanceMatrix.needsUpdate = true
    }
    prev = angle
  }
  car.wipe(0, 0, false)
}
