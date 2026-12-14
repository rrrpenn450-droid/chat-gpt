export const seasons = [
  { title: 'Золотой час', wet: 0, fog: 0, night: 0, snow: 0 },
  { title: 'Ночной ливень', wet: 1, fog: 0.12, night: 1, snow: 0 },
  { title: 'Утренний туман', wet: 0.17, fog: 1, night: 0, snow: 0 },
  { title: 'Весенняя гроза', wet: 0.93, fog: 0.34, night: 0.36, snow: 0 },
  { title: 'Снегопад', wet: 0.84, fog: 0.57, night: 0.08, snow: 1 },
]
export const weatherNames = seasons.map((x) => x.title)
