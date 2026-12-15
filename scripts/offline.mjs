import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const html = readFileSync('dist/index.html', 'utf8')
function data(file) {
  const type = file.endsWith('.woff2')
    ? 'font/woff2'
    : file.endsWith('.woff')
      ? 'font/woff'
      : file.endsWith('.webp')
        ? 'image/webp'
        : file.endsWith('.glb')
          ? 'model/gltf-binary'
          : 'image/svg+xml'
  return 'data:' + type + ';base64,' + readFileSync('dist/' + file).toString('base64')
}
const js = readFileSync('dist/' + html.match(/src="\/(assets\/.*?\.js)"/)[1], 'utf8')
const css = readFileSync('dist/' + html.match(/href="\/(assets\/.*?\.css)"/)[1], 'utf8')
let out = html
  .replace(/<script type="module".*?<\/script>/, '')
  .replace(
    /<link rel="stylesheet".*?>/,
    () => '<style>' + css.replace(/url\(\/?([^)]+)\)/g, (_, s) => 'url(' + data(s) + ')') + '</style>',
  )
  .replace(
    '</body>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>',
  )
for (const file of ['fuji.webp', 'sakura.webp', 'mark.svg'])
  out = out.replaceAll('/' + file, () => data(file))
const textures = Object.fromEntries(
  readdirSync('dist/pbr')
    .filter((name) => name.endsWith('.webp'))
    .map((name) => ['pbr/' + name, data('pbr/' + name)]),
)
out = out.replace(
  '</head>',
  '<script>globalThis.__fujiPbr=' + JSON.stringify(textures) + '</script></head>',
)
const cars = Object.fromEntries(
  readdirSync('dist/cars')
    .filter((name) => name.endsWith('.glb'))
    .sort()
    .map((name) => ['cars/' + name, data('cars/' + name)]),
)
out = out.replace(
  '</head>',
  '<script>globalThis.__fujiCars=' + JSON.stringify(cars) + '</script></head>',
)
writeFileSync('Fuji-Rush.html', out)
