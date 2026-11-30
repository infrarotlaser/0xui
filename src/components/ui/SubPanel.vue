<template>
    <div class="ssp">
        <button type="button" class="ssp__head" :aria-expanded="String(expand)" @click="expand = !expand">
            <ss-icon
                :icon="expand ? iconExpanded : iconCollapsed"
                :size="14"
                class="ssp__chev"
                :data-closed="expand ? null : ''" />
            <span class="ssp__title">{{ title }}</span>
            <span class="ssp__line" aria-hidden="true" />
        </button>
        <v-expand-transition>
            <div v-show="expand">
                <slot />
            </div>
        </v-expand-transition>
    </div>
</template>

<script lang="ts">
/**
 * A collapsible section inside a panel or dialog (Mainsail SubPanel): same
 * props, expand state persisted under `subPanelClass` per viewport.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ChevronDown } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class SubPanel extends Mixins(BaseMixin) {
    @Prop({ required: false, default: () => ChevronDown }) declare readonly iconExpanded: SsIconSource | null
    @Prop({ required: false, default: () => ChevronDown }) declare readonly iconCollapsed: SsIconSource | null
    @Prop({ required: true, default: '' }) declare readonly title: string
    @Prop({ required: true }) declare readonly subPanelClass: string

    get expand(): boolean {
        return this.$store.getters['gui/getPanelExpand'](this.subPanelClass, this.viewport)
    }

    set expand(newVal: boolean) {
        this.$store.dispatch('gui/saveExpandPanel', {
            name: this.subPanelClass,
            value: newVal,
            viewport: this.viewport,
        })
    }
}
</script>

<style scoped>
.ssp__head {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    min-height: 36px;
    padding: 0 16px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 500 12.5px var(--ss-font);
    text-align: left;
    cursor: pointer;
}
.ssp__head:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ssp__chev {
    flex: none;
    color: var(--ss-icon);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ssp__chev[data-closed] {
    transform: rotate(-90deg);
}
.ssp__title {
    white-space: nowrap;
}
.ssp__line {
    flex: 1;
    height: 1px;
    margin-left: 6px;
    background: var(--ss-line-faint);
}
</style>
