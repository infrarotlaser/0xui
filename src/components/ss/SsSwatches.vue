<template>
    <div class="ss-swatches" role="radiogroup" :aria-label="label">
        <button
            v-for="c in colors"
            :key="c.value"
            type="button"
            role="radio"
            class="ss-swatch"
            :style="{ '--c': c.value }"
            :aria-checked="String(!off && isSame(c.value, value))"
            :aria-label="c.label"
            :title="c.label"
            :disabled="disabled"
            @click="choose(c.value)" />
        <button
            v-if="offOption"
            type="button"
            role="radio"
            class="ss-swatch ss-swatch--off"
            :aria-checked="String(off)"
            :aria-label="$t('Ss.Off')"
            :title="$t('Ss.Off')"
            :disabled="disabled"
            @click="$emit('off')" />
        <ss-popover v-if="customOption" :width="252" align="start" :label="$t('Ss.CustomColor')" @close="onWheelClose">
            <template #activator="{ on, attrs, open }">
                <button
                    type="button"
                    role="radio"
                    class="ss-swatch ss-swatch--custom"
                    :style="{ '--cc': value }"
                    :aria-checked="String(!off && isCustom)"
                    :aria-label="$t('Ss.CustomColor')"
                    :title="$t('Ss.CustomColor')"
                    :data-open="open ? '' : null"
                    :disabled="disabled"
                    v-bind="attrs"
                    v-on="on" />
            </template>
            <div class="ss-swatches__pop">
                <div class="ss-swatches__pop-title">{{ $t('Ss.CustomColor') }}</div>
                <ss-color-wheel :value="value" :label="$t('Ss.CustomColor')" @input="onWheel" />
                <div class="ss-swatches__pop-row">
                    <span class="ss-swatches__chip" :style="{ background: value }" />
                    <span class="ss-swatches__hex">{{ value }}</span>
                </div>
                <slot name="custom" />
            </div>
        </ss-popover>
    </div>
</template>

<script lang="ts">
/**
 * A row of color presets, an optional "off" swatch, and a custom swatch that
 * opens a color wheel. The selected swatch gets a ring with a gap.
 * Emits `input` (hex) live, `change` (hex) once a choice is final, `off`.
 * Extra controls for the wheel popover (e.g. brightness) go in the `custom` slot.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsColorWheel from '@/components/ss/SsColorWheel.vue'

export interface SsSwatch {
    value: string
    label: string
}

@Component({ components: { SsPopover, SsColorWheel } })
export default class SsSwatches extends Vue {
    @Prop({ type: Array, required: true }) declare readonly colors: SsSwatch[]
    @Prop({ type: String, required: true }) declare readonly value: string
    /** The light is off: no color swatch is selected, the off swatch is. */
    @Prop({ type: Boolean, default: false }) declare readonly off: boolean
    @Prop({ type: Boolean, default: true }) declare readonly offOption: boolean
    @Prop({ type: Boolean, default: true }) declare readonly customOption: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: String, default: null }) declare readonly label: string | null

    wheelChanged = false

    get isCustom(): boolean {
        return !this.colors.some((c) => this.isSame(c.value, this.value))
    }

    isSame(a: string, b: string): boolean {
        return a.toLowerCase() === b.toLowerCase()
    }

    choose(hex: string): void {
        this.$emit('input', hex)
        this.$emit('change', hex)
    }

    onWheel(hex: string): void {
        this.wheelChanged = true
        this.$emit('input', hex)
    }

    onWheelClose(): void {
        if (!this.wheelChanged) return
        this.wheelChanged = false
        this.$emit('change', this.value)
    }
}
</script>

<style scoped>
.ss-swatches {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}
.ss-swatch {
    position: relative;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
    cursor: pointer;
    flex: none;
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        box-shadow 0.18s ease;
}
.ss-swatch[aria-checked='true'] {
    box-shadow:
        inset 0 0 0 1px rgba(255, 255, 255, 0.14),
        0 0 0 2px var(--ss-surface),
        0 0 0 4px var(--ss-accent);
}
.ss-swatch:active:not(:disabled) {
    transform: scale(0.88);
}
.ss-swatch:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 5px;
}
.ss-swatch:disabled {
    opacity: 0.4;
    cursor: default;
}
.ss-swatch--off {
    background: var(--ss-well);
}
.ss-swatch--off::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 62%;
    height: 1.5px;
    border-radius: 1px;
    background: var(--ss-text-faint);
    transform: translate(-50%, -50%) rotate(-45deg);
}
.ss-swatch--custom {
    background: conic-gradient(from 90deg, #f33, #fd3, #3f6, #3cf, #36f, #f3c, #f33);
}
.ss-swatch--custom::after {
    content: '';
    position: absolute;
    inset: 6px;
    border-radius: 50%;
    background: var(--ss-surface);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
}
.ss-swatch--custom[aria-checked='true']::after {
    background: var(--cc);
}
.ss-swatches__pop {
    display: grid;
    gap: 12px;
    padding: 14px;
}
.ss-swatches__pop-title {
    font-size: 14px;
    font-weight: 600;
}
.ss-swatches__pop-row {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13px;
}
.ss-swatches__chip {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.ss-swatches__hex {
    font-family: var(--ss-mono);
    font-size: 12px;
    color: var(--ss-text);
    text-transform: uppercase;
}
@media (pointer: coarse) {
    .ss-swatch {
        width: 34px;
        height: 34px;
    }
}
</style>
