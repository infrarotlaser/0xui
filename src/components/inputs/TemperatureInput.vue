<template>
    <div class="tin">
        <form class="tin__field" @submit.prevent="setTemps">
            <input
                v-model.number="value"
                class="tin__input"
                type="number"
                inputmode="numeric"
                :style="{ width: `${inputDigits + 1}ch` }"
                :aria-label="$t('Ss.Temps.TargetOf', { name: label || name })"
                @blur="value = target"
                @focus="$event.target.select()" />
            <span class="tin__unit" aria-hidden="true">°C</span>
        </form>
        <ss-menu v-if="presets.length" :items="presetItems" :label="$t('Ss.Temps.TargetPresets')" :width="150">
            <template #activator="{ on, attrs, open }">
                <ss-button
                    variant="ghost"
                    size="sm"
                    icon-only
                    :icon="icons.ChevronDown"
                    :label="$t('Ss.Temps.TargetPresets')"
                    :active="open"
                    :disabled="['printing', 'paused'].includes(printer_state)"
                    tabindex="-1"
                    class="tin__menu"
                    v-bind="attrs"
                    v-on="on" />
            </template>
        </ss-menu>
        <span v-else class="tin__menu" aria-hidden="true" />
    </div>
</template>

<script lang="ts">
/**
 * A heater's or temperature fan's target (Mainsail TemperatureInput): type
 * and press Enter to send `COMMAND ATTR=name TARGET=n`; outside min/max a
 * toast explains and the field resets (0 is always allowed); leaving the
 * field resets it. The arrow lists 0 °C and the presets for this heater
 * (disabled while printing or paused).
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { ChevronDown, Flame, Snowflake } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import { GuiPresetsHeaterPreset } from '@/store/gui/presets/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { SsButton, SsMenu } })
export default class TemperatureInput extends Mixins(BaseMixin, ControlMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Number, required: true, default: 0 }) declare readonly target: number
    @Prop({ type: Number, required: true }) declare readonly min_temp: number
    @Prop({ type: Number, required: true }) declare readonly max_temp: number
    @Prop({ type: String, required: true }) declare readonly command: string
    @Prop({ type: String, required: true }) declare readonly attributeName: string
    @Prop({ type: Array, default: () => [] }) declare readonly presets: GuiPresetsHeaterPreset[]
    @Prop({ type: Number, default: 3 }) declare readonly inputDigits: number
    /** Display name for the accessible label (defaults to `name`). */
    @Prop({ type: String, default: '' }) declare readonly label: string

    icons = { ChevronDown }

    value: number | string = 0

    get presetItems(): SsMenuItem[] {
        return this.presets.map((preset) => ({
            label: `${preset.value}°C`,
            icon: preset.value === 0 ? Snowflake : Flame,
            action: () => this.doSend(`${this.command} ${this.attributeName}=${this.name} TARGET=${preset.value}`),
        }))
    }

    @Watch('target')
    targetChanged(newVal: number): void {
        this.value = newVal
    }

    mounted(): void {
        this.value = this.target
    }

    normalizeValue(raw: number | string | null): number {
        if (typeof raw === 'string') raw = parseFloat(raw)
        if (raw === null || isNaN(raw)) return 0
        return raw
    }

    setTemps(): void {
        const temp = this.normalizeValue(this.value)
        if (temp > this.max_temp) {
            this.value = this.target
            this.$toast.error(
                this.$t('Panels.TemperaturePanel.TempTooHigh', { name: this.name, max: this.max_temp }).toString()
            )
            return
        }

        if (temp < this.min_temp && temp !== 0) {
            this.value = this.target
            this.$toast.error(
                this.$t('Panels.TemperaturePanel.TempTooLow', { name: this.name, min: this.min_temp }).toString()
            )
            return
        }

        // don't send a command if the temperature is unchanged
        if (this.target === temp) return

        this.doSend(`${this.command} ${this.attributeName}=${this.name} TARGET=${temp}`)
    }
}
</script>

<style scoped>
.tin {
    display: flex;
    align-items: center;
    gap: 2px;
}
.tin__field {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 30px;
    padding: 0 8px;
    border-radius: var(--ss-r-sm);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    transition: box-shadow 0.15s ease;
}
.tin__field:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.tin__input {
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 600 13px var(--ss-font);
    font-variant-numeric: tabular-nums;
    text-align: right;
    -moz-appearance: textfield;
}
.tin__input::-webkit-outer-spin-button,
.tin__input::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
}
.tin__unit {
    color: var(--ss-text-faint);
    font-size: 12px;
}
.tin__menu {
    flex: none;
}
span.tin__menu {
    width: 28px;
}
</style>
