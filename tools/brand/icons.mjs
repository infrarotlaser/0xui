// Renders the 0xUI icon files in public/img from the mark in src/components/ui/zeroxLogo.ts.
// Run: npm run icons
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const source = readFileSync(join(root, 'src/components/ui/zeroxLogo.ts'), 'utf8')
const constant = (name) => {
    const m =
        source.match(new RegExp(`${name}\\s*=\\s*'([^']+)'`)) ?? source.match(new RegExp(`${name}\\s*=\\s*([\\d.]+)`))
    if (!m) throw new Error(`${name} not found in zeroxLogo.ts`)
    return m[1]
}
const ZERO = constant('LOGO_ZERO_PATH')
const STROKE = constant('LOGO_ZERO_STROKE')
const X = constant('LOGO_X_PATH')

const INK = '#ededef'
const BLUE = '#3b82f6'
const GROUND = '#111113'

/** The mark in a 48 grid, placed at `scale` of a `size` square with an optional ground. */
function svg({ size, scale = 1, ground = null, radius = 0, ink = INK, x = BLUE, strokeBoost = 0 }) {
    const inner = 48 * scale
    const offset = (48 - inner) / 2
    const bg = ground ? `<rect width="48" height="48" rx="${radius}" fill="${ground}"/>` : ''
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${bg}` +
        `<g transform="translate(${offset} ${offset}) scale(${scale})">` +
        `<path d="${ZERO}" fill="none" stroke="${ink}" stroke-width="${+STROKE + strokeBoost}" stroke-linecap="round"/>` +
        `<path d="${X}" fill="${x}"/></g></svg>`
    )
}

function png(file, options) {
    const data = new Resvg(svg(options), { fitTo: { mode: 'width', value: options.size } }).render().asPng()
    writeFileSync(join(root, 'public/img/icons', file), data)
    console.log('wrote', file)
}

// Tab icons: a dark tile so the light 0 reads on light and dark tab bars; strokes thicker when tiny
png('favicon-16x16.png', { size: 16, scale: 0.86, ground: GROUND, radius: 10, strokeBoost: 1.2 })
png('favicon-32x32.png', { size: 32, scale: 0.84, ground: GROUND, radius: 10, strokeBoost: 0.6 })
// Home screen and tiles: square ground (the OS rounds it), mark in the middle
png('apple-touch-icon-180x180.png', { size: 180, scale: 0.68, ground: GROUND })
png('mstile-150x150.png', { size: 150, scale: 0.68, ground: GROUND })
png('icon-192.png', { size: 192, scale: 0.72, ground: GROUND, radius: 10 })
png('icon-512.png', { size: 512, scale: 0.72, ground: GROUND, radius: 10 })
// Maskable: full bleed, mark inside the 80 % safe circle
png('icon-192-maskable.png', { size: 192, scale: 0.56, ground: GROUND })
png('icon-512-maskable.png', { size: 512, scale: 0.56, ground: GROUND })

// Safari pinned tab: one color, Safari tints it
writeFileSync(join(root, 'public/img/icons/safari-pinned-tab.svg'), svg({ size: 48, ink: '#000', x: '#000' }) + '\n')
// The plain mark (About tooltip, docs)
writeFileSync(join(root, 'public/img/logo.svg'), svg({ size: 48 }) + '\n')
console.log('wrote safari-pinned-tab.svg, logo.svg')
