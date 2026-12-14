import * as T from 'three'
import { canvas } from './textures'
export function reflectionMap(gl, img, night = 0, fog = 0) {
  const t = canvas(1024, 512, (c, w, h) => {
    c.fillStyle = '#242835'
    c.fillRect(0, 0, w, h)
    c.drawImage(img, 0, 45, w, 405)
    c.fillStyle = 'rgba(12,21,50,' + night * 0.9 + ')'
    c.fillRect(0, 0, w, h)
    c.fillStyle = 'rgba(194,212,225,' + fog * 0.61 + ')'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#12131b'
    c.fillRect(0, 269, w, 243)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = night ? '#f62973' : 'white'
      c.fillRect(i * 265, 199, 210, 8)
      c.fillStyle = night ? '#52ceff' : '#b0d7ff'
      c.fillRect(i * 265 + 14, 241, 163, 3)
    }
    c.fillStyle = '#fffded'
    c.fillRect(0, 0, w, 64)
  })
  t.mapping = T.EquirectangularReflectionMapping
  const pm = new T.PMREMGenerator(gl),
    rt = pm.fromEquirectangular(t)
  t.dispose()
  pm.dispose()
  return rt
}
