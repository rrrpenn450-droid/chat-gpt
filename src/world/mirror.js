import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mesh, std } from '../cars/geometry'

// A short rear camera pass. Project the image onto a physical mirror in the
// cockpit. Never render the display into itself or overwrite the main shadows.
export function rearView(car, gl, scene, id) {
  const group = new T.Group()
  car.body.add(group)
  group.position.set(0.079, id === 1 ? 1.137 : 1.218, 0.16)
  group.rotation.y = -0.28
  group.rotation.x = 0.075
  const rim = std(0x191b21, 0.24, 0.52)
  mesh(group, new RoundedBoxGeometry(0.251, 0.078, 0.029, 3, 0.012), rim)
  mesh(group, new RoundedBoxGeometry(0.021, 0.065, 0.016, 2, 0.005), rim, 0, 0.053, 0.01)
  const rt = new T.WebGLRenderTarget(416, 104)
  const glass = new T.MeshBasicMaterial({ map: rt.texture, color: 0xe2edff })
  const plane = new T.PlaneGeometry(0.236, 0.06)
  const view = mesh(group, plane, glass, 0, 0, -0.015, 0, Math.PI)
  view.scale.x = -1
  const sideViews = new T.Group()
  car.body.add(sideViews)
  for (const side of [-1, 1]) {
    const g = new T.CircleGeometry(1, 34)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.5 + side * 0.363 + (uv.getX(i) - 0.5) * 0.255, 0.5 + (uv.getY(i) - 0.5) * 0.38)
    const o = mesh(sideViews, g, glass, side * 1.095, 0.944, 0.51, 0, Math.PI + side * 0.147)
    o.scale.set(-0.121, 0.041, 1)
  }
  sideViews.visible = false
  group.visible = false
  const camera = new T.PerspectiveCamera(26, 4, 0.2, 3300)
  const eye = new T.Vector3(),
    aim = new T.Vector3()
  let last = -1
  return {
    update(g, quality) {
      group.visible = g.cam === 2 && g.phase !== 'photo' && g.phase !== 'finish' && g.p.v >= -0.2
      sideViews.visible = group.visible
      if (!group.visible || g.elapsed - last < 1 / [8, 15, 24][quality]) return
      last = g.elapsed
      car.updateWorldMatrix(true, false)
      camera.position.copy(car.localToWorld(eye.set(0, 1.34, -2.16)))
      camera.up.set(0, 1, 0).applyQuaternion(car.quaternion)
      camera.lookAt(car.localToWorld(aim.set(0, 1.02, -23)))
      const clear = gl.autoClear,
        old = gl.getRenderTarget(),
        shadows = gl.shadowMap.autoUpdate
      try {
        car.visible = false
        gl.autoClear = true
        gl.shadowMap.autoUpdate = false
        gl.setRenderTarget(rt)
        gl.render(scene, camera)
      } finally {
        gl.setRenderTarget(old)
        gl.autoClear = clear
        gl.shadowMap.autoUpdate = shadows
        car.visible = true
      }
    },
    dispose() {
      car.body.remove(group, sideViews)
      sideViews.children.forEach((o) => o.geometry.dispose())
      rt.dispose()
      group.children.forEach((o) => o.geometry.dispose())
      rim.dispose()
      glass.dispose()
    },
  }
}
