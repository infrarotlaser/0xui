// Checks that every locale has all of 0xUI's own strings (the Ss.* keys of en.json) with the same
// placeholders and the same number of plural forms. Run: npm run i18n:check
// Mainsail's own keys are translated by the Mainsail community and are not checked here.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'locales')
const flatten = (o, prefix = '') =>
    Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)]]
    )
const placeholders = (s) =>
    [...s.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',')
const plurals = (s) => s.split(' | ').length

const en = new Map(flatten(JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8')).Ss ?? {}))
let problems = 0
for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'en.json')
    .sort()) {
    const ss = JSON.parse(readFileSync(join(dir, file), 'utf8')).Ss ?? {}
    const theirs = new Map(flatten(ss))
    const issues = []
    for (const [key, text] of en) {
        const t = theirs.get(key)
        if (t === undefined) issues.push(`missing ${key}`)
        else {
            if (placeholders(t) !== placeholders(text)) issues.push(`placeholders differ in ${key}`)
            if (plurals(t) !== plurals(text)) issues.push(`plural forms differ in ${key}`)
        }
    }
    for (const key of theirs.keys()) if (!en.has(key)) issues.push(`unknown ${key}`)
    problems += issues.length
    console.log(`${file.padEnd(11)} ${issues.length ? `${issues.length} problem(s)` : 'ok'}`)
    for (const issue of issues.slice(0, 10)) console.log(`    ${issue}`)
    if (issues.length > 10) console.log(`    … and ${issues.length - 10} more`)
}
console.log(`${en.size} strings, ${problems ? `${problems} problem(s)` : 'all locales complete'}`)
process.exit(problems ? 1 : 0)
