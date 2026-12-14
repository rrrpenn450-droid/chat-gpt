export const seasons = [
  { title: 'Золотой час', wet: 0, fog: 0, night: 0, snow: 0 },
  { title: 'Ночной ливень', wet: 1, fog: 0.12, night: 1, snow: 0 },
  { title: 'Утренний туман', wet: 0.17, fog: 1, night: 0, snow: 0 },
  { title: 'Весенняя гроза', wet: 0.93, fog: 0.34, night: 0.36, snow: 0 },
  { title: 'Снегопад', wet: 0.84, fog: 0.57, night: 0.08, snow: 1 },
]
export const weatherNames = seasons.map((x) => x.title)

// Wet snow leaves puddles too, but it does not bead up like liquid rain.
export function rainAmount(wetness, snow) {
  const smooth = (from, to, value) => {
    const fraction = Math.min(1, Math.max(0, (value - from) / (to - from)))
    return fraction * fraction * (3 - 2 * fraction)
  }
  return smooth(0.46, 0.94, wetness) * (1 - smooth(0.12, 0.62, snow))
}
