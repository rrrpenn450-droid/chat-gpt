import React from 'react'
import {
  Pause,
  Camera,
  Video,
  CloudSun,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Zap,
  Disc,
  Trophy,
} from 'lucide-react'
import { Button, Modal, SettingsPanel, weather } from './Garage'
import { Photo } from './Photo'
import { autos } from '../cars/specs'
import { sample, route } from '../world/track'
const map = route
  .filter((_, i) => !(i % 12))
  .map(({ p }) => [-p.x, -p.z].join(','))
  .join(' ')
export const format = (s) => {
  const t = Math.round(s * 100)
  return !Number.isFinite(t)
    ? '–:––.––'
    : Math.floor(t / 6000) + ':' + ((t % 6000) / 100).toFixed(2).padStart(5, '0')
}
function MiniMap({ g }) {
  return (
    <svg className="map" viewBox="-58 -700 810 1000">
      <polygon points={map} stroke="#080f21b0" strokeWidth="57" fill="none" />
      <polygon points={map} stroke="white" strokeWidth="23" fill="none" />
      {g.cars
        .slice()
        .reverse()
        .map((a) => {
          let { p, f } = sample(a.s)
          return a === g.p ? (
            <path
              key={a.name}
              fill="#ff2144"
              stroke="white"
              strokeWidth="6"
              d="M0 -47 L33 36 L0 21 L-33 36Z"
              transform={`translate(${-p.x} ${-p.z}) rotate(${(Math.atan2(-f.x, f.z) * 180) / Math.PI})`}
            />
          ) : (
            <circle
              key={a.name}
              fill="#171c2d"
              stroke="#fff"
              strokeWidth="7"
              cx={-p.x}
              cy={-p.z}
              r="18"
            />
          )
        })}
    </svg>
  )
}
function Speed({ g }) {
  return (
    <div className="speed">
      <svg viewBox="0 0 220 220">
        <g transform="rotate(140 110 110)" fill="none">
          <circle
            stroke="#ffffff59"
            cx="110"
            cy="110"
            r="96"
            strokeWidth="8"
            pathLength="100"
            strokeDasharray="72 100"
          />
          <circle
            stroke={g.rpm > 7500 ? '#ff2140' : 'white'}
            strokeWidth="8"
            cx="110"
            cy="110"
            r="96"
            pathLength="100"
            strokeDasharray={Math.min(72, g.rpm / 121) + ' 100'}
          />
          <circle
            stroke="white"
            cx="110"
            cy="110"
            r="84"
            strokeWidth="8"
            pathLength="100"
            strokeDasharray=".31 3.69"
            strokeDashoffset="0"
            clipPath="inset(0)"
          />
        </g>
      </svg>
      <b>{g.gear}</b>
      <strong>{Math.round(g.p.v * 3.6)}</strong>
      <small>КМ/Ч</small>
      <div className="boost">
        <Zap />
        <span>
          <i style={{ width: g.nitro * 100 + '%' }} />
        </span>
      </div>
    </div>
  )
}
function Results({ game: g, start, exit }) {
  const list = [...g.cars].sort((a, b) => (a.finish || Infinity) - (b.finish || Infinity) || b.s - a.s)
  return (
    <div className="shade results">
      <section>
        <div className="eyebrow">
          <em />
          Финиш • Кольцо Фудзи
        </div>
        <h2>{g.rank} место</h2>
        <div className="podium">
          {[1, 0, 2].map((i) => (
            <div key={i}>
              <Trophy />
              {list[i].name}
              <strong>{i + 1}</strong>
            </div>
          ))}
        </div>
        {list.map((a, i) => (
          <div className={'result ' + (a === g.p ? 'mine' : '')} key={i}>
            <b>{i + 1}</b>
            <b>{a.name}</b>
            <span>{autos[a.id].name}</span>
            <b>{a.finish ? format(a.finish) : 'На трассе'}</b>
          </div>
        ))}
        <h4>
          Лучший круг {format(g.best)} • {g.score} очков
        </h4>
        <div className="choices">
          <button onClick={exit}>В гараж</button>
          <button className="on" onClick={start}>
            Ещё заезд
          </button>
        </div>
      </section>
    </div>
  )
}
export function HUD(props) {
  const { game: g, refresh, action, start, exit } = props
  if (!g.ready)
    return (
      <div className="loader">
        <div className="eyebrow">
          <em />
          Горный фестиваль
        </div>
        <h2>Кольцо Фудзи</h2>
        <span>Подготовка трассы</span>
        <div className="loadbar" />
      </div>
    )
  if (g.phase === 'photo') return <Photo {...props} resume={() => action('KeyP')} />
  if (g.phase === 'finish') return <Results {...props} />
  if (g.phase === 'pause')
    return (
      <Modal title="Пауза" close={() => action('Escape')}>
        <SettingsPanel {...props} />
        <button className="primary" onClick={() => action('Escape')}>
          Продолжить
        </button>
        <div className="choices resume">
          <button onClick={start}>Заново</button>
          <button onClick={exit}>В гараж</button>
        </div>
      </Modal>
    )
  return (
    <main className="hud">
      <div className="raceTop">
        <div>
          <small>Позиция</small>
          <strong>
            {g.rank}
            <i>/6</i>
          </strong>
        </div>
        <div>
          <small>Круг</small>
          <strong>
            {g.lap}
            <i>/3</i>
          </strong>
        </div>
        <article>
          <span>
            Время <b>{format(g.time - g.lapStart)}</b>
          </span>
          <span>
            Лучший <b>{format(g.best)}</b>
          </span>
        </article>
      </div>
      <div className="raceTools">
        {[
          [CloudSun, 'KeyT', weather[g.weather] + ' (T)'],
          [Video, 'KeyC', 'Камера (C)'],
          [Camera, 'KeyP', 'Фоторежим (P)'],
          [Pause, 'Escape', 'Пауза (Esc)'],
        ].map(([Icon, k, v]) => (
          <Button key={k} title={v} onClick={() => action(k)}>
            <Icon />
          </Button>
        ))}
      </div>
      {(g.phase === 'count' || g.time < 0.9) && (
        <div className="count" key={Math.ceil(g.count)}>
          {g.phase === 'count' ? Math.min(3, Math.ceil(g.count)) : 'СТАРТ'}
        </div>
      )}
      {g.notice && (
        <div className="chain">
          {g.chain > 0 && (
            <strong>
              {g.chain} × {g.mult.toFixed(1)}
            </strong>
          )}
          <span>{g.notice}</span>
        </div>
      )}
      {g.p.v > 77.78 && <div className="streaks" />}
      <MiniMap g={g} />
      <Speed g={g} />
      <div className="hints">
        <kbd>WASD</kbd> Руль и газ <kbd>Shift</kbd> Нитро <kbd>Пробел</kbd> Ручник <kbd>R</kbd> Возврат
      </div>
      <div className="touch">
        {[
          [ArrowLeft, 'KeyA'],
          [ArrowRight, 'KeyD'],
          [Disc, 'Space'],
          [Zap, 'ShiftLeft'],
          [ArrowDown, 'KeyS'],
          [ArrowUp, 'KeyW'],
        ].map(([Icon, k]) => (
          <button
            key={k}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              g.keys[k] = true
            }}
            onLostPointerCapture={() => (g.keys[k] = false)}
          >
            <Icon />
          </button>
        ))}
      </div>
    </main>
  )
}
