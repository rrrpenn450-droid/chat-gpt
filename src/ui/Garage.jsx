import React from 'react'
import {
  ChevronRight,
  Check,
  SlidersHorizontal,
  PaintBucket,
  Rotate3d,
  Volume2,
  VolumeX,
  Settings,
  Sun,
  CloudLightning,
  Snowflake,
  CloudRain,
  CloudFog,
  X,
  RotateCcw,
} from 'lucide-react'
import { autos, colors, paints, knobs } from '../cars/specs'
import { weatherNames as weather } from '../world/seasons'
export { weather }
export function Logo() {
  return (
    <div className="logo">
      <img src="/mark.svg" />
      FUJI<i>RUSH</i>
    </div>
  )
}
export function Button({ title, onClick, children }) {
  return (
    <button className="icon" aria-label={title} title={title} onClick={onClick}>
      {children}
    </button>
  )
}
export function Modal({ title, close, children, side = false }) {
  return (
    <div
      className={'shade ' + (side ? 'side' : '')}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <Button title="Закрыть" onClick={close}>
            <X />
          </Button>
        </header>
        {children}
      </section>
    </div>
  )
}
export function SettingsPanel({
  preferences,
  adjust,
  quality,
  setQuality,
  sound,
  toggle,
  assist,
  setAssist,
  level,
  setLevel,
}) {
  return (
    <>
      <h4>Качество графики</h4>
      <div className="choices">
        {['Экономное', 'Баланс', 'Высокое'].map((v, i) => (
          <button key={i} className={quality === i ? 'on' : ''} onClick={() => setQuality(i)}>
            {v}
          </button>
        ))}
      </div>
      <button className="sub" onClick={toggle}>
        {sound ? <Volume2 /> : <VolumeX />} Звук {sound ? 'включён' : 'выключен'}
      </button>
      <h4>Соперники</h4>
      <div className="choices">
        {['Новички', 'Спорт', 'Профи'].map((v, i) => (
          <button key={i} className={level === i ? 'on' : ''} onClick={() => setLevel(i)}>
            {v}
          </button>
        ))}
      </div>
      <h4>Рулевое управление</h4>
      <div className="choices">
        {['С помощью', 'Без помощи'].map((v, i) => (
          <button key={i} className={assist === !i ? 'on' : ''} onClick={() => setAssist(!i)}>
            {v}
          </button>
        ))}
      </div>
      {assist && (
        <label className="controlSetting">
          <input
            type="checkbox"
            checked={preferences.cornerAssist}
            onChange={(e) => adjust('cornerAssist', e.target.checked)}
          />
          Замедляться перед поворотами
        </label>
      )}
      <label className="controlSetting">
        <input
          type="checkbox"
          checked={preferences.showLine}
          onChange={(e) => adjust('showLine', e.target.checked)}
        />
        Траектория на трассе (L)
      </label>
      <label className="slider">
        Чувствительность руля<strong>{Math.round(preferences.sensitivity * 100)}%</strong>
        <input
          type="range"
          min="60"
          max="140"
          step="5"
          value={Math.round(preferences.sensitivity * 100)}
          onChange={(e) => adjust('sensitivity', +e.target.value / 100)}
        />
      </label>
      <h4>Вид из салона</h4>
      <div className="choices">
        {['Без перчаток', 'Гоночные перчатки'].map((v, i) => (
          <button
            key={i}
            className={preferences.gloves === !!i ? 'on' : ''}
            onClick={() => adjust('gloves', !!i)}
          >
            {v}
          </button>
        ))}
      </div>
      <h4>Управление</h4>
      <div className="keys">
        {[
          ['WASD / ↑↓←→', 'Управление'],
          ['Пробел', 'Ручник'],
          ['Shift', 'Нитро'],
          ['S / ↓', 'Тормоз и задний ход'],
          ['M', 'Карта'],
          ['R', 'На трассу'],
          ['C', 'Камера'],
          ['T', 'Погода'],
          ['P', 'Фоторежим'],
          ['Esc', 'Пауза'],
        ].map(([k, v]) => (
          <span key={k}>
            <kbd>{k}</kbd>
            {v}
          </span>
        ))}
      </div>
    </>
  )
}
export function Garage(props) {
  const {
    id,
    select,
    config,
    update,
    start,
    rotation,
    weatherId,
    cycle,
    sound,
    toggle,
    panel,
    setPanel,
  } = props
  const a = autos[id],
    opt = config[id],
    Icon = [Sun, CloudRain, CloudFog, CloudLightning, Snowflake][weatherId]
  const close = () => setPanel('')
  return (
    <main className="garage">
      <div
        className="rotate"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          rotation.current.drag = true
          rotation.current.last = e.clientX
        }}
        onPointerMove={(e) => {
          let r = rotation.current
          if (r.drag) {
            r.angle += (e.clientX - r.last) * 0.009
            r.last = e.clientX
          }
        }}
        onLostPointerCapture={() => (rotation.current.drag = false)}
      />
      <div className="top">
        <Logo />
        <div className="tools">
          <button onClick={cycle} className="weather" title="Сменить погоду (T)">
            <Icon />
            {weather[weatherId]}
          </button>
          <b />
          <Button title="Звук" onClick={toggle}>
            {sound ? <Volume2 /> : <VolumeX />}
          </Button>
          <Button title="Настройки и управление" onClick={() => setPanel('settings')}>
            <Settings />
          </Button>
        </div>
      </div>
      <div className="info" key={id}>
        <div className="eyebrow">
          <em />
          Гараж фестиваля
        </div>
        <h1>
          {a.lines[0]}
          <br />
          {a.lines[1]}
        </h1>
        <div className="spec">
          <strong>
            {a.type} <span>{a.rating}</span>
          </strong>
          {a.drive}
          <b />
          {a.power} Л.С.
          <b />
          {a.weight} КГ
        </div>
        <div className="stats">
          {['Скорость', 'Разгон', 'Управляемость', 'Торможение'].map((v, i) => (
            <div key={i}>
              <label>{v}</label>
              <div>
                <span style={{ width: a.stats[i] + '%' }} />
              </div>
              <strong>{(a.stats[i] / 10).toFixed(1)}</strong>
            </div>
          ))}
        </div>
        <div className="buttons">
          <button className="sub" onClick={() => setPanel('paint')}>
            <PaintBucket />
            Покраска
          </button>
          <button className="sub" onClick={() => setPanel('tune')}>
            <SlidersHorizontal />
            Тюнинг
          </button>
        </div>
      </div>
      <button className="spin" onClick={() => (rotation.current.angle += Math.PI / 3)}>
        <Rotate3d /> Вращать авто
      </button>
      <div className="bottom">
        <div className="rowtitle">
          <span>Выбор автомобиля</span>
          <div />
          <small>
            0{id + 1} <i>/ 04</i>
          </small>
        </div>
        <div className="chooser">
          {autos.map((v, i) => (
            <button
              key={i}
              onClick={() => select(i)}
              className={'tile ' + (id === i ? 'selected' : '')}
            >
              <small>0{i + 1}</small>
              {i === id && <Check />}
              <canvas id={'car' + i} width="440" height="175" />
              <span>{v.name}</span>
            </button>
          ))}
          <div className="launch">
            <div>
              <span className="flag" />
              <span>
                Кольцо Фудзи<small>Япония • 3 круга</small>
              </span>
            </div>
            <button className="primary" onClick={start}>
              На старт{' '}
              <span>
                <ChevronRight />
                <ChevronRight />
              </span>
            </button>
          </div>
        </div>
      </div>
      {panel && (
        <Modal
          title={{ settings: 'Настройки', paint: 'Покраска', tune: 'Тюнинг' }[panel]}
          close={close}
          side={panel !== 'settings'}
        >
          {panel === 'settings' ? (
            <SettingsPanel {...props} />
          ) : panel === 'paint' ? (
            <>
              <h4>Цвет кузова</h4>
              <div className="palette">
                {colors.map((color) => (
                  <button
                    aria-label={color}
                    key={color}
                    style={{ background: color }}
                    onClick={() => update({ color })}
                  >
                    {opt.color === color && <Check />}
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="Свой цвет"
                  value={opt.color}
                  onChange={(e) => update({ color: e.target.value })}
                />
              </div>
              <h4>Ливрея</h4>
              <div className="choices">
                {['Без полос', 'Клуб', 'Кольцо'].map((v, i) => (
                  <button
                    key={i}
                    className={(opt.livery ?? 1) === i ? 'on' : ''}
                    onClick={() => update({ livery: i })}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <h4>Покрытие</h4>
              <div className="choices">
                {paints.map((v, i) => (
                  <button
                    key={i}
                    onClick={() => update({ paint: i })}
                    className={opt.paint === i ? 'on' : ''}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {knobs.map((v, i) => (
                <label className="slider" key={i}>
                  {v}
                  <strong>{opt.tune[i]}%</strong>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={opt.tune[i]}
                    onChange={(e) =>
                      update({ tune: opt.tune.map((n, j) => (i === j ? Number(e.target.value) : n)) })
                    }
                  />
                </label>
              ))}
              <button className="sub" onClick={() => update({ tune: [50, 50, 50, 50] })}>
                <RotateCcw />
                По умолчанию
              </button>
            </>
          )}
          <button className="primary" onClick={close}>
            Готово <Check />
          </button>
        </Modal>
      )}
    </main>
  )
}
