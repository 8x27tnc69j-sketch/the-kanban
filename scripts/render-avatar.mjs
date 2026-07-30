import { Resvg } from '@resvg/resvg-js'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'brand')
mkdirSync(outDir, { recursive: true })

const boar = (stroke) => `
  <g transform="translate(50 50) scale(0.82) translate(-50 -44.5)"
     fill="none" stroke="${stroke}" stroke-width="5.5"
     stroke-linecap="round" stroke-linejoin="round">
    <path d="M30 26 L22 12"/>
    <path d="M70 26 L78 12"/>
    <path d="M28 32 C20 42 20 58 30 68 C36 73 43 78 50 78 C57 78 64 73 70 68 C80 58 80 42 72 32"/>
    <ellipse cx="50" cy="60" rx="13" ry="10"/>
    <circle cx="44" cy="60" r="2.6" fill="${stroke}" stroke="none"/>
    <circle cx="56" cy="60" r="2.6" fill="${stroke}" stroke="none"/>
    <circle cx="37" cy="45" r="2.8" fill="${stroke}" stroke="none"/>
    <circle cx="63" cy="45" r="2.8" fill="${stroke}" stroke="none"/>
    <path d="M42 70 C30 72 22 62 25 48"/>
    <path d="M58 70 C70 72 78 62 75 48"/>
  </g>`

const svg = (stroke) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">
     <rect width="100" height="100" fill="#ffffff"/>
     ${boar(stroke)}
   </svg>`

const render = (stroke, name) => {
  const png = new Resvg(svg(stroke), { background: '#ffffff' }).render().asPng()
  const path = join(outDir, name)
  writeFileSync(path, png)
  console.log('written', path)
}

render('#1F1B17', 'boar-avatar.png') // графит на белом
render('#3A6FF7', 'boar-avatar-blue.png') // фирменно-синий на белом
