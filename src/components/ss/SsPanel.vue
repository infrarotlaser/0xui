<template>
    <section
        class="ss-panel"
        :class="[
            cardClass,
            { 'ss-panel--hero': hero, 'ss-panel--collapsed': !isExpanded, 'ss-panel--mb': marginBottom },
        ]"
        :data-tone="tone || null"
        :aria-busy="loading ? 'true' : null">
        <div v-if="loading" class="ss-panel__loading" aria-hidden="true" />
        <header class="ss-panel__head" :class="toolbarClass">
            <slot name="buttons-left" />
            <button
                v-if="collapsible"
                type="button"
                class="ss-panel__title ss-panel__title--btn"
                :aria-expanded="String(isExpanded)"
                :aria-controls="bodyId"
                :title="isExpanded ? $t('Ss.Collapse', { title }) : $t('Ss.Expand', { title })"
                @click="toggle">
                <h2 v-if="title" :id="titleId" class="ss-panel__heading">{{ title }}</h2>
                <ss-icon :icon="chevron" :size="14" class="ss-panel__chev" />
            </button>
            <div v-else class="ss-panel__title">
                <h2 v-if="title" :id="titleId" class="ss-panel__heading">{{ title }}</h2>
            </div>
            <slot name="buttons-title" />
            <div class="ss-panel__spacer" />
            <div v-if="$slots.buttons && (isExpanded || !hideButtonsOnCollapse)" class="ss-panel__buttons">
                <slot name="buttons" />
            </div>
            <ss-menu v-if="allMenuItems.length" :items="allMenuItems" :label="menuLabel" :width="menuWidth">
                <template #activator="{ on, attrs, open }">
                    <button
                        type="button"
                        class="ss-panel__more"
                        :class="{ 'ss-panel__more--open': open }"
                        :aria-label="menuLabel"
                        :title="menuLabel"
                        v-bind="attrs"
                        v-on="on">
                        <ss-icon :icon="ellipsis" :size="18" />
                    </button>
                </template>
            </ss-menu>
        </header>
        <div :id="bodyId" class="ss-panel__collapse" :data-closed="isExpanded ? null : ''">
            <div class="ss-panel__inner" :aria-labelledby="title ? titleId : null">
                <slot />
            </div>
        </div>
    </section>
</template>

<script lang="ts">
/**
 * The dashboard panel, with Mainsail Panel parity: same props and slots
 * (`buttons-left`, `icon`, `buttons-title`, `buttons`, default), and the
 * collapsed state persisted per viewport under `cardClass` through
 * gui/getPanelExpand and gui/saveExpandPanel. Like the prototype the header is
 * the title only (it toggles collapse) plus a panel's primary buttons and its
 * one "more" menu (`menuItems`, collapse added). The body collapses on a smooth
 * spring and stays mounted while closed, like Mainsail's v-show.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, Ellipsis } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

let uid = 0

@Component({ components: { SsIcon, SsMenu } })
export default class SsPanel extends Mixins(BaseMixin) {
    @Prop({ type: [Array, String], default: null }) declare readonly icon: SsIconSource | null
    @Prop({ type: String, required: true, default: '' }) declare readonly title: string
    @Prop({ type: Boolean, default: false }) declare readonly collapsible: boolean
    @Prop({ type: String, required: true }) declare readonly cardClass: string
    /** Colors the header, e.g. a warning panel. */
    @Prop({ type: String, default: '' }) declare readonly tone: '' | 'warning' | 'danger' | 'accent'
    @Prop({ type: String, default: '' }) declare readonly toolbarClass: string
    @Prop({ type: Boolean, default: false }) declare readonly loading: boolean
    @Prop({ type: Boolean, default: true }) declare readonly marginBottom: boolean
    @Prop({ type: Boolean, default: false }) declare readonly hideButtonsOnCollapse: boolean
    /** The one raised object on a page (the print status card). */
    @Prop({ type: Boolean, default: false }) declare readonly hero: boolean
    /** The panel's one "more" menu (actions and settings); collapse is added to it. */
    @Prop({ type: Array, default: () => [] }) declare readonly menuItems: SsMenuItem[]
    @Prop({ type: Number, default: 248 }) declare readonly menuWidth: number

    chevron = ChevronDown
    ellipsis = Ellipsis
    titleId = `ss-panel-title-${++uid}`
    bodyId = `ss-panel-body-${uid}`

    get isExpanded(): boolean {
        if (!this.collapsible) return true
        return this.$store.getters['gui/getPanelExpand'](this.cardClass, this.viewport)
    }

    get menuLabel(): string {
        return this.$t('Ss.PanelMenu', { title: this.title }).toString()
    }

    /** The panel's items, then collapse/expand when the panel has items of its own. */
    get allMenuItems(): SsMenuItem[] {
        if (!this.menuItems.length) return []
        if (!this.collapsible) return this.menuItems
        return [
            ...this.menuItems,
            { divider: true },
            {
                label: (this.isExpanded ? this.$t('Ss.Collapse', { title: '' }) : this.$t('Ss.Expand', { title: '' }))
                    .toString()
                    .trim(),
                icon: this.isExpanded ? ChevronsDownUp : ChevronsUpDown,
                action: this.toggle,
            },
        ]
    }

    toggle(): void {
        this.$store.dispatch('gui/saveExpandPanel', {
            name: this.cardClass,
            value: !this.isExpanded,
            viewport: this.viewport,
        })
    }
}
</script>

<style scoped>
.ss-panel {
    position: relative;
    min-width: 0;
    border-radius: var(--ss-r-card);
    background: var(--ss-surface);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
}
.ss-panel--mb {
    margin-bottom: 12px;
}
.ss-panel--hero {
    background: var(--ss-raised);
    box-shadow: var(--ss-shadow-hero);
}
.ss-panel__loading {
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 2px;
    overflow: hidden;
    border-radius: 1px;
    background: var(--ss-ink-2);
}
.ss-panel__loading::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    background: var(--ss-accent);
    animation: ss-panel-load 1.2s cubic-bezier(0.45, 0, 0.2, 1) infinite;
}
@keyframes ss-panel-load {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(250%);
    }
}
.ss-panel__head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    padding: 8px 8px 0 16px;
}
.ss-panel--collapsed .ss-panel__head {
    padding-bottom: 6px;
}
.ss-panel[data-tone='warning'] .ss-panel__head {
    color: var(--ss-warning-text);
}
.ss-panel[data-tone='danger'] .ss-panel__head {
    color: var(--ss-danger-text);
}
.ss-panel[data-tone='accent'] .ss-panel__head {
    color: var(--ss-accent-text);
}
.ss-panel__title {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
}
.ss-panel__title--btn {
    min-height: 32px;
    margin-left: -6px;
    padding: 0 8px 0 6px;
    border-radius: var(--ss-r-md);
    cursor: pointer;
}
.ss-panel__title--btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-panel__chev {
    flex: none;
    color: var(--ss-icon-faint);
    opacity: 0;
    transition:
        opacity 0.15s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
@media (hover: hover) {
    .ss-panel__title--btn:hover .ss-panel__chev {
        opacity: 1;
    }
}
.ss-panel__title--btn:focus-visible .ss-panel__chev,
.ss-panel--collapsed .ss-panel__chev {
    opacity: 1;
}
.ss-panel--collapsed .ss-panel__chev {
    transform: rotate(-90deg);
}
@media (pointer: coarse) {
    .ss-panel__chev {
        opacity: 1;
    }
}
.ss-panel__heading {
    margin: 0;
    overflow: hidden;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.005em;
    text-overflow: ellipsis;
    white-space: nowrap;
    user-select: none;
}
.ss-panel__spacer {
    flex: 1;
}
.ss-panel__buttons {
    display: flex;
    align-items: center;
    gap: 4px;
    /* Never wider than the card, or phones widen the whole page and the tab bar
       slides off screen. The rest is for the title and the menu button. */
    max-width: calc(100% - 72px);
}
.ss-panel__buttons > :deep(.ss-btn:not(.ss-btn--icon)) {
    flex: 0 1 auto;
    min-width: 0;
}
.ss-panel__more {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
    transition: background-color 0.12s ease;
}
@media (hover: hover) {
    .ss-panel__more:hover {
        background: var(--ss-ink-2);
        color: var(--ss-text-strong);
    }
}
.ss-panel__more--open {
    background: var(--ss-ink-2);
}
.ss-panel__more:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-panel__collapse {
    display: grid;
    grid-template-rows: 1fr;
    transition:
        grid-template-rows var(--ss-d-smooth) var(--ss-e-smooth),
        opacity 0.25s ease;
}
.ss-panel__collapse[data-closed] {
    grid-template-rows: 0fr;
    opacity: 0;
}
.ss-panel__inner {
    min-height: 0;
    overflow: hidden;
}
.ss-panel__collapse[data-closed] .ss-panel__inner {
    visibility: hidden;
}
@media (pointer: coarse) {
    .ss-panel__more {
        width: 44px;
        height: 44px;
    }
}
</style>
