import * as T from 'three'
import { clamp, curb, position, ramp, sample, wrap, length } from './track'

const capacity = 12288
const lifetime = 34
const spacing = 0.42

function pavement(s, x) {
  const edge = Math.abs(x)
  const kerb =
    edge > 6.96 && edge < 8 && curb(s)
      ? Math.max(0, Math.min(0.084, 0.009 + (edge - 6.96) * 0.22, (8 - edge) * 1.34))
      : 0
  const raised = ramp(s)
  return position(s, x, raised + (raised ? 0.013 : kerb) + 0.015)
}

export function skidmarks(root, illuminant) {
  const geo = new T.BufferGeometry()
  const attribute = (name, width) => {
    const a = new T.BufferAttribute(new Float32Array(capacity * 4 * width), width)
    geo.setAttribute(name, a.setUsage(T.DynamicDrawUsage))
    return a
  }
  const points = attribute('position', 3)
  const coords = attribute('uv', 2)
  const rubber = attribute('rubber', 4)
  const indices = new Uint16Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const v = i * 4
    indices.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6)
  }
  geo.setIndex(new T.BufferAttribute(indices, 1))
  geo.setDrawRange(0, 0)
  const mat = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      wet: { value: 0 },
      night: { value: 0 },
      illuminant,
      fogTint: { value: new T.Color() },
      fogDensity: { value: 0 },
    },
    vertexShader: `
      attribute vec4 rubber;
      varying vec4 vRubber;
      varying vec2 tread;
      varying vec3 worldPoint;
      void main() {
        vRubber = rubber;
        tread = uv;
        worldPoint = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint,1.);
      }
    `,
    fragmentShader: `
      uniform float clock, wet, night, fogDensity;
      uniform vec3 fogTint, illuminant;
      varying vec4 vRubber;
      varying vec2 tread;
      varying vec3 worldPoint;

      float grain(vec2 p) {
        return fract(sin(dot(mod(p, 913.), vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        float age = clock - vRubber.x;
        float fade = 1. - smoothstep(7., ${lifetime}.0, age);
        float edge = smoothstep(0., .14, min(tread.x, 1. - tread.x));
        float across = tread.x + vRubber.z * .16 * sin(tread.y * 1.8);
        float grooveDistance = abs(fract(across * 5. - .15) - .5);
        float groove = smoothstep(.055, .15 + min(.25, fwidth(across)*2.), grooveDistance);
        float sipes = smoothstep(.04, .20, abs(fract(tread.y * 14. + abs(tread.x-.5)*3.)-.5));
        float micro = mix(grain(floor(tread * vec2(104., 1074.))), .5,
          smoothstep(.005, .045, fwidth(tread.y)));
        float ink = (.44 + .40 * groove + .09 * sipes + .11 * micro);
        vec3 eye = normalize(cameraPosition - worldPoint);
        vec3 lamp = illuminant - worldPoint;
        vec3 lightDir = normalize(mix(vec3(-.54,.56,-.61), normalize(lamp), night));
        float shine = pow(max(0., dot(reflect(-lightDir, vec3(0.,1.,0.)), eye)), 14.);
        shine *= mix(1., 1. / (1. + dot(lamp,lamp)*.009), night);
        vec3 base = vec3(.012,.012,.014) + vec3(.12,.13,.15) * shine * vRubber.y *
          (1. + wet) * (.54 + .46 * vRubber.z);
        float fogPass = exp(-pow(length(cameraPosition-worldPoint) * fogDensity, 2.));
        gl_FragColor = vec4(mix(fogTint, base, fogPass),
          edge * ink * fade * vRubber.w * vRubber.y * fogPass * .90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  root.add(mesh)
  const lanes = []
  const revisions = new Uint32Array(capacity)
  let written = 0
  let dirty = false
  const setEnd = (segment, end) => {
    if (revisions[segment.slot] !== segment.revision) return
    const base = segment.slot * 4
    for (let j = 0; j < 4; j++) {
      const d = j < 2 ? segment.from : segment.to
      rubber.setW(
        base + j,
        T.MathUtils.smoothstep(d, 0, 1.35) * T.MathUtils.smoothstep(end - d, 0, 2.15),
      )
    }
    rubber.addUpdateRange(base * 4, 16)
    dirty = true
  }
  const section = (contact, distance, axisS, axisX) => {
    const half = 0.115 + contact.slip * 0.065
    return {
      ...contact,
      distance,
      edges: [-1, 1].map((side) =>
        pavement(contact.s - axisX * half * side, contact.x + axisS * half * side),
      ),
    }
  }
  const append = (lane, point, axisS, axisX, stride) => {
    const previous = lane.section ?? section(lane.contact, 0, axisS, axisX)
    const next = section(point, previous.distance + stride, axisS, axisX)
    const slot = written % capacity
    const segment = { slot, revision: ++written, from: previous.distance, to: next.distance }
    revisions[slot] = written
    const base = slot * 4
    ;[previous, next].forEach((row, i) =>
      row.edges.forEach(({ x, y, z }, j) => {
        const v = base + i * 2 + j
        points.setXYZ(v, x, y, z)
        coords.setXY(v, j, row.distance)
        rubber.setXYZW(v, row.time, row.power, row.slip, 0)
      }),
    )
    points.addUpdateRange(base * 3, 12)
    coords.addUpdateRange(base * 2, 8)
    lane.tip.push(segment)
    for (const recent of lane.tip) setEnd(recent, next.distance)
    while (lane.tip.length && next.distance - lane.tip[0].to >= 2.15) lane.tip.shift()
    lane.contact = point
    lane.section = next
  }

  return (g, dt, fog) => {
    const u = mat.uniforms
    u.clock.value = g.elapsed
    u.wet.value = g.wet
    u.night.value = g.night
    u.fogTint.value.copy(fog.color)
    u.fogDensity.value = fog.density
    if (!dt) return
    g.cars.forEach((car, i) => {
      const delta = Math.abs(wrap(car.s - g.p.s + length / 2) - length / 2)
      const yaw = car.yaw || 0
      const slip = Math.min(1, Math.abs(yaw - Math.atan2(car.dx || 0, Math.max(car.v, 1))) * 2.45)
      for (const side of [-1, 1]) {
        const index = i * 2 + Number(side === 1)
        const s = car.s - 1.41 * Math.cos(yaw) - side * 0.926 * Math.sin(yaw)
        const x = car.x - 1.41 * Math.sin(yaw) + side * 0.926 * Math.cos(yaw)
        if (!car.slip || car.airborne || car.finish || car.v < 5 || delta > 160 || Math.abs(x) > 7.79) {
          lanes[index] = undefined
          continue
        }
        const target = {
          s,
          x,
          slip,
          time: g.elapsed,
          power: clamp(0.53 + slip * 0.44 + +car.brake * 0.14, 0, 1),
        }
        const lane = lanes[index] ?? (lanes[index] = { contact: target, tip: [] })
        const from = lane.contact
        const ds = s - from.s,
          dx = x - from.x
        const d = Math.hypot(ds, dx)
        // Recoveries and the ramp lip are genuine discontinuities in the road.
        if (d > 13 || Math.abs(ramp(s) - ramp(from.s)) > 1) {
          lanes[index] = { contact: target, tip: [] }
          continue
        }
        if (d < spacing) continue
        const count = Math.ceil(d / 0.61)
        for (let step = 1; step <= count; step++) {
          const t = step / count
          append(
            lane,
            {
              s: T.MathUtils.lerp(from.s, s, t),
              x: T.MathUtils.lerp(from.x, x, t),
              time: T.MathUtils.lerp(from.time, target.time, t),
              slip: T.MathUtils.lerp(from.slip, slip, t),
              power: T.MathUtils.lerp(from.power, target.power, t),
            },
            ds / d,
            dx / d,
            d / count,
          )
        }
      }
    })
    if (!dirty) return
    dirty = false
    for (const a of [points, coords, rubber]) a.needsUpdate = true
    geo.setDrawRange(0, Math.min(written, capacity) * 6)
  }
}
