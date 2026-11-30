<template>
    <div class="ss-sub" :class="{ 'ss-sub--collapsed': !isExpanded }">
        <button
            type="button"
            class="ss-sub__head"
            :aria-expanded="String(isExpanded)"
            :aria-controls="bodyId"
            @click="toggle">
            <ss-icon :icon="isExpanded ? iconExpanded : iconCollapsed" :size="14" class="ss-sub__chev" />
            <span class="ss-sub__title">{{ title }}</span>
            <span class="ss-sub__rule" aria-hidden="true" />
        </button>
        <div :id="bodyId" class="ss-sub__collapse" :data-closed="isExpanded ? null : ''">
            <div class="ss-sub__inner"><slot /></div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A collapsible section inside a panel, with Mainsail SubPanel parity: the
 * state is persisted per viewport under `subPanelClass`.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ChevronDown } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { IconNode } from '@/components/ss/SsIcon.vue'

let uid = 0

@Component({ components: { SsIcon } })
export default class SsSubPanel extends Mixins(BaseMixin) {
    @Prop({ type: Array, default: () => ChevronDown }) declare readonly iconExpanded: IconNode
    @Prop({ type: Array, default: () => ChevronDown }) declare readonly iconCollapsed: IconNode
    @Prop({ type: String, required: true, default: '' }) declare readonly title: string
    @Prop({ type: String, required: true }) declare readonly subPanelClass: string

    bodyId = `ss-sub-${++uid}`

    get isExpanded(): boolean {
        return this.$store.getters['gui/getPanelExpand'](this.subPanelClass, this.viewport)
    }

    toggle(): void {
        this.$store.dispatch('gui/saveExpandPanel', {
            name: this.subPanelClass,
            value: !this.isExpanded,
            viewport: this.viewport,
        })
    }
}
</script>

<style scoped>
.ss-sub__head {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    min-height: 32px;
    padding: 0 16px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 500 12px/1 var(--ss-font);
    text-align: left;
    cursor: pointer;
}
.ss-sub__chev {
    color: var(--ss-icon);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-sub--collapsed .ss-sub__chev {
    transform: rotate(-90deg);
}
.ss-sub__rule {
    flex: 1;
    height: 1px;
    margin-left: 6px;
    background: var(--ss-line-faint);
}
.ss-sub__head:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-sub__collapse {
    display: grid;
    grid-template-rows: 1fr;
    transition:
        grid-template-rows var(--ss-d-smooth) var(--ss-e-smooth),
        opacity 0.25s ease;
}
.ss-sub__collapse[data-closed] {
    grid-template-rows: 0fr;
    opacity: 0;
}
.ss-sub__inner {
    min-height: 0;
    overflow: hidden;
}
.ss-sub__collapse[data-closed] .ss-sub__inner {
    visibility: hidden;
}
</style>
