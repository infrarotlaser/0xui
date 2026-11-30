/**
 * Builds the checkable "show part" items of a panel menu: each toggles a
 * boolean gui setting (default true) and keeps the menu open.
 */
import type { Store } from 'vuex'
import type { SsMenuItem } from '@/components/ss/SsMenu.vue'

export interface ShowPart {
    /** Setting key below `settingRoot`, e.g. "showZOffset". */
    key: string
    /** Locale key of the label. */
    label: string
    /** Leave the item out when false. */
    show?: boolean
}

export function showPartItems(
    store: Store<any>, // eslint-disable-line @typescript-eslint/no-explicit-any
    t: (key: string) => string,
    settingRoot: string,
    values: Record<string, boolean | undefined>,
    parts: ShowPart[]
): SsMenuItem[] {
    return parts
        .filter((part) => part.show !== false)
        .map((part) => {
            const value = values[part.key] ?? true
            return {
                label: t(part.label),
                selected: value,
                keepOpen: true,
                action: () => store.dispatch('gui/saveSetting', { name: `${settingRoot}.${part.key}`, value: !value }),
            }
        })
}
