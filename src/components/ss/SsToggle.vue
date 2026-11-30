<template>
    <button
        type="button"
        role="switch"
        class="ss-toggle"
        :aria-checked="String(value)"
        :aria-label="label"
        :disabled="disabled"
        @click="toggle">
        <span class="ss-toggle__knob" />
    </button>
</template>

<script lang="ts">
/** An on/off switch; the knob travels on a snappy spring. v-model: `value` / `input`. */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class SsToggle extends Vue {
    @Prop({ type: Boolean, required: true }) declare readonly value: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: String, default: null }) declare readonly label: string | null

    toggle(): void {
        if (this.disabled) return
        this.$emit('input', !this.value)
        this.$emit('change', !this.value)
    }
}
</script>

<style scoped>
.ss-toggle {
    position: relative;
    width: 36px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 11px;
    background: var(--ss-ink-5);
    cursor: pointer;
    flex: none;
    transition: background-color 0.2s ease;
}
.ss-toggle[aria-checked='true'] {
    background: var(--ss-accent);
}
.ss-toggle__knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-toggle[aria-checked='true'] .ss-toggle__knob {
    transform: translateX(14px);
}
.ss-toggle:disabled {
    opacity: 0.4;
    cursor: default;
}
.ss-toggle:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
@media (pointer: coarse) {
    .ss-toggle {
        width: 44px;
        height: 26px;
        border-radius: 13px;
    }
    .ss-toggle__knob {
        width: 22px;
        height: 22px;
    }
    .ss-toggle[aria-checked='true'] .ss-toggle__knob {
        transform: translateX(18px);
    }
}
</style>
