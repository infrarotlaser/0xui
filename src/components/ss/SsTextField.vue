<template>
    <label class="ss-field" :class="{ 'ss-field--error': !!error, 'ss-field--disabled': disabled }">
        <span v-if="label" class="ss-field__label">{{ label }}</span>
        <span class="ss-field__box">
            <input
                ref="input"
                class="ss-field__input"
                :class="{ 'ss-field__input--mono': mono }"
                :type="type"
                :value="value"
                :placeholder="placeholder"
                :inputmode="inputmode || (type === 'number' ? 'numeric' : null)"
                :min="min"
                :step="step"
                :disabled="disabled"
                :aria-invalid="error ? 'true' : null"
                :aria-describedby="error || hint ? msgId : null"
                spellcheck="false"
                autocomplete="off"
                @input="$emit('input', $event.target.value)"
                @keydown.enter="$emit('enter', $event)"
                @blur="$emit('blur', $event)" />
            <span v-if="$slots.append" class="ss-field__append"><slot name="append" /></span>
        </span>
        <span v-if="error || hint" :id="msgId" class="ss-field__msg" :role="error ? 'alert' : null">
            {{ error || hint }}
        </span>
    </label>
</template>

<script lang="ts">
/**
 * A labeled text input with an inline error or hint line and an `append`
 * slot (e.g. stepper buttons). v-model is the raw string; `enter` fires on
 * Enter. Call `focus(true)` to focus and select the text.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

let uid = 0

@Component
export default class SsTextField extends Vue {
    @Prop({ type: [String, Number], default: '' }) declare readonly value: string | number
    @Prop({ type: String, default: '' }) declare readonly label: string
    @Prop({ type: String, default: 'text' }) declare readonly type: 'text' | 'number'
    @Prop({ type: String, default: '' }) declare readonly error: string
    @Prop({ type: String, default: '' }) declare readonly hint: string
    @Prop({ type: String, default: '' }) declare readonly placeholder: string
    @Prop({ type: String, default: null }) declare readonly inputmode: string | null
    @Prop({ type: Number, default: null }) declare readonly min: number | null
    @Prop({ type: Number, default: null }) declare readonly step: number | null
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: Boolean, default: false }) declare readonly mono: boolean

    msgId = `ss-field-${++uid}`

    focus(select = false): void {
        const input = this.$refs.input as HTMLInputElement | undefined
        input?.focus({ preventScroll: true })
        if (select) input?.select()
    }
}
</script>

<style scoped>
.ss-field {
    display: grid;
    gap: 6px;
    min-width: 0;
    font-family: var(--ss-font);
}
.ss-field__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
.ss-field__box {
    display: flex;
    min-width: 0;
    align-items: center;
    min-height: var(--ss-control);
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    transition: box-shadow 0.15s ease;
}
.ss-field__box:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.ss-field--error .ss-field__box {
    box-shadow: inset 0 0 0 1.5px var(--ss-danger);
}
.ss-field--disabled {
    opacity: 0.5;
}
.ss-field__input {
    flex: 1;
    width: 100%;
    min-width: 0;
    height: var(--ss-control);
    padding: 0 12px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 400 13.5px var(--ss-font);
    font-variant-numeric: tabular-nums;
    -moz-appearance: textfield;
}
.ss-field__input--mono {
    font-family: var(--ss-mono);
    font-size: 12.5px;
}
.ss-field__input::-webkit-outer-spin-button,
.ss-field__input::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
}
.ss-field__input::placeholder {
    color: var(--ss-text-faint);
}
.ss-field__append {
    display: flex;
    align-items: center;
    gap: 2px;
    padding-right: 4px;
}
.ss-field__msg {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    line-height: 1.4;
}
.ss-field--error .ss-field__msg {
    color: var(--ss-danger-text);
}
</style>
