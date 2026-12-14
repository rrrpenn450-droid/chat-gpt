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
  } else if (g.cam === 3 && !tunnel(p.s)) {
    cam.position.copy(position(s - 16, p.x * 0.5, 27))
    cam.lookAt(position(s + 12, p.x * 0.6, 0))
    fov = 62
  } else if (g.cam === 1 || g.cam === 2) {
    cam.position.copy(
      car.body.localToWorld(
        g.cam === 1 ? new T.Vector3(0, 1.02, 1.123) : new T.Vector3(0.393, 1.051, -0.292),
      ),
    )
    cam.quaternion.copy(car.quaternion)
    cam.rotateY(Math.PI)
    cam.rotateX(-0.048)
    fov = (g.cam === 1 ? 67 : 79) + p.v * 0.111
  } else {
    const rear = 7.65 + Math.max(0, 1 - cam.aspect) * 4.3 + p.v * 0.021 + (g.boost ? 0.8 : 0),
      x = p.x + p.yaw * 1.92
    cam.position.copy(position(s - rear, clamp(x, -8.84, 8.84), 2.82 + p.v * 0.005 + p.y * 0.76))
    cam.lookAt(position(s + 5.9, p.x + p.yaw * 3.1, 0.43 + p.y * 0.64))
    cam.rotateZ(-p.roll * 0.49)
    fov = 53 + p.v * 0.15 + (g.boost ? 7 : 0)
  }
  if (g.phase === 'race') cam.position.y += g.shake * (Math.random() - 0.5) * 0.24
  cam.fov = g.phase === 'photo' ? fov : T.MathUtils.damp(cam.fov, fov, 6, dt)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
