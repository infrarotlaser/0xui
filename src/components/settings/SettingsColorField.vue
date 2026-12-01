<template>
    <ss-popover :width="252" align="end" :label="label" sheet="auto">
        <template #activator="{ on, attrs }">
            <button
                type="button"
                class="scf__swatch"
                :style="{ background: value }"
                :aria-label="`${label}: ${value}`"
                :title="value"
                v-bind="attrs"
                v-on="on" />
        </template>
        <div class="scf">
            <ss-color-wheel :value="wheelValue" :size="204" :label="label" @input="hex = $event" @change="emitColor" />
            <ss-text-field
                v-model="hex"
                mono
                :label="$t('Ss.Settings.HexColor')"
                :error="hexError"
                @enter="submitHex"
                @blur="submitHex" />
        </div>
    </ss-popover>
</template>

<script lang="ts">
/**
 * A color setting (replaces the v-menu + v-color-picker pairs): a swatch
 * opens a popover with the kit wheel and a hex field, so dark colors (e.g.
 * the thumbnail background) stay possible. Emits `input` with a #rrggbb
 * color when the wheel is released or a valid hex is entered.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsColorWheel from '@/components/ss/SsColorWheel.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

const HEX = /^#?([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})$/i

@Component({ components: { SsColorWheel, SsPopover, SsTextField } })
export default class SettingsColorField extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly value: string
    @Prop({ type: String, default: '' }) declare readonly label: string

    hex = ''

    get wheelValue(): string {
        return HEX.test(this.value) ? this.normalize(this.value) : '#ffffff'
    }

    get hexError(): string {
        return this.hex && !HEX.test(this.hex.trim()) ? this.$t('Ss.Settings.InvalidHex').toString() : ''
    }

    @Watch('value', { immediate: true })
    onValue(newVal: string): void {
        this.hex = newVal
    }

    normalize(color: string): string {
        let c = color.trim().replace(/^#/, '')
        if (c.length === 3) c = c.replace(/(.)/g, '$1$1')
        if (c.length === 8) c = c.slice(0, 6)
        return `#${c.toLowerCase()}`
    }

    emitColor(color: string): void {
        this.hex = color
        this.$emit('input', color)
    }

    submitHex(): void {
        const v = this.hex.trim()
        if (!HEX.test(v)) return
        const color = this.normalize(v)
        if (color !== this.normalize(this.value || '#000')) this.$emit('input', color)
    }
}
</script>

<style scoped>
.scf {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 12px;
}
.scf :deep(.ss-field) {
    width: 100%;
}
.scf__swatch {
    width: 44px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-sm);
    box-shadow:
        inset 0 0 0 1px rgba(255, 255, 255, 0.14),
        0 1px 2px rgba(0, 0, 0, 0.35);
    cursor: pointer;
}
.scf__swatch:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
</style>
