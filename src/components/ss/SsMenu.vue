<template>
    <ss-popover
        ref="popover"
        :value="value"
        :align="align"
        :width="width"
        :label="label"
        :anchor="anchor"
        :position="position"
        :focus-first="true"
        content-class="ss-menu-pop"
        @input="$emit('input', $event)"
        @close="$emit('close')">
        <template #activator="slotProps">
            <slot name="activator" v-bind="slotProps" />
        </template>
        <template #default="{ close }">
            <div class="ss-menu" role="menu" :aria-label="label" @keydown="onKeydown">
                <template v-for="(item, i) in items">
                    <div v-if="item.divider" :key="`d${i}`" class="ss-menu__sep" role="separator" />
                    <div v-else-if="item.header" :key="`h${i}`" class="ss-menu__header">{{ item.label }}</div>
                    <button
                        v-else
                        :key="`i${i}`"
                        type="button"
                        :role="item.selected === undefined ? 'menuitem' : 'menuitemcheckbox'"
                        :aria-checked="item.selected === undefined ? null : String(!!item.selected)"
                        class="ss-menu__item"
                        :data-tone="item.tone || null"
                        :disabled="item.disabled"
                        :title="item.tooltip || null"
                        @click="choose(item, close)">
                        <ss-icon v-if="item.icon" :icon="item.icon" :size="16" />
                        <span class="ss-menu__label">{{ item.label }}</span>
                        <span v-if="item.hint" class="ss-menu__hint">{{ item.hint }}</span>
                        <ss-icon v-if="item.selected" :icon="checkIcon" :size="16" class="ss-menu__check" />
                    </button>
                </template>
            </div>
        </template>
    </ss-popover>
</template>

<script lang="ts">
/**
 * A list of actions in a popover (or sheet on mobile). Arrow keys move,
 * Enter/Space choose, Escape closes. Emits `select` with the chosen item;
 * an item's own `action` runs too.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { Check } from 'lucide'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import type { PopoverAlign } from '@/components/ss/utils/placement'

export interface SsMenuItem {
    label?: string
    icon?: SsIconSource
    hint?: string
    tooltip?: string
    tone?: 'danger'
    disabled?: boolean
    selected?: boolean
    divider?: boolean
    header?: boolean
    /** Keep the menu open after choosing (e.g. a toggle in a settings menu). */
    keepOpen?: boolean
    action?: () => void
    [key: string]: unknown
}

@Component({ components: { SsPopover, SsIcon } })
export default class SsMenu extends Vue {
    @Prop({ type: Array, required: true }) declare readonly items: SsMenuItem[]
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: String, default: 'end' }) declare readonly align: PopoverAlign
    @Prop({ type: Number, default: 240 }) declare readonly width: number
    @Prop({ type: String, default: null }) declare readonly label: string | null
    @Prop({ default: null }) declare readonly anchor: HTMLElement | null
    @Prop({ type: Object, default: null }) declare readonly position: { x: number; y: number } | null

    checkIcon = Check

    /** Opens the menu without an activator slot (e.g. from a context-menu handler). */
    open(el: HTMLElement | null = null): void {
        ;(this.$refs.popover as SsPopover).open(el)
    }

    close(): void {
        ;(this.$refs.popover as SsPopover).close()
    }

    choose(item: SsMenuItem, close: () => void): void {
        if (item.disabled) return
        if (!item.keepOpen) close()
        item.action?.()
        this.$emit('select', item)
    }

    onKeydown(e: KeyboardEvent): void {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        const items = [
            ...(e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.ss-menu__item:not(:disabled)'),
        ]
        if (!items.length) return
        const i = items.indexOf(document.activeElement as HTMLButtonElement)
        let next = 0
        if (e.key === 'ArrowDown') next = (i + 1) % items.length
        if (e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length
        if (e.key === 'End') next = items.length - 1
        items[next].focus()
    }
}
</script>

<style scoped>
.ss-menu {
    display: grid;
    gap: 1px;
    padding: 5px;
}
.ss-menu__item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 32px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-text-strong);
    font: 400 13px/1.3 var(--ss-font);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.ss-menu__item :deep(.ss-icon) {
    color: var(--ss-icon);
}
.ss-menu__item[data-tone='danger'],
.ss-menu__item[data-tone='danger'] :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
@media (hover: hover) {
    .ss-menu__item:hover:not(:disabled) {
        background: var(--ss-ink-2);
    }
}
.ss-menu__item:focus-visible {
    outline: none;
    background: var(--ss-ink-3);
}
.ss-menu__item:disabled {
    opacity: 0.4;
    cursor: default;
}
.ss-menu__label {
    flex: 1;
    min-width: 0;
}
.ss-menu__hint {
    margin-left: auto;
    color: var(--ss-text-faint);
    font-size: 12px;
    white-space: nowrap;
}
.ss-menu__check {
    margin-left: auto;
    color: var(--ss-accent-text) !important;
}
.ss-menu__sep {
    height: 1px;
    margin: 4px 6px;
    background: var(--ss-line);
}
.ss-menu__header {
    padding: 8px 10px 4px;
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
}
@media (pointer: coarse) {
    .ss-menu__item {
        min-height: 44px;
    }
}
</style>
