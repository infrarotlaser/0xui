<template>
    <div class="ss-dt">
        <div class="ss-dt__scroll">
            <table class="ss-dt__table">
                <thead v-if="!hideDefaultHeader">
                    <tr>
                        <th v-if="showSelect" class="ss-dt__sel">
                            <ss-checkbox
                                :value="allSelected"
                                :indeterminate="someSelected"
                                :label="$t('Ss.Table.SelectAll')"
                                @input="toggleAll" />
                        </th>
                        <th
                            v-for="h in headers"
                            :key="h.value"
                            :class="[h.class, `ss-dt__th--${h.align || 'start'}`]"
                            :style="h.width ? { width: typeof h.width === 'number' ? `${h.width}px` : h.width } : null"
                            :aria-sort="ariaSort(h)">
                            <button
                                v-if="h.sortable !== false"
                                type="button"
                                class="ss-dt__sort"
                                :data-active="sortKey === h.value ? '' : null"
                                @click="sortOn(h.value)">
                                <span>{{ h.text }}</span>
                                <ss-icon
                                    :icon="sortKey === h.value && sortIsDesc ? icons.ArrowDown : icons.ArrowUp"
                                    :size="12"
                                    class="ss-dt__arrow" />
                            </button>
                            <span v-else>{{ h.text }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <slot name="body.prepend" />
                    <template v-if="pageItems.length">
                        <template v-for="(item, index) in pageItems">
                            <slot
                                name="item"
                                :index="index"
                                :item="item"
                                :is-selected="isSelected(item)"
                                :select="(v = true) => select(item, v)">
                                <tr :key="keyOf(item, index)" class="ss-dt__row">
                                    <td v-if="showSelect" class="ss-dt__sel">
                                        <ss-checkbox :value="isSelected(item)" @input="select(item, $event)" />
                                    </td>
                                    <td v-for="h in headers" :key="h.value" :class="`ss-dt__td--${h.align || 'start'}`">
                                        <slot :name="`item.${h.value}`" :item="item">{{ item[h.value] }}</slot>
                                    </td>
                                </tr>
                            </slot>
                        </template>
                    </template>
                    <tr v-else class="ss-dt__empty">
                        <td :colspan="headers.length + (showSelect ? 1 : 0)">
                            <slot name="no-data">{{ noDataText || $t('Ss.Table.NoData') }}</slot>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <footer v-if="!hideDefaultFooter && filteredItems.length" class="ss-dt__foot">
            <span class="ss-dt__perlabel">{{ footerProps.itemsPerPageText || $t('Ss.Table.RowsPerPage') }}</span>
            <ss-menu
                :items="perPageItems"
                :label="footerProps.itemsPerPageText || $t('Ss.Table.RowsPerPage')"
                :width="140">
                <template #activator="{ on, attrs }">
                    <ss-button size="sm" variant="ghost" :icon-right="icons.ChevronDown" v-bind="attrs" v-on="on">
                        {{ perPageLabel(perPage) }}
                    </ss-button>
                </template>
            </ss-menu>
            <span class="ss-dt__range">{{ rangeText }}</span>
            <ss-button
                size="sm"
                variant="ghost"
                icon-only
                :icon="icons.ChevronLeft"
                :label="$t('Ss.Table.PreviousPage')"
                :disabled="page <= 1"
                @click="page--" />
            <ss-button
                size="sm"
                variant="ghost"
                icon-only
                :icon="icons.ChevronRight"
                :label="$t('Ss.Table.NextPage')"
                :disabled="page >= pageCount"
                @click="page++" />
        </footer>
    </div>
</template>

<script lang="ts">
/**
 * A data table with the subset of Vuetify's v-data-table API the pages use,
 * so they can switch with few changes: `headers`, `items`, `item-key`,
 * selection via v-model with `show-select`, `sort-by` / `sort-desc` (.sync,
 * string or one-element array), `custom-sort(items, sortBy[], sortDesc[])`,
 * `search` with `custom-filter(value, search, item)`, `items-per-page`
 * (.sync, -1 for all) and `footer-props`; `current-items` fires with the
 * page's rows. Slots: `item` (renders a whole <tr>, gets index, item,
 * isSelected, select), `item.<value>` (one cell), `no-data`, `body.prepend`.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

export interface SsDataTableHeader {
    text: string
    value: string
    sortable?: boolean
    align?: 'start' | 'center' | 'end'
    width?: number | string
    class?: string
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Item = Record<string, any>

@Component({ components: { SsButton, SsCheckbox, SsIcon, SsMenu } })
export default class SsDataTable extends Vue {
    @Prop({ type: Array, default: () => [] }) declare readonly items: Item[]
    @Prop({ type: Array, default: () => [] }) declare readonly headers: SsDataTableHeader[]
    @Prop({ type: String, default: 'id' }) declare readonly itemKey: string
    @Prop({ type: Array, default: () => [] }) declare readonly value: Item[]
    @Prop({ type: Boolean, default: false }) declare readonly showSelect: boolean
    @Prop({ type: [String, Array], default: null }) declare readonly sortBy: string | string[] | null
    @Prop({ type: [Boolean, Array], default: false }) declare readonly sortDesc: boolean | boolean[]
    @Prop({ type: Function, default: null }) declare readonly customSort:
        ((items: Item[], sortBy: string[], sortDesc: boolean[]) => Item[]) | null
    @Prop({ type: String, default: '' }) declare readonly search: string
    @Prop({ type: Function, default: null }) declare readonly customFilter:
        ((value: unknown, search: string, item: Item) => boolean) | null
    @Prop({ type: Number, default: 10 }) declare readonly itemsPerPage: number
    @Prop({ type: Object, default: () => ({}) }) declare readonly footerProps: {
        itemsPerPageText?: string
        itemsPerPageAllText?: string
        itemsPerPageOptions?: number[]
    }
    @Prop({ type: Boolean, default: false }) declare readonly hideDefaultFooter: boolean
    @Prop({ type: Boolean, default: false }) declare readonly hideDefaultHeader: boolean
    @Prop({ type: String, default: '' }) declare readonly noDataText: string

    icons = { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight }

    page = 1
    localSortBy: string | null = null
    localSortDesc = false
    localPerPage = 10

    get sortKey(): string | null {
        return this.localSortBy
    }

    get sortIsDesc(): boolean {
        return this.localSortDesc
    }

    get perPage(): number {
        return this.localPerPage
    }

    get filteredItems(): Item[] {
        const search = (this.search ?? '').trim()
        if (!search) return this.items
        return this.items.filter((item) => {
            if (this.customFilter) return this.customFilter(null, search, item)
            const s = search.toLowerCase()
            return Object.values(item).some((v) => typeof v === 'string' && v.toLowerCase().includes(s))
        })
    }

    get sortedItems(): Item[] {
        const by = this.sortKey ? [this.sortKey] : []
        const desc = this.sortKey ? [this.sortIsDesc] : []
        if (this.customSort) return this.customSort([...this.filteredItems], by, desc)
        if (!this.sortKey) return this.filteredItems
        const key = this.sortKey
        const dir = this.sortIsDesc ? -1 : 1
        return [...this.filteredItems].sort((a, b) => {
            const x = a[key]
            const y = b[key]
            if (x === y) return 0
            if (x === null || x === undefined) return 1
            if (y === null || y === undefined) return -1
            if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir
            return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir
        })
    }

    get pageCount(): number {
        if (this.perPage <= 0) return 1
        return Math.max(1, Math.ceil(this.sortedItems.length / this.perPage))
    }

    get pageItems(): Item[] {
        if (this.hideDefaultFooter || this.perPage <= 0) return this.sortedItems
        const start = (this.page - 1) * this.perPage
        return this.sortedItems.slice(start, start + this.perPage)
    }

    get rangeText(): string {
        const total = this.sortedItems.length
        if (this.perPage <= 0) return this.$t('Ss.Table.Range', { from: 1, to: total, total }).toString()
        const from = (this.page - 1) * this.perPage + 1
        const to = Math.min(total, this.page * this.perPage)
        return this.$t('Ss.Table.Range', { from, to, total }).toString()
    }

    get perPageItems(): SsMenuItem[] {
        const options = this.footerProps.itemsPerPageOptions ?? [10, 25, 50, 100, -1]
        return options.map((n) => ({
            label: this.perPageLabel(n),
            selected: n === this.perPage,
            action: () => this.setPerPage(n),
        }))
    }

    get allSelected(): boolean {
        return this.pageItems.length > 0 && this.pageItems.every((item) => this.isSelected(item))
    }

    get someSelected(): boolean {
        return !this.allSelected && this.pageItems.some((item) => this.isSelected(item))
    }

    @Watch('sortBy', { immediate: true })
    onSortBy(newVal: string | string[] | null): void {
        this.localSortBy = Array.isArray(newVal) ? (newVal[0] ?? null) : newVal
    }

    @Watch('sortDesc', { immediate: true })
    onSortDesc(newVal: boolean | boolean[]): void {
        this.localSortDesc = Array.isArray(newVal) ? (newVal[0] ?? false) : newVal
    }

    @Watch('itemsPerPage', { immediate: true })
    onItemsPerPage(newVal: number): void {
        this.localPerPage = newVal
    }

    @Watch('pageCount')
    onPageCount(newVal: number): void {
        if (this.page > newVal) this.page = newVal
    }

    @Watch('search')
    onSearch(): void {
        this.page = 1
    }

    @Watch('pageItems', { immediate: true })
    onPageItems(newVal: Item[]): void {
        this.$emit('current-items', newVal)
    }

    perPageLabel(n: number): string {
        return n === -1 ? (this.footerProps.itemsPerPageAllText ?? this.$t('Ss.Table.All').toString()) : String(n)
    }

    setPerPage(n: number): void {
        this.localPerPage = n
        this.page = 1
        this.$emit('update:items-per-page', n)
    }

    /** Ascending, then descending, then (like Vuetify without must-sort) unsorted. */
    sortOn(key: string): void {
        let by: string | null = key
        let desc = false
        if (this.localSortBy === key && !this.localSortDesc) desc = true
        else if (this.localSortBy === key && this.localSortDesc) by = null
        this.localSortBy = by
        this.localSortDesc = desc
        this.page = 1
        const arrayMode = Array.isArray(this.sortBy)
        this.$emit('update:sort-by', arrayMode ? (by ? [by] : []) : by)
        this.$emit('update:sort-desc', Array.isArray(this.sortDesc) ? (by ? [desc] : []) : desc)
    }

    ariaSort(h: SsDataTableHeader): string | null {
        if (h.sortable === false) return null
        if (this.sortKey !== h.value) return 'none'
        return this.sortIsDesc ? 'descending' : 'ascending'
    }

    keyOf(item: Item, index: number): string {
        return String(item[this.itemKey] ?? index)
    }

    isSelected(item: Item): boolean {
        const key = item[this.itemKey]
        return this.value.some((v) => v[this.itemKey] === key)
    }

    select(item: Item, value = true): void {
        const key = item[this.itemKey]
        const rest = this.value.filter((v) => v[this.itemKey] !== key)
        this.$emit('input', value ? [...rest, item] : rest)
    }

    toggleAll(value: boolean): void {
        const keys = new Set(this.pageItems.map((item) => item[this.itemKey]))
        const rest = this.value.filter((v) => !keys.has(v[this.itemKey]))
        this.$emit('input', value ? [...rest, ...this.pageItems] : rest)
    }
}
</script>

<style scoped>
.ss-dt {
    min-width: 0;
    font-family: var(--ss-font);
}
.ss-dt__scroll {
    overflow-x: auto;
}
.ss-dt__table {
    width: 100%;
    border-collapse: collapse;
    color: var(--ss-text-strong);
    font-size: 13px;
}
.ss-dt__table :deep(th) {
    height: 36px;
    padding: 0 10px;
    border-bottom: 1px solid var(--ss-line-faint);
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
}
.ss-dt__th--center,
.ss-dt__td--center {
    text-align: center !important;
}
.ss-dt__th--end,
.ss-dt__td--end {
    text-align: right !important;
}
.ss-dt__table :deep(td) {
    height: 48px;
    padding: 4px 10px;
    border-bottom: 1px solid var(--ss-line-faint);
    font-variant-numeric: tabular-nums;
}
.ss-dt__table :deep(tbody tr) {
    transition: background-color 0.12s ease;
}
@media (hover: hover) {
    .ss-dt__table :deep(tbody tr:hover) {
        background: var(--ss-ink-1);
    }
}
.ss-dt__sel {
    width: 40px;
    padding-right: 0 !important;
}
.ss-dt__sort {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
}
.ss-dt__sort:hover,
.ss-dt__sort[data-active] {
    color: var(--ss-text-strong);
}
.ss-dt__arrow {
    opacity: 0;
    transition:
        opacity 0.12s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-dt__sort:hover .ss-dt__arrow {
    opacity: 0.5;
}
.ss-dt__sort[data-active] .ss-dt__arrow {
    opacity: 1;
}
.ss-dt__sort:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
    border-radius: 3px;
}
.ss-dt__empty td {
    height: 72px;
    color: var(--ss-text-faint);
    text-align: center;
}
.ss-dt__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px 8px;
    padding: 8px 6px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.ss-dt__range {
    margin: 0 4px;
    font-variant-numeric: tabular-nums;
}
</style>
