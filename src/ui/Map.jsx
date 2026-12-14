import React from 'react'
import { brakingHint } from '../sim/vehicle'
import { position, sample, length, bridge, tunnel, wrap } from '../world/track'
const line = Array.from({ length: 601 }, (_, i) => position((i * length) / 600))
const path = line.map((p) => [-p.x, -p.z].join(',')).join(' ')
const region = (a, b) =>
  line
    .slice(a, b)
    .map((p) => [-p.x, -p.z].join(','))
    .join(' ')
const stints = [region(224, 282), region(399, 456)]
const degrees = 180 / Math.PI
export function MiniMap({ g, action }) {
  const player = g.p,
    full = g.wideMap,
    h = sample(player.s),
    pos = position(player.s, player.x)
  const heading = Math.atan2(-h.f.x, h.f.z) * degrees + player.yaw * degrees
  const viewAngle = heading + (player.v < -0.2 ? 180 : 0)
  const zoom = full ? 0.18 : 0.86 - Math.min(0.29, Math.abs(player.v) * 0.004)
  const transform = full
    ? 'translate(109 100) scale(.18) translate(-333 205)'
    : `translate(110 128) rotate(${-viewAngle}) scale(${zoom}) translate(${pos.x} ${pos.z})`
  const hint = brakingHint(g)
  const s = wrap(player.s)
  const zone = s > 2330 && s < 2593
  let label = zone
    ? 'Фонарная улица'
    : tunnel(s)
      ? 'Тоннель'
      : bridge(s)
        ? 'Алый мост'
        : s < 240 || s > 2800
          ? 'Фестиваль'
          : s < 1100
            ? 'Роща сакуры'
            : s < 1970
              ? 'Серпантин'
              : 'Озёрный спуск'
  return (
    <button className="navigator" title="Карта (M)" onClick={() => action('KeyM')}>
      <svg viewBox="0 0 220 202">
        <defs>
          <clipPath id="disk">
            <circle cx="110" cy="101" r="95" />
          </clipPath>
          <pattern width="44" height="44" patternUnits="userSpaceOnUse" id="grid">
            <path d="M44 0H0V44" fill="none" stroke="#fff2" />
          </pattern>
        </defs>
        <circle cx="110" cy="101" r="95" fill="#080f21a8" stroke="#ffffff70" strokeWidth="1.25" />
        <g clipPath="url(#disk)">
          <rect width="220" height="202" fill="url(#grid)" />
          <g transform={transform}>
            {g.topography && (
              <image
                href={g.topography}
                opacity=".82"
                x="-236"
                y="-827"
                width="1176"
                height="1230"
                preserveAspectRatio="none"
              />
            )}
            <polyline
              points={region(466, 519)}
              stroke="#f08c62"
              opacity=".8"
              fill="none"
              strokeWidth={full ? 47 : 23}
            />
            <polyline points={path} fill="#829fbf24" stroke="#06101d" strokeWidth={full ? 43 : 23} />
            <polyline points={path} fill="none" stroke="#ffffffba" strokeWidth={full ? 26 : 14} />
            {stints.map((points, i) => (
              <polyline
                key={i}
                points={points}
                fill="none"
                stroke={i ? '#56dffe' : '#bc9fff'}
                strokeWidth={full ? 26 : 14}
                strokeDasharray={i ? 'none' : '10 5'}
              />
            ))}
            <polyline
              points={Array.from({ length: 32 }, (_, i) => {
                const v = position(player.s + i * (player.v < 0 ? -5 : 5))
                return [-v.x, -v.z].join(',')
              }).join(' ')}
              fill="none"
              stroke="#ff3951"
              strokeWidth={full ? 24 : 6}
            />
            <path d="M-17 0H17" stroke="white" strokeWidth="5" />
            <g transform={`scale(${1 / zoom}) rotate(${full ? 0 : viewAngle})`}>
              <path d="M0 0V-16H13L9 -11L13 -6H0" stroke="white" fill="#ff2045" strokeWidth="1.5" />
            </g>
            {g.cars
              .slice()
              .reverse()
              .map((a, i) => {
                const p = position(a.s, a.x)
                return (
                  <g key={i} transform={`translate(${-p.x} ${-p.z}) scale(${1 / zoom})`}>
                    {a === player ? (
                      <path
                        transform={`rotate(${heading})`}
                        fill="#ff2045"
                        stroke="white"
                        strokeWidth="2"
                        d="M0 -12L9 10L0 6L-9 10Z"
                      />
                    ) : (
                      <circle
                        r="4"
                        fill={['#f4f3fc', '#cc36ff', '#5afdc6', '#ffb518', '#21b4fe'][i]}
                        stroke={a.finish ? '#778098' : '#fff'}
                        strokeWidth="2"
                      />
                    )}
                  </g>
                )
              })}
          </g>
        </g>
        <g transform={`translate(110 101) rotate(${full ? 0 : -viewAngle})`}>
          <path d="M-5 -90L0 -100L5 -90Z" fill="#ff2948" />
          <text fill="white" textAnchor="middle" y="-77" fontSize="12" fontWeight="bold">
            N
          </text>
        </g>
        <circle
          cx="110"
          cy="101"
          r="95"
          pathLength="100"
          stroke="#fd3454"
          strokeDasharray={(player.s < 0 ? 0 : (100 * s) / length) + ' 100'}
          strokeWidth="2.8"
          transform="rotate(-90 110 101)"
          fill="none"
        />
      </svg>
      <span className={hint ? 'caution' : ''}>
        {hint ? (
          <>
            {hint.direction > 0 ? '↱' : '↰'} {hint.kph} км/ч ·{' '}
            {g.cornerAssist && !g.boost ? 'Поворот' : 'Тормози'}
          </>
        ) : (
          label
        )}
      </span>
    </button>
  )
}
