/** Pure helpers of the Spoolman panel and the spool dialog (kept out of the components so they can be tested). */
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'

/** The spool dialog's search: a `web+spoolman:s-<id>` QR code, or every word in id, comment, name, vendor, material or location. */
export function spoolMatches(search: string, item: ServerSpoolmanStateSpool): boolean {
    if (search.trim().startsWith('web+spoolman:s-')) {
        const spoolId = parseInt(search.split('-')[1] ?? -1)
        return item.id === spoolId
    }

    const querySplits = search.toLowerCase().split(' ')
    const searchArray = [
        item.id.toString(),
        item.comment,
        item.filament.name,
        item.filament.vendor?.name,
        item.filament.material,
        item.location,
    ]

    for (const query of querySplits) {
        const result = searchArray.some((q) => q?.toLowerCase().includes(query))

        if (!result) return false
    }

    return true
}

/** A value at a dotted path, e.g. "filament.material". */
export function valueAtPath(item: unknown, path: string): unknown {
    return path
        .split('.')
        .reduce<unknown>(
            (o, key) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[key] : undefined),
            item
        )
}

/**
 * Sorts like Vuetify's v-data-table did for the spool list: nested keys, missing values as empty
 * text, numbers numerically, text with a locale collator.
 */
export function sortSpools<T>(items: T[], sortBy: string[], sortDesc: boolean[]): T[] {
    if (!sortBy.length) return items
    const collator = new Intl.Collator(undefined, { sensitivity: 'accent', usage: 'sort' })

    return items.sort((a, b) => {
        for (let i = 0; i < sortBy.length; i++) {
            let sortA = valueAtPath(a, sortBy[i])
            let sortB = valueAtPath(b, sortBy[i])
            if (sortDesc[i]) [sortA, sortB] = [sortB, sortA]
            if (sortA === null && sortB === null) continue

            const [x, y] = [sortA, sortB].map((s) =>
                ((s as string | number | null | undefined) || '').toString().toLocaleLowerCase()
            )
            if (x !== y) {
                if (!isNaN(Number(x)) && !isNaN(Number(y))) return Number(x) - Number(y)
                return collator.compare(x, y)
            }
        }

        return 0
    })
}

/** The spool id with leading zeros up to `digits`. */
export function paddedId(id: number, digits: number): string {
    return id.toString().padStart(digits, '0')
}

/** A filament's net weight in the spool list: "750g", "1kg", "2.3kg". */
export function totalWeightText(total: number): string {
    if (total < 1000) return `${total.toFixed(0)}g`

    let totalRound = Math.round(total / 1000)
    if (totalRound !== total / 1000) totalRound = Math.round(total / 100) / 10

    return `${totalRound}kg`
}

/** The active spool's "remaining / total" weight: "812g / 1kg", "120 / 750g". */
export function activeWeightText(remaining: number | null, total: number | null): string | null {
    if (remaining === null || total === null) return null
    const rounded = Math.round(remaining)
    let totalRound = Math.floor(total / 1000)

    if (total >= 1000) {
        if (totalRound !== total / 1000) totalRound = Math.round(total / 100) / 10

        return `${rounded}g / ${totalRound}kg`
    }

    return `${rounded} / ${total}g`
}

export type LastUsed = { key: 'Never' | 'Today' | 'Yesterday' } | { key: 'DaysAgo'; days: number } | { date: Date }

/** When a spool was last used, in the steps the spool list shows. */
export function lastUsed(value: string | null | undefined, now: Date = new Date()): LastUsed {
    if (!value) return { key: 'Never' }

    const date = new Date(value)
    const diff = now.getTime() - date.getTime()
    const day = 1000 * 60 * 60 * 24

    if (diff <= day) return { key: 'Today' }
    if (diff <= day * 2) return { key: 'Yesterday' }
    if (diff <= day * 14) return { key: 'DaysAgo', days: Math.floor(diff / day) }

    return { date }
}
