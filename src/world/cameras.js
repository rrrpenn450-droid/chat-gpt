import * as T from 'three'
import { sample, position, clamp, tunnel } from './track'
export function cameraView(cam, g, car, dt) {
  const p = g.p,
    s = p.s,
    t = sample(s),
    photo = g.photo
  let fov = 56
  if (g.phase === 'finish') {
    cam.position.copy(position(p.s - 8, 3, 2.4))
    cam.lookAt(position(p.s + 5, -1, 1.3))
    fov = 62
  } else if (g.phase === 'photo') {
    const center = car.position.clone().addScaledVector(t.u, 0.74)
    cam.position
      .copy(
        new T.Vector3()
          .setFromSphericalCoords(photo.d, Math.PI / 2 - photo.height, photo.angle)
          .applyQuaternion(t.q),
      )
      .add(center)
    cam.lookAt(center)
    fov = photo.fov
  } else if (p.v < -0.2 && g.cam !== 3) {
    cam.position.copy(position(s + 6.85, p.x, 2.4 + p.y))
    cam.lookAt(position(s - 5, p.x - p.yaw * 1.95, 0.51 + p.y))
    fov = 59
  } else if (g.cam === 3 && !tunnel(p.s)) {
    cam.position.copy(position(s - 16, p.x * 0.5, 27))
    cam.lookAt(position(s + 12, p.x * 0.6, 0))
    fov = 62
  } else if (g.cam === 1 || g.cam === 2) {
    cam.position.copy(
      car.body.localToWorld(
        g.cam === 1
          ? new T.Vector3(0, 1.02, 1.123)
          : new T.Vector3(0.4, g.id === 1 ? 1.014 : 1.074, -0.327),
      ),
    )
    cam.quaternion.copy(car.quaternion).multiply(car.body.quaternion)
    cam.rotateY(Math.PI)
    cam.rotateX(g.cam === 2 ? -0.092 : -0.055)
    if (g.cam === 2) {
      cam.rotateY(-p.turn * 0.075)
      cam.rotateZ(-p.roll * 0.47)
      cam.translateZ(clamp(p.ax * 0.00125, -0.026, 0.018))
      cam.translateY(0.0019 * Math.sin(g.elapsed * 2.35))
    }
    fov = (g.cam === 1 ? 67 : 74) + p.v * 0.079
  } else {
    const rear = 7.65 + Math.max(0, 1 - cam.aspect) * 4.3 + p.v * 0.021 + (g.boost ? 0.8 : 0),
      x = p.x - p.yaw * 3.8
    cam.position.copy(
      position(s - rear, clamp(x, -8.84, 8.84), 2.56 + p.v * 0.004 + p.y * 0.76 + p.heave * 0.37),
    )
    cam.lookAt(position(s + 5.9, p.x + p.yaw * 4.5, 0.55 + p.y * 0.64 + p.heave * 0.53))
    cam.rotateZ(-p.roll * 0.49)
    fov = 53 + p.v * 0.15 + (g.boost ? 7 : 0)
  }
  if (g.phase === 'race') cam.position.y += g.shake * (Math.random() - 0.5) * 0.24
  cam.fov = g.phase === 'photo' ? fov : T.MathUtils.damp(cam.fov, fov, 6, dt)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
