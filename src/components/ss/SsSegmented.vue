<template>
    <div
        class="ss-seg"
        :class="{ 'ss-seg--block': block, 'ss-seg--disabled': disabled }"
        :style="{ '--n': options.length, '--idx': Math.max(0, index) }"
        role="radiogroup"
        :aria-label="label">
        <span v-if="index >= 0" class="ss-seg__thumb" aria-hidden="true" />
        <button
            v-for="(o, i) in options"
            :key="String(o.value)"
            type="button"
            role="radio"
            class="ss-seg__opt"
            :aria-checked="String(i === index)"
            :disabled="disabled || o.disabled"
            @click="select(o)">
            <span class="ss-seg__label">{{ o.label }}</span>
        </button>
    </div>
</template>

<script lang="ts">
/**
 * A set of options where exactly one is chosen; the highlight slides between
 * them on a snappy spring. v-model: `value` / `input`.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

export interface SsSegmentedOption {
    value: string | number | null
    label: string
    disabled?: boolean
}

@Component
export default class SsSegmented extends Vue {
    @Prop({ type: Array, required: true }) declare readonly options: SsSegmentedOption[]
    @Prop({ type: [String, Number], default: null }) declare readonly value: string | number | null
    @Prop({ type: Boolean, default: false }) declare readonly block: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: String, default: null }) declare readonly label: string | null

    get index(): number {
        return this.options.findIndex((o) => o.value === this.value)
    }

    select(option: SsSegmentedOption): void {
        if (option.value === this.value) return
        this.$emit('input', option.value)
        this.$emit('change', option.value)
    }
}
</script>

<style scoped>
.ss-seg {
    position: relative;
    display: inline-grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    padding: 2px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-2);
    flex: none;
}
.ss-seg--block {
    display: grid;
    width: 100%;
}
.ss-seg__thumb {
    position: absolute;
    top: 2px;
    bottom: 2px;
    left: 2px;
    width: calc((100% - 4px) / var(--n));
    border-radius: var(--ss-r-sm);
    background: var(--ss-raised-2);
    box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.3),
        inset 0 0 0 0.5px rgba(255, 255, 255, 0.08);
    transform: translateX(calc(100% * var(--idx)));
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
/* Mainsail's locale has lowercase labels ("at Layer") */
.ss-seg__label {
    display: inline-block;
}
.ss-seg__label::first-letter {
    text-transform: uppercase;
}
.ss-seg__opt {
    position: relative;
    height: var(--ss-row);
    min-width: 0;
    padding: 0 10px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-text);
    font: 500 12px/1 var(--ss-font);
    white-space: nowrap;
    cursor: pointer;
    transition: color 0.2s ease;
}
.ss-seg__opt[aria-checked='true'] {
    color: var(--ss-text-strong);
}
.ss-seg__opt:disabled {
    cursor: default;
}
.ss-seg__opt:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ss-seg--disabled {
    opacity: 0.45;
}
</style>
