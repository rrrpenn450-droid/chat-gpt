import * as T from 'three'
import { seasons } from '../world/seasons'
export function garageWeather() {
  const flakes = new T.InstancedMesh(
    new T.CircleGeometry(1, 8),
    new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }),
    360,
  )
  flakes.frustumCulled = false
  const particles = Array.from({ length: 360 }, () => [
    Math.random() * 12 - 6,
    Math.random() * 5.4,
    Math.random() * 10 - 7,
    Math.random(),
  ])
  const tmp = new T.Object3D()
  const update = (time, id) => {
    const { snow, wet } = seasons[id],
      rain = !snow && wet > 0.5
    flakes.count = rain ? 360 : snow ? 240 : 58
    flakes.material.color.set(rain ? 0xb7d8ff : snow ? 0xffffff : 0xffacbf)
    flakes.material.opacity = rain ? 0.31 : snow ? 0.81 : 0.91
    for (let i = 0; i < flakes.count; i++) {
      const [x, y, z, s] = particles[i]
      tmp.position.set(
        x + Math.sin(time * 0.65 + i) * 0.93,
        5.4 - ((time * (rain ? 13 : 0.61 + s * 0.58) + y) % 5.4),
        z,
      )
      if (Math.abs(x) < 2.3 && Math.abs(z) < 2.3 && tmp.position.y < 1.6) tmp.position.y = -1
      tmp.rotation.set(rain ? 0 : time + i, rain ? 0.79 : time * 1.52 + i, rain ? -0.14 : time + s * 12)
      const r = (0.012 + s * 0.018) * (snow ? 0.68 : 1)
      tmp.scale.set(rain ? 0.003 : r * 0.61, rain ? 0.132 : r, 1)
      tmp.updateMatrix()
      flakes.setMatrixAt(i, tmp.matrix)
    }
    flakes.instanceMatrix.needsUpdate = true
  }
  return { flakes, update }
}
