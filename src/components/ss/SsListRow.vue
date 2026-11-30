<template>
    <div
        v-longpress:600="onContext"
        class="ss-row"
        :class="{ 'ss-row--click': clickable }"
        :role="clickable ? 'button' : null"
        :tabindex="clickable ? 0 : null"
        @click="$emit('click', $event)"
        @keydown.enter.self="$emit('click', $event)"
        @contextmenu="onContext">
        <span v-if="$slots.lead" class="ss-row__lead"><slot name="lead" /></span>
        <span class="ss-row__body">
            <span class="ss-row__title"><slot /></span>
            <span v-if="$slots.sub" class="ss-row__sub"><slot name="sub" /></span>
        </span>
        <span v-if="$slots.trail" class="ss-row__trail"><slot name="trail" /></span>
    </div>
</template>

<script lang="ts">
/**
 * One row of a compact list: a leading thumbnail or icon, a title that
 * truncates, a quieter second line, trailing status or actions.
 * Right-click, long-press (600 ms) and the keyboard context-menu key all emit
 * `context` with the point to open a menu at.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import type { LongpressEvent } from '@/directives/longpress'

export interface SsContextPoint {
    x: number
    y: number
}

@Component
export default class SsListRow extends Vue {
    /** The whole row is a button (emits `click`, Enter activates it). */
    @Prop({ type: Boolean, default: false }) declare readonly clickable: boolean

    onContext(e: MouseEvent | LongpressEvent): void {
        e?.preventDefault()
        let x = e?.clientX || e?.pageX || 0
        let y = e?.clientY || e?.pageY || 0
        // The keyboard context-menu key reports 0,0: open at the row instead
        if (!x && !y) {
            const r = (this.$el as HTMLElement).getBoundingClientRect()
            x = r.left + 24
            y = r.bottom
        }
        this.$emit('context', { x, y } as SsContextPoint)
    }
}
</script>

<style scoped>
.ss-row {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 6px 10px;
    border-radius: var(--ss-r-md);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
    -webkit-touch-callout: none;
    transition: background-color 0.15s ease;
}
.ss-row--click {
    cursor: pointer;
}
.ss-row--click:hover {
    background: var(--ss-fill);
}
.ss-row--click:active {
    background: var(--ss-raised);
}
.ss-row:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-row__lead {
    display: grid;
    flex: none;
    place-items: center;
}
.ss-row__body {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
}
.ss-row__title,
.ss-row__sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ss-row__title {
    font-size: 13px;
    font-weight: 500;
}
.ss-row__sub {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
}
.ss-row__trail {
    display: flex;
    flex: none;
    align-items: center;
    gap: 4px;
}
@media (pointer: coarse) {
    .ss-row {
        min-height: 56px;
    }
}
</style>
