<template>
    <form
        class="mti"
        :data-homed="disabled ? null : ''"
        :data-disabled="disabled ? '' : null"
        :data-readonly="readonly ? '' : null"
        @submit.prevent="submit">
        <span class="mti__axis" aria-hidden="true">{{ suffix }}</span>
        <input
            v-model="position"
            class="mti__input"
            type="number"
            inputmode="decimal"
            :step="step"
            :disabled="disabled"
            :readonly="readonly"
            :aria-label="ariaLabel"
            @blur="onBlur"
            @focus="!readonly ? $event.target.select() : {}" />
        <span v-if="label" class="mti__live" :title="$t('Ss.Toolhead.LivePosition')">{{ label }}</span>
    </form>
</template>

<script lang="ts">
/**
 * One axis of the move-to fields (Mainsail MoveToInput): shows the G-code
 * position, accepts a target and submits on Enter; leaving the field resets
 * it. The small number is the live (motion report) position.
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

@Component
export default class MoveToInput extends Mixins(BaseMixin) {
    @VModel({ type: String }) declare position: string
    @Prop({ type: String, required: true }) declare readonly currentPos: string
    @Prop({ type: String, required: false }) declare readonly label: string
    @Prop({ type: String, required: false }) declare readonly suffix: string
    @Prop({ type: Number, required: false, default: 1 }) declare readonly step: number
    @Prop({ type: Boolean, required: false }) declare readonly disabled: boolean
    @Prop({ type: Boolean, required: false }) declare readonly readonly: boolean

    get ariaLabel(): string {
        return this.$t('Ss.Toolhead.MoveAxisTo', { axis: this.suffix }).toString()
    }

    onBlur(): void {
        if (this.position !== this.currentPos) this.position = this.currentPos
    }

    submit(): void {
        this.$emit('submit')
    }
}
</script>

<style scoped>
.mti {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-items: baseline;
    column-gap: 8px;
    min-width: 0;
    padding: 7px 12px 6px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px transparent;
    font-family: var(--ss-font);
    transition: box-shadow 0.15s ease;
}
.mti:focus-within:not([data-readonly]) {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.mti__axis {
    grid-row: 1;
    color: var(--ss-text-faint);
    font-size: 12px;
    font-weight: 700;
    transition: color 0.25s ease;
}
.mti[data-homed] .mti__axis {
    color: var(--ss-accent-text);
}
.mti__input {
    grid-row: 1;
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 600 15px var(--ss-font);
    font-variant-numeric: tabular-nums;
    text-align: right;
    -moz-appearance: textfield;
}
.mti__input::-webkit-outer-spin-button,
.mti__input::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
}
.mti[data-disabled] .mti__input {
    color: var(--ss-text-faint);
}
.mti[data-readonly] .mti__input {
    cursor: default;
}
.mti__live {
    grid-column: 1 / -1;
    color: var(--ss-text-faint);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    text-align: right;
}
</style>
