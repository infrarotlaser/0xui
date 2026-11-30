<template>
    <label class="hta">
        <span v-if="label" class="hta__label">{{ label }}</span>
        <textarea
            ref="input"
            class="hta__input"
            :value="value"
            :rows="rows"
            :placeholder="placeholder"
            @input="$emit('input', $event.target.value)" />
    </label>
</template>

<script lang="ts">
/**
 * A labeled multi-line text field for history notes and maintenance notes,
 * styled like SsTextField. v-model: `value` / `input`.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class HistoryTextarea extends Vue {
    @Prop({ type: String, default: '' }) declare readonly value: string
    @Prop({ type: String, default: '' }) declare readonly label: string
    @Prop({ type: String, default: '' }) declare readonly placeholder: string
    @Prop({ type: Number, default: 4 }) declare readonly rows: number

    focus(): void {
        ;(this.$refs.input as HTMLTextAreaElement | undefined)?.focus({ preventScroll: true })
    }
}
</script>

<style scoped>
.hta {
    display: grid;
    gap: 6px;
    min-width: 0;
    font-family: var(--ss-font);
}
.hta__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
.hta__input {
    width: 100%;
    min-height: 84px;
    padding: 10px 12px;
    border: 0;
    border-radius: var(--ss-r-md);
    outline: 0;
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    color: var(--ss-text-strong);
    font: 13.5px/1.5 var(--ss-font);
    resize: vertical;
}
.hta__input:focus {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.hta__input::placeholder {
    color: var(--ss-text-faint);
}
</style>
