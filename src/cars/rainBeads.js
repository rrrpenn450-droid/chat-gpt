import * as T from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'

// Sample the finished, curved panels, including the shoulders of the hood and roof.
export function bodyRain(car, cheap, parent = car.body, shell, glazing) {
  const capacity = cheap ? 130 : 740
  const geometry = new T.SphereGeometry(1, cheap ? 6 : 8, 5)
  const material = new T.MeshPhysicalMaterial({
    color: 0x8ba9bc,
    roughness: 0.13,
    metalness: 0.29,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  })
  const beads = new T.InstancedMesh(geometry, material, capacity)
  beads.name = 'Rain beads on bodywork'
  beads.visible = false
  beads.count = 0
  beads.renderOrder = 4
  parent.add(beads)
  const paint = shell ?? parent.children.find((part) => part.material === car.paint)
  const glass = glazing ?? parent.children.find((part) => part.material === car.glass)
  const tmp = new T.Object3D()
  const normal = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)
  let drops,
    previousTime = -1,
    previousAmount = -1
  return (time, amount) => {
    beads.visible = amount > 0.015
    if (!beads.visible || (Math.abs(time - previousTime) < 0.052 && amount === previousAmount)) return
    if (!drops && paint) {
      const bodySampler = new MeshSurfaceSampler(paint).build()
      const glassSampler = glass ? new MeshSurfaceSampler(glass).build() : bodySampler
      drops = []
      for (let attempt = 0; drops.length < capacity && attempt < capacity * 10; attempt++) {
        const onGlass = attempt % 4 === 0
        const sampler = onGlass ? glassSampler : bodySampler
        sampler.sample(tmp.position, normal)
        const { x, y, z } = tmp.position
        const top = Math.abs(normal.y)
        if (y < 0.42 || top < 0.18 || (onGlass && !cheap && z > 0.18 && Math.abs(x) < 0.71)) continue
        if (top > 0.46 && (y > 0.73 || Math.abs(x) < 0.76)) {
          if (normal.y < 0) normal.negate()
        } else if (normal.x * x < 0) normal.negate()
        const size = 0.0045 + Math.random() ** 2.8 * 0.014
        const run = onGlass || top < 0.52
        drops.push({
          point: tmp.position.clone().addScaledVector(normal, size * 0.26 + 0.0015),
          orientation: new T.Quaternion().setFromUnitVectors(up, normal),
          size,
          run,
          phase: Math.random(),
          duration: 1.7 + Math.random() * 3.8,
          activation: Math.random(),
        })
      }
      beads.frustumCulled = false
    }
    if (!drops) return
    previousTime = time
    previousAmount = amount
    material.opacity = 0.24 + 0.55 * amount
    beads.count = 0
    for (const drop of drops) {
      if (drop.activation > amount) continue
      const age = (time / drop.duration + drop.phase) % 1
      const swell = T.MathUtils.smoothstep(age, 0, 0.14) * (1 - T.MathUtils.smoothstep(age, 0.79, 1))
      const size = drop.size * swell
      if (size < 0.001) continue
      tmp.position.copy(drop.point)
      tmp.quaternion.copy(drop.orientation)
      tmp.scale.set(size, size * 0.48, size * (drop.run ? 1 + age * 0.6 : 1))
      tmp.updateMatrix()
      beads.setMatrixAt(beads.count++, tmp.matrix)
    }
    beads.instanceMatrix.needsUpdate = true
  }
}
