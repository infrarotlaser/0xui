<template>
    <span class="ss-badge" :data-tone="tone || null">
        <i v-if="dot" class="ss-badge__dot" :data-pulse="pulse ? '' : null" aria-hidden="true" />
        <slot name="icon" />
        <span class="ss-badge__label"><slot /></span>
    </span>
</template>

<script lang="ts">
/** A status pill: soft fill, strong text. Status tones only where status is the subject. */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

export type SsTone = '' | 'accent' | 'success' | 'warning' | 'danger'

@Component
export default class SsBadge extends Vue {
    @Prop({ type: String, default: '' }) declare readonly tone: SsTone
    @Prop({ type: Boolean, default: false }) declare readonly dot: boolean
    /** A breathing dot for an ongoing state (printing, heating). */
    @Prop({ type: Boolean, default: false }) declare readonly pulse: boolean
}
</script>

<style scoped>
.ss-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 20px;
    padding: 0 8px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
    font: 600 11px/1 var(--ss-font);
    white-space: nowrap;
    flex: none;
    transition:
        background-color 0.35s ease,
        color 0.35s ease;
}
.ss-badge:has(.ss-badge__dot) {
    padding-left: 7px;
}
.ss-badge__label {
    display: block;
    min-width: 0;
    /* clip, not hidden: the trimmed box would cut descenders */
    overflow-x: clip;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
}
.ss-badge__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}
.ss-badge__dot[data-pulse] {
    animation: ss-badge-pulse 1.6s ease-in-out infinite;
    will-change: opacity;
}
@keyframes ss-badge-pulse {
    50% {
        opacity: 0.35;
    }
}
:root[data-motion='reduce'] .ss-badge__dot[data-pulse] {
    animation: none;
}
.ss-badge[data-tone='accent'] {
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
}
.ss-badge[data-tone='success'] {
    background: var(--ss-success-soft);
    color: var(--ss-success-text);
}
.ss-badge[data-tone='warning'] {
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
}
.ss-badge[data-tone='danger'] {
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
}
</style>
