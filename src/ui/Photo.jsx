import React, { useRef } from 'react'
import { Camera, X } from 'lucide-react'
import { Button } from './Garage'
import { clamp } from '../world/track'
export const filters = [
  'none',
  'saturate(1.33) contrast(1.1)',
  'grayscale(1) contrast(1.15)',
  'sepia(.44) saturate(1.4)',
]
export function Photo({ game: g, refresh, resume }) {
  const drag = useRef(),
    p = g.photo
  const set = (key, v) => {
    p[key] = v
    refresh()
  }
  function save() {
    const src = document.querySelector('#root canvas'),
      c = document.createElement('canvas')
    c.width = src.width
    c.height = src.height
    const ctx = c.getContext('2d')
    ctx.filter = filters[p.filter]
    ctx.drawImage(src, 0, 0)
    const a = document.createElement('a')
    a.download = 'Fuji-Rush-' + Date.now() + '.png'
    a.href = c.toDataURL()
    a.click()
  }
  return (
    <div className="photo">
      <div
        className="rotate"
        onPointerDown={(e) => {
          drag.current = [e.clientX, e.clientY]
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!drag.current) return
          p.angle -= (e.clientX - drag.current[0]) * 0.009
          p.height = clamp(p.height + (e.clientY - drag.current[1]) * 0.008, -0.04, 1.49)
          drag.current = [e.clientX, e.clientY]
        }}
        onWheel={(e) => set('d', clamp(p.d + e.deltaY * 0.008, 3.8, 25))}
      />
      <section>
        <header>
          <h2>Фоторежим</h2>
          <Button title="В гонку" onClick={resume}>
            <X />
          </Button>
        </header>
        {[
          ['fov', 'Поле зрения', 18, 90],
          ['blur', 'Размытие', 0, 100],
          ['d', 'Расстояние', 4, 25],
        ].map(([k, t, min, max]) => (
          <label key={k} className="slider">
            {t}
            <strong>
              {Math.round(p[k])}
              {k === 'fov' ? '°' : k === 'd' ? ' м' : '%'}
            </strong>
            <input
              type="range"
              min={min}
              max={max}
              value={p[k]}
              onChange={(e) => set(k, +e.target.value)}
            />
          </label>
        ))}
        <div className="choices">
          {['Без фильтра', 'Контраст', 'Моно', 'Ретро'].map((v, i) => (
            <button key={i} className={p.filter === i ? 'on' : ''} onClick={() => set('filter', i)}>
              {v}
            </button>
          ))}
        </div>
        <button className="primary" onClick={save}>
          <Camera />
          Сохранить
        </button>
      </section>
    </div>
  )
}
