<template>
    <v-card
        :class="['panel', 'ss-legacy-panel', cardClass, { 'mb-3 mb-md-6': marginBottom, expanded: !expand }]"
        :loading="loading">
        <header class="slp__head panel-toolbar" :class="[getToolbarClass, toneClass]" :data-tone="tone || null">
            <slot name="buttons-left" />
            <component
                :is="collapsible ? 'button' : 'div'"
                :type="collapsible ? 'button' : null"
                class="slp__title"
                :class="{ 'slp__title--btn': collapsible }"
                :aria-expanded="collapsible ? String(expand) : null"
                @click="collapsible && (expand = !expand)">
                <slot v-if="hasIconSlot" name="icon" />
                <ss-icon v-else-if="icon !== null" :icon="icon" :size="18" class="slp__icon" />
                <span v-if="title" class="subheading slp__heading">{{ title }}</span>
                <ss-icon
                    v-if="collapsible"
                    :icon="chevron"
                    :size="14"
                    class="slp__chev"
                    :data-closed="expand ? null : ''" />
            </component>
            <slot name="buttons-title" />
            <div class="slp__spacer" />
            <div v-if="hasButtonsSlot && (expand || !hideButtonsOnCollapse)" class="slp__buttons">
                <slot name="buttons" />
            </div>
        </header>
        <v-expand-transition>
            <div v-show="expand || !collapsible">
                <slot />
            </div>
        </v-expand-transition>
    </v-card>
</template>

<script lang="ts">
/**
 * Mainsail's original panel, still used inside the integration internals
 * (AFC, MMU, Spoolman dialogs and panels) and pages not rebuilt yet. Same
 * props and slots and the same expand persistence; drawn like SsPanel:
 * title (toggles collapse), buttons on the right, toolbar colors mapped to
 * the stageshow tones.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import { ChevronDown } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class Panel extends Mixins(BaseMixin) {
    @Prop({ default: null }) declare readonly icon: string | null
    @Prop({ required: true, default: '' }) declare readonly title: string | TranslateResult
    @Prop({ default: false }) declare readonly collapsible: boolean
    @Prop({ required: true }) declare readonly cardClass: string
    @Prop({ default: '' }) declare readonly toolbarColor: string
    @Prop({ default: '' }) declare readonly toolbarClass: string
    @Prop({ default: false }) declare readonly loading: boolean
    @Prop({ default: true }) declare readonly marginBottom: boolean
    @Prop({ default: false }) declare readonly hideButtonsOnCollapse: boolean

    chevron = ChevronDown

    get expand(): boolean {
        return this.$store.getters['gui/getPanelExpand'](this.cardClass, this.viewport)
    }

    set expand(newVal: boolean) {
        this.$store.dispatch('gui/saveExpandPanel', { name: this.cardClass, value: newVal, viewport: this.viewport })
    }

    get hasIconSlot(): boolean {
        return !!this.$slots.icon
    }

    get hasButtonsSlot(): boolean {
        return !!this.$slots.buttons
    }

    get getToolbarClass(): string {
        let output = this.toolbarClass
        if (this.collapsible) output += ' collapsible'
        return output
    }

    /** Vuetify toolbar colors become stageshow tones; anything else stays a Vuetify color class. */
    get tone(): string {
        const color = (this.toolbarColor ?? '').split(' ')[0]
        if (['orange', 'warning', 'amber'].includes(color)) return 'warning'
        if (['red', 'error'].includes(color)) return 'danger'
        if (['primary', 'info', 'blue'].includes(color)) return 'accent'
        if (['green', 'success'].includes(color)) return 'success'
        return ''
    }

    get toneClass(): string {
        return !this.tone && this.toolbarColor ? this.toolbarColor : ''
    }
}
</script>

<style scoped>
.ss-legacy-panel.v-card {
    overflow: hidden;
    border-radius: var(--ss-r-card) !important;
    background: var(--ss-surface) !important;
    box-shadow: inset 0 0 0 1px var(--ss-line-faint) !important;
    font-family: var(--ss-font);
}
.slp__head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    padding: 8px 8px 0 16px;
    color: var(--ss-text-strong);
}
.ss-legacy-panel.expanded .slp__head {
    padding-bottom: 8px;
}
.slp__head[data-tone='warning'] {
    color: var(--ss-warning-text);
}
.slp__head[data-tone='danger'] {
    color: var(--ss-danger-text);
}
.slp__head[data-tone='accent'] {
    color: var(--ss-accent-text);
}
.slp__head[data-tone='success'] {
    color: var(--ss-success-text);
}
.slp__title {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
}
.slp__title--btn {
    min-height: 32px;
    margin-left: -6px;
    padding: 0 8px 0 6px;
    border-radius: var(--ss-r-md);
    cursor: pointer;
}
.slp__title--btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.slp__icon {
    color: var(--ss-icon);
}
.slp__head[data-tone] .slp__icon {
    color: currentColor;
}
.slp__heading {
    overflow: hidden;
    font-size: 13.5px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
    user-select: none;
}
.slp__chev {
    flex: none;
    color: var(--ss-icon-faint);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.slp__chev[data-closed] {
    transform: rotate(-90deg);
}
.slp__spacer {
    flex: 1;
}
.slp__buttons {
    display: flex;
    align-items: center;
    gap: 2px;
}
/* Old icon buttons in the header: round, compact, quiet */
.slp__buttons :deep(.v-btn.v-btn--icon) {
    width: 36px !important;
    height: 36px !important;
    border-radius: var(--ss-r-md) !important;
    color: var(--ss-icon) !important;
}
.slp__buttons :deep(.v-btn:not(.v-btn--icon)) {
    border-radius: var(--ss-r-md) !important;
}
</style>
