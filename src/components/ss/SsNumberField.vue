<template>
    <div class="ss-field" :class="{ 'ss-field--error': !!error, 'ss-field--disabled': disabled }">
        <label v-if="label" class="ss-field__label" :for="inputId">{{ label }}</label>
        <div class="ss-field__row">
            <div class="ss-field__box">
                <input
                    :id="inputId"
                    ref="input"
                    v-model="text"
                    class="ss-field__input"
                    type="text"
                    inputmode="decimal"
                    autocomplete="off"
                    :disabled="disabled"
                    :readonly="readonly"
                    :aria-invalid="error ? 'true' : null"
                    :aria-describedby="error ? `${inputId}-error` : null"
                    @focus="onFocus"
                    @blur="onBlur"
                    @keydown="onKeydown" />
                <span v-if="unit" class="ss-field__unit" aria-hidden="true">{{ unit }}</span>
                <button
                    v-if="showReset"
                    type="button"
                    class="ss-field__reset"
                    :aria-label="resetLabel"
                    :title="resetLabel"
                    :disabled="disabled"
                    @mousedown.prevent
                    @click="reset">
                    <ss-icon :icon="icons.RotateCcw" :size="14" />
                </button>
            </div>
            <div v-if="hasSpinner" class="ss-field__spin">
                <ss-button
                    icon-only
                    :icon="icons.Minus"
                    :label="decreaseLabel"
                    :disabled="disabled || readonly || atMin"
                    @mousedown.native.prevent
                    @click="spin(-1)" />
                <ss-button
                    icon-only
                    :icon="icons.Plus"
                    :label="increaseLabel"
                    :disabled="disabled || readonly || atMax"
                    @mousedown.native.prevent
                    @click="spin(1)" />
            </div>
        </div>
        <div v-if="error && outputErrorMsg" :id="`${inputId}-error`" class="ss-field__error">{{ error }}</div>
    </div>
</template>

<script lang="ts">
/**
 * A numeric field with Mainsail NumberInput behaviour: it mirrors `value`
 * until focused, reverts on blur unless submitted with Enter, selects on
 * focus, accepts a comma as decimal separator, validates against min/max,
 * and the spinner and reset buttons submit immediately.
 * Emits `submit` with `{ name, value }`.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { Minus, Plus, RotateCcw } from 'lucide'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsButton from '@/components/ss/SsButton.vue'
import { isBlockedNumberKey, parseNumber, roundTo, stepNumber, validateNumber } from '@/components/ss/utils/number'

let uid = 0

@Component({ components: { SsIcon, SsButton } })
export default class SsNumberField extends Vue {
    @Prop({ type: Number, required: true }) declare readonly value: number
    /** Passed back in the submit payload, e.g. the G-code parameter name. */
    @Prop({ type: String, default: '' }) declare readonly name: string
    @Prop({ type: String, default: '' }) declare readonly label: string
    @Prop({ type: String, default: '' }) declare readonly unit: string
    @Prop({ type: Number, default: null }) declare readonly min: number | null
    @Prop({ type: Number, default: null }) declare readonly max: number | null
    @Prop({ type: Number, default: 1 }) declare readonly step: number
    @Prop({ type: Number, default: 0 }) declare readonly dec: number
    @Prop({ type: Number, default: 1 }) declare readonly spinnerFactor: number
    @Prop({ type: Boolean, default: false }) declare readonly hasSpinner: boolean
    /** Shows a reset button whenever the value differs from it. */
    @Prop({ type: Number, default: null }) declare readonly defaultValue: number | null
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: Boolean, default: false }) declare readonly readonly: boolean
    @Prop({ type: Boolean, default: true }) declare readonly outputErrorMsg: boolean

    icons = { Minus, Plus, RotateCcw }
    inputId = `ss-number-${++uid}`
    text = ''
    focused = false

    get parsed(): number {
        return parseNumber(this.text)
    }

    get error(): string | null {
        const e = validateNumber(this.parsed, this.min, this.max)
        return e ? (this.$t(e.key, e.params) as string) : null
    }

    get atMin(): boolean {
        return this.min !== null && this.parsed <= this.min
    }

    get atMax(): boolean {
        return this.max !== null && this.parsed >= this.max
    }

    get showReset(): boolean {
        return this.defaultValue !== null && this.defaultValue !== this.value
    }

    get resetLabel(): string {
        return this.$t('Ss.Reset') as string
    }

    get increaseLabel(): string {
        return this.$t('Ss.Increase', { label: this.label }) as string
    }

    get decreaseLabel(): string {
        return this.$t('Ss.Decrease', { label: this.label }) as string
    }

    @Watch('value', { immediate: true })
    onValueChanged(newVal: number): void {
        if (!this.focused) this.text = String(newVal)
    }

    onFocus(): void {
        this.focused = true
        if (!this.readonly) (this.$refs.input as HTMLInputElement).select()
    }

    onBlur(): void {
        this.focused = false
        this.text = String(this.value)
    }

    onKeydown(e: KeyboardEvent): void {
        if (isBlockedNumberKey(e.key, this.min)) {
            e.preventDefault()
            return
        }
        if (e.key === 'Enter') {
            e.preventDefault()
            this.submit()
        }
    }

    submit(): void {
        if (this.disabled || this.readonly || this.error) return
        this.emitValue(this.parsed)
    }

    spin(direction: 1 | -1): void {
        const base = Number.isNaN(this.parsed) ? this.value : this.parsed
        const next = stepNumber(base, direction, this.step, this.spinnerFactor, this.dec, this.min, this.max)
        this.text = String(next)
        this.emitValue(next)
    }

    reset(): void {
        if (this.defaultValue === null) return
        this.text = String(this.defaultValue)
        this.emitValue(this.defaultValue)
    }

    emitValue(value: number): void {
        this.$emit('submit', { name: this.name, value: roundTo(value, Math.max(this.dec, 6)) })
    }
}
</script>

<style scoped>
.ss-field {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.ss-field__label {
    font: 400 12px/1.3 var(--ss-font);
    color: var(--ss-text);
}
.ss-field__row {
    display: flex;
    gap: 6px;
    min-width: 0;
}
.ss-field__box {
    position: relative;
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
    height: var(--ss-control);
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    transition: box-shadow 0.15s ease;
}
.ss-field__box:focus-within {
    box-shadow:
        inset 0 0 0 1px var(--ss-accent),
        0 0 0 3px var(--ss-accent-soft);
}
.ss-field--error .ss-field__box {
    box-shadow: inset 0 0 0 1px var(--ss-danger);
}
.ss-field__input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0 10px;
    border: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 500 13px/1 var(--ss-font);
    font-variant-numeric: tabular-nums;
    outline: none;
}
.ss-field__unit {
    padding-right: 10px;
    color: var(--ss-text-faint);
    font-size: 12px;
    white-space: nowrap;
}
.ss-field__reset {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    margin-right: 4px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
}
@media (hover: hover) {
    .ss-field__reset:hover {
        background: var(--ss-ink-2);
    }
}
.ss-field__spin {
    display: flex;
    gap: 4px;
}
.ss-field__error {
    color: var(--ss-danger-text);
    font-size: 11.5px;
}
.ss-field--disabled {
    opacity: 0.45;
}
</style>
