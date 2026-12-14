import React, { Suspense, useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import * as T from 'three'
import { Canvas } from '@react-three/fiber'
import { GarageScene } from './ui/GarageScene'
import { Garage } from './ui/Garage'
import { defaults } from './cars/specs'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource-variable/montserrat'
import '@fontsource/oswald/700.css'
import './ui/style.css'
import './ui/hud.css'
import { RaceScene } from './world/RaceScene'
import { HUD } from './ui/HUD'
import { filters } from './ui/Photo'
import { engine } from './sim/audio'
import { createGame, recover } from './sim/physics'
function App() {
  const [id, setId] = useState(0),
    [config, set] = useState(
      () => JSON.parse(localStorage.getItem('fuji.spec') || 'null') || defaults(),
    ),
    [weatherId, weather] = useState(0),
    [quality, setQuality] = useState(1),
    [sound, audio] = useState(true),
    [panel, setPanel] = useState(''),
    [game, play] = useState(null)
  const rotation = useRef({ angle: 0 })
  const select = (i) => {
    setId((i + 4) % 4)
    rotation.current = { angle: 0 }
  }
  const update = (opt) => set((old) => old.map((v, i) => (i === id ? { ...v, ...opt } : v)))
  useEffect(() => localStorage.setItem('fuji.spec', JSON.stringify(config)), [config])
  const cycle = () => weather((i) => (i + 1) % 3),
    toggle = () => {
      if (!sound) engine.start()
      audio(!sound)
    }
  const [, refresh] = React.useReducer((v) => v + 1, 0)
  const start = () => {
    if (sound) engine.start()
    const g = createGame(id, config[id], weatherId)
    g.uid = performance.now()
    play(g)
  }
  const exit = () => {
    engine.mute()
    play(null)
    setPanel('')
  }
  function action(code) {
    const g = game
    if (!g || g.phase === 'finish') return
    if ((code === 'KeyP' && g.phase !== 'pause') || (code === 'Escape' && g.phase === 'photo')) {
      if (g.phase === 'photo') g.phase = g.previous
      else {
        g.previous = g.phase
        g.phase = 'photo'
      }
    } else if (code === 'Escape') {
      if (g.phase === 'pause') g.phase = g.previous
      else {
        g.previous = g.phase
        g.phase = 'pause'
      }
    } else if (g.phase === 'race' || g.phase === 'count') {
      if (code === 'KeyT') {
        g.weather = (g.weather + 1) % 3
        weather(g.weather)
      }
      if (code === 'KeyC') g.cam = (g.cam + 1) % 4
      if (code === 'KeyR') recover(g)
    }
    refresh()
  }
  useEffect(() => {
    if (!game) return
    const down = (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
        e.preventDefault()
      if (!e.repeat) {
        game.keys[e.code] = true
        action(e.code)
      }
    }
    const up = (e) => (game.keys[e.code] = false)
    const blur = () => {
      game.keys = {}
      if (['race', 'count'].includes(game.phase)) action('Escape')
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [game])
  useEffect(() => {
    if (game) return
    const on = (e) => {
      if (e.code === 'Escape') setPanel('')
      if (panel || e.repeat) return
      if (e.code === 'ArrowRight') select(id + 1)
      if (e.code === 'ArrowLeft') select(id - 1)
      if (e.code === 'KeyT') cycle()
      if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') start()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })
  const photo = game?.phase === 'photo'
  const props = {
    game,
    exit,
    refresh,
    action,
    id,
    config,
    rotation,
    weatherId,
    quality,
    setQuality,
    sound,
    toggle,
    cycle,
    start,
    select,
    update,
    panel,
    setPanel,
  }
  return (
    <>
      {!game && <div className={'back sky' + weatherId} />}
      <Canvas
        style={{
          filter: photo
            ? filters[game.photo.filter]
            : game
              ? 'none'
              : [
                  'none',
                  'brightness(.67) hue-rotate(-8deg) saturate(1.34)',
                  'saturate(.74) brightness(.98)',
                ][weatherId],
        }}
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          alpha: true,
          toneMapping: T.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        dpr={
          game ? [0.64, 1, Math.min(devicePixelRatio, 1.5)][quality] : Math.min(devicePixelRatio, 1.5)
        }
        camera={{ near: 0.04, far: 3000 }}
      >
        <Suspense fallback={null}>
          {game ? (
            <RaceScene {...props} key={game.uid} blur={photo ? game.photo.blur : 0} />
          ) : (
            <GarageScene {...props} />
          )}
        </Suspense>
      </Canvas>
      {game ? <HUD {...props} /> : <Garage {...props} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
