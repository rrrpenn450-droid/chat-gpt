import { CatmullRomCurve3, Vector3, Matrix4, Quaternion } from 'three'
const points = [
  [0, 0, 0],
  [0, 2, 200],
  [-39, 8, 309],
  [-145, 13, 351],
  [-238, 21, 321],
  [-318, 22, 351],
  [-336, 18, 441],
  [-238, 14, 531],
  [-218, 12, 596],
  [-279, 15, 643],
  [-397, 24, 578],
  [-479, 31, 432],
  [-512, 32, 280],
  [-608, 28, 173],
  [-667, 25, 48],
  [-634, 21, -24],
  [-542, 19, -26],
  [-488, 21, 62],
  // The straight part of the south span carries the jump and landing zone.
  [-464, 22.3, 77],
  [-436, 23, 80],
  [-409, 23, 69],
  [-396, 22, 46],
  [-396, 21, 21],
  [-403, 18, -15],
  [-417, 14, -81],
  [-434, 10, -161],
  [-392, 4, -234],
  [-293, -2, -287],
  [-184, -5, -229],
  [-68, -4, -157],
  [-9, -1, -105],
]
export const curve = new CatmullRomCurve3(
  points.map((p) => new Vector3(...p)),
  true,
)
curve.arcLengthDivisions = 4000
export const length = curve.getLength(),
  laps = 3
export const mod = (a, n) => ((a % n) + n) % n,
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  mix = (a, b, t) => a + (b - a) * t
export const wrap = (s) => mod(s, length)
export const tunnel = (s) => wrap(s) > 0.373 * length && wrap(s) < 0.469 * length
export const bridge = (s) => wrap(s) > 0.665 * length && wrap(s) < 0.759 * length
export const curb = (s) => Math.abs(sample(s).k) > 0.004
export const ramp = (s) => {
  let x = wrap(s) - length * 0.727
  return x >= 0 && x < 18 ? x * 0.078 : 0
}
const up = new Vector3(0, 1, 0),
  N = 4000
const positions = curve.getSpacedPoints(N)
export const route = positions.slice(0, N).map((p, i) => {
  const f = positions[(i + 2) % N]
    .clone()
    .sub(positions[mod(i - 2, N)])
    .normalize()
  const r = f.clone().cross(up).normalize()
  const u = r.clone().cross(f).normalize()
  return {
    p,
    f,
    r,
    u,
    q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(r.clone().negate(), u, f)),
  }
})
route.forEach(
  ({ r }, i) =>
    (route[i].k =
      (route[(i + 8) % N].f
        .clone()
        .sub(route[mod(i - 8, N)].f)
        .dot(r) *
        N) /
      (16 * length)),
)
export function sample(s) {
  return route[Math.round((wrap(s) * N) / length) % N]
}
export function position(s, x = 0, h = 0) {
  const n = (wrap(s) * N) / length,
    i = Math.floor(n),
    a = route[i],
    b = route[(i + 1) % N],
    k = n - i
  return a.p
    .clone()
    .lerp(positions[i + 1], n - i)
    .addScaledVector(a.r, x * (1 - k))
    .addScaledVector(b.r, x * k)
    .addScaledVector(a.u, h * (1 - k))
    .addScaledVector(b.u, h * k)
}
export const coneSites = Array.from({ length: 48 }, (_, i) => ({
  s: (length * ((i >> 2) + 0.55)) / 12 + (i % 4) * 4,
  x: (i & 4 ? 1 : -1) * 7.65,
}))
export function orientation(s, out) {
  const n = (wrap(s) * N) / length,
    i = Math.floor(n)
  return out.copy(route[i].q).slerp(route[(i + 1) % N].q, n - i)
}
