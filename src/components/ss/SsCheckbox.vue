<template>
    <label class="ss-cb" :class="{ 'ss-cb--disabled': disabled }" @click.stop>
        <input
            type="checkbox"
            class="ss-cb__input"
            :checked="value"
            :disabled="disabled"
            :aria-label="label || null"
            @change="$emit('input', $event.target.checked)" />
        <span class="ss-cb__box" :data-state="indeterminate ? 'mixed' : value ? 'on' : 'off'" aria-hidden="true">
            <ss-icon v-if="indeterminate" :icon="icons.Minus" :size="12" />
            <ss-icon v-else-if="value" :icon="icons.Check" :size="12" />
        </span>
        <span v-if="$slots.default" class="ss-cb__label"><slot /></span>
    </label>
</template>

<script lang="ts">
/**
 * A checkbox (native input underneath for keyboard and forms).
 * v-model: `value` / `input`. `indeterminate` shows a dash (e.g. select all).
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { Check, Minus } from 'lucide'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class SsCheckbox extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: Boolean, default: false }) declare readonly indeterminate: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    /** Accessible name when there is no visible label. */
    @Prop({ type: String, default: '' }) declare readonly label: string

    icons = { Check, Minus }

    @Watch('indeterminate', { immediate: true })
    onIndeterminate(newVal: boolean): void {
        this.$nextTick(() => {
            const input = this.$el?.querySelector?.('input') as HTMLInputElement | null
            if (input) input.indeterminate = newVal
        })
    }
}
</script>

<style scoped>
.ss-cb {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text-strong);
    font: 13px var(--ss-font);
    cursor: pointer;
}
.ss-cb--disabled {
    cursor: default;
    opacity: 0.45;
}
.ss-cb__input {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    opacity: 0;
}
.ss-cb__box {
    display: grid;
    flex: none;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 5px;
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1.5px var(--ss-line);
    color: var(--ss-on-accent);
    transition:
        background-color 0.12s ease,
        box-shadow 0.12s ease;
}
.ss-cb__box[data-state='on'],
.ss-cb__box[data-state='mixed'] {
    background: var(--ss-accent);
    box-shadow: none;
}
.ss-cb__input:focus-visible + .ss-cb__box {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
@media (pointer: coarse) {
    .ss-cb__box {
        width: 22px;
        height: 22px;
    }
}
</style>
