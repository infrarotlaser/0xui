import { describe, expect, it } from 'vitest'
import {
    activeWeightText,
    lastUsed,
    paddedId,
    sortSpools,
    spoolMatches,
    totalWeightText,
    valueAtPath,
} from '@/components/panels/Spoolman/spoolmanHelpers'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'

type SpoolFields = Omit<Partial<ServerSpoolmanStateSpool>, 'last_used'> & { last_used?: string | null }

const spool = (id: number, name: string, material: string, extra: SpoolFields = {}) =>
    ({
        id,
        filament: { name, material, vendor: { id: 1, name: 'Polymaker', registered: '' } },
        remaining_weight: 500,
        last_used: null,
        ...extra,
    }) as unknown as ServerSpoolmanStateSpool

describe('spoolMatches', () => {
    const red = spool(12, 'PolyLite ASA Red', 'ASA', { location: 'Dry box', comment: 'test prints' })

    it('needs every word somewhere in id, comment, name, vendor, material or location', () => {
        expect(spoolMatches('asa red', red)).toBe(true)
        expect(spoolMatches('polymaker dry', red)).toBe(true)
        expect(spoolMatches('12', red)).toBe(true)
        expect(spoolMatches('test', red)).toBe(true)
        expect(spoolMatches('asa blue', red)).toBe(false)
    })

    it('matches a scanned Spoolman QR code by id only', () => {
        expect(spoolMatches('web+spoolman:s-12', red)).toBe(true)
        expect(spoolMatches('web+spoolman:s-1', red)).toBe(false)
    })
})

describe('sortSpools', () => {
    const items = [
        spool(1, 'A', 'PLA', { last_used: '2026-12-01T10:00:00Z', remaining_weight: 900 }),
        spool(2, 'B', 'ASA', { last_used: null, remaining_weight: 85 }),
        spool(3, 'C', 'petg', { last_used: '2026-12-03T10:00:00Z', remaining_weight: 120 }),
    ]

    it('reads nested keys', () => {
        expect(valueAtPath(items[0], 'filament.material')).toBe('PLA')
        expect(valueAtPath(items[0], 'filament.vendor.name')).toBe('Polymaker')
        expect(valueAtPath(items[0], 'nope.deeper')).toBeUndefined()
    })

    it('sorts last use descending with never-used spools last, like the Vuetify table', () => {
        expect(sortSpools([...items], ['last_used'], [true]).map((s) => s.id)).toEqual([3, 1, 2])
        expect(sortSpools([...items], ['last_used'], [false]).map((s) => s.id)).toEqual([2, 1, 3])
    })

    it('sorts numbers numerically and text without case', () => {
        expect(sortSpools([...items], ['remaining_weight'], [false]).map((s) => s.id)).toEqual([2, 3, 1])
        expect(sortSpools([...items], ['filament.material'], [false]).map((s) => s.id)).toEqual([2, 3, 1])
        expect(sortSpools([...items], [], []).map((s) => s.id)).toEqual([1, 2, 3])
    })
})

describe('formatting', () => {
    it('pads ids to the longest one', () => {
        expect(paddedId(7, 3)).toBe('007')
        expect(paddedId(123, 2)).toBe('123')
    })

    it('writes the net weight in the list', () => {
        expect(totalWeightText(750)).toBe('750g')
        expect(totalWeightText(1000)).toBe('1kg')
        expect(totalWeightText(2300)).toBe('2.3kg')
        expect(totalWeightText(1250)).toBe('1.3kg')
    })

    it('writes the active spool weight', () => {
        expect(activeWeightText(812.4, 1000)).toBe('812g / 1kg')
        expect(activeWeightText(400, 2500)).toBe('400g / 2.5kg')
        expect(activeWeightText(120.6, 750)).toBe('121 / 750g')
        expect(activeWeightText(null, 1000)).toBeNull()
        expect(activeWeightText(10, null)).toBeNull()
    })

    it('says when a spool was last used', () => {
        const now = new Date('2026-12-03T12:00:00Z')
        expect(lastUsed(null, now)).toEqual({ key: 'Never' })
        expect(lastUsed('2026-12-03T08:00:00Z', now)).toEqual({ key: 'Today' })
        expect(lastUsed('2026-12-02T08:00:00Z', now)).toEqual({ key: 'Yesterday' })
        expect(lastUsed('2026-11-28T12:00:00Z', now)).toEqual({ key: 'DaysAgo', days: 5 })
        expect(lastUsed('2026-10-01T12:00:00Z', now)).toEqual({ date: new Date('2026-10-01T12:00:00Z') })
    })
})
