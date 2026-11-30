<template>
    <div ref="bar" class="ss-tabs" role="tablist" :aria-label="label">
        <button
            v-for="t in tabs"
            :key="t.value"
            ref="tab"
            type="button"
            role="tab"
            class="ss-tabs__tab"
            :aria-selected="String(t.value === value)"
            :aria-label="t.icon && !t.label ? t.title : null"
            :title="t.title || null"
            @click="select(t)">
            <ss-icon v-if="t.icon" :icon="t.icon" :size="16" />
            <span v-if="t.label">{{ t.label }}</span>
            <span
                v-if="t.badge !== undefined && t.badge !== null"
                class="ss-tabs__badge"
                :data-active="t.badgeActive ? '' : null">
                {{ t.badge }}
            </span>
        </button>
        <span class="ss-tabs__ind" :style="indicatorStyle" aria-hidden="true" />
    </div>
</template>

<script lang="ts">
/** Tabs with an underline that slides to the selected tab. v-model: `value` / `input`. */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

export interface SsTab {
    value: string
    label?: string
    /** Accessible name and tooltip, needed when a tab shows only an icon. */
    title?: string
    icon?: SsIconSource
    badge?: string | number | null
    badgeActive?: boolean
}

@Component({ components: { SsIcon } })
export default class SsTabs extends Vue {
    @Prop({ type: Array, required: true }) declare readonly tabs: SsTab[]
    @Prop({ type: String, required: true }) declare readonly value: string
    @Prop({ type: String, default: null }) declare readonly label: string | null

    indicator = { left: 0, width: 0, ready: false }
    resizeObserver: ResizeObserver | null = null

    get indicatorStyle(): Record<string, string> {
        return {
            transform: `translateX(${this.indicator.left}px)`,
            width: `${this.indicator.width}px`,
            opacity: this.indicator.width ? '1' : '0',
            transition: this.indicator.ready ? '' : 'none',
        }
    }

    @Watch('value')
    @Watch('tabs')
    onChanged(): void {
        this.$nextTick(this.measure)
    }

    mounted(): void {
        this.measure()
        this.resizeObserver = new ResizeObserver(() => this.measure())
        this.resizeObserver.observe(this.$refs.bar as Element)
        // The first placement is instant; later moves slide
        requestAnimationFrame(() => (this.indicator.ready = true))
    }

    beforeDestroy(): void {
        this.resizeObserver?.disconnect()
    }

    measure(): void {
        const tabs = (this.$refs.tab as HTMLElement[] | undefined) ?? []
        const i = this.tabs.findIndex((t) => t.value === this.value)
        const el = tabs[i]
        if (!el) {
            this.indicator.width = 0
            return
        }
        this.indicator.left = el.offsetLeft
        this.indicator.width = el.offsetWidth
    }

    select(tab: SsTab): void {
        if (tab.value === this.value) return
        this.$emit('input', tab.value)
        this.$emit('change', tab.value)
    }
}
</script>

<style scoped>
.ss-tabs {
    position: relative;
    display: flex;
    border-bottom: 1px solid var(--ss-line-faint);
}
.ss-tabs__tab {
    flex: 1 1 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    height: 40px;
    padding: 0 10px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 500 13px/1 var(--ss-font);
    cursor: pointer;
    transition: color 0.15s ease;
}
.ss-tabs__tab :deep(.ss-icon) {
    color: var(--ss-icon);
    transition: color 0.15s ease;
}
.ss-tabs__tab[aria-selected='true'],
.ss-tabs__tab[aria-selected='true'] :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
@media (hover: hover) {
    .ss-tabs__tab:hover {
        color: var(--ss-text-strong);
    }
}
.ss-tabs__tab:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-tabs__badge {
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-ink-3);
    color: var(--ss-text-strong);
    font-size: 11px;
    font-weight: 600;
    line-height: 18px;
    text-align: center;
}
.ss-tabs__badge[data-active] {
    background: var(--ss-accent);
    color: var(--ss-on-accent);
}
.ss-tabs__ind {
    position: absolute;
    left: 0;
    bottom: -1px;
    height: 2px;
    border-radius: 1px;
    background: var(--ss-accent);
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        width var(--ss-d-snappy) var(--ss-e-snappy);
}
@media (pointer: coarse) {
    .ss-tabs__tab {
        height: 44px;
    }
}
</style>
