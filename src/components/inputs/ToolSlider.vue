<template>
    <div class="tsl" :data-locked="isLocked ? '' : null">
        <div class="tsl__head">
            <ss-icon v-if="icon" :icon="icon" :size="16" class="tsl__icon" />
            <span class="tsl__label">{{ label }}</span>
            <ss-button
                v-if="value !== defaultValue"
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.RotateCcw"
                :label="$t('Ss.Reset')"
                :disabled="isLocked"
                @click="resetSlider" />
            <span class="tsl__spacer" />
            <form
                v-if="hasInputField"
                class="tsl__field"
                :data-error="errors.length ? '' : null"
                @submit.prevent="submitInput">
                <input
                    v-model.number="numInput"
                    class="tsl__input"
                    type="number"
                    inputmode="numeric"
                    :aria-label="label"
                    :aria-invalid="errors.length ? 'true' : null"
                    :disabled="isLocked"
                    @blur="numInput = value"
                    @focus="$event.target.select()"
                    @keydown="checkInvalidChars" />
                <span class="tsl__unit">{{ unit }}</span>
            </form>
            <span v-else class="tsl__value">{{ value }} {{ unit }}</span>
        </div>
        <p v-if="errors.length" class="tsl__error" role="alert">{{ errors[0] }}</p>
        <div class="tsl__row" @pointerdown="resetLockTimer">
            <ss-button
                v-if="lockSliders && isTouchDevice"
                variant="ghost"
                size="sm"
                icon-only
                :icon="isLocked ? icons.Lock : icons.LockOpen"
                :label="isLocked ? $t('Ss.Unlock') : $t('Ss.Lock')"
                :class="{ 'tsl__lock--on': isLocked }"
                @click="isLocked = !isLocked" />
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.Minus"
                :label="$t('Ss.Decrease', { label })"
                :disabled="isLocked || value <= min"
                @click="decrement" />
            <ss-slider
                v-model="value"
                class="tsl__slider"
                :min="min"
                :max="processedMax"
                :step="1"
                :warn="max < value"
                :disabled="isLocked"
                :label="label"
                @change="changeSlider" />
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.Plus"
                :label="$t('Ss.Increase', { label })"
                :disabled="isLocked || (value >= max && !dynamicRange)"
                @click="increment" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A factor slider that sends `COMMAND ATTRvalue` (Mainsail ToolSlider): used
 * for speed factor (M220 S…) and extrusion factor (M221 S…). Keeps upstream's
 * dynamic range (the track grows past `max`), the typed input with the same
 * validation messages, reset to `defaultValue`, and the touch lock with its
 * auto-relock delay.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import { TranslateResult } from 'vue-i18n'
import { Lock, LockOpen, Minus, Plus, RotateCcw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSlider from '@/components/ss/SsSlider.vue'

@Component({ components: { SsButton, SsIcon, SsSlider } })
export default class ToolSlider extends Mixins(BaseMixin) {
    @Prop({ type: Number, required: true }) declare readonly target: number
    @Prop({ type: String, required: true }) declare readonly command: string
    @Prop({ type: String, default: '' }) declare readonly attributeName: string
    @Prop({ default: '' }) declare readonly label: string | TranslateResult
    @Prop({ type: [Array, String], default: null }) declare readonly icon: SsIconSource | null
    @Prop({ type: String, default: '%' }) declare readonly unit: string
    @Prop({ type: Number, default: 1 }) declare readonly attributeScale: number
    @Prop({ type: Number, default: 0 }) declare readonly min: number
    @Prop({ type: Number, default: 100 }) declare readonly max: number
    @Prop({ type: Boolean, required: false, default: false }) declare readonly hasInputField: boolean
    @Prop({ type: Boolean, default: false }) declare readonly dynamicRange: boolean
    @Prop({ type: Number, default: 100 }) declare readonly defaultValue: number
    @Prop({ type: Number, default: 100 }) declare readonly step: number
    @Prop({ type: Number, default: 1 }) declare readonly multi: number

    icons = { Lock, LockOpen, Minus, Plus, RotateCcw }

    timeout: ReturnType<typeof setTimeout> | null = null
    isLocked = false
    value = 0
    numInput: number | string = 0
    processedMax = 100
    dynamicStep = 50

    get lockSliders(): boolean {
        return this.$store.state.gui.uiSettings.lockSlidersOnTouchDevices
    }

    get lockSlidersDelay(): number {
        return this.$store.state.gui.uiSettings.lockSlidersDelay
    }

    get errors(): string[] {
        const errors: string[] = []
        const n = Number(this.numInput)
        if (this.numInput === '') errors.push(this.$t('App.NumberInput.NoEmptyAllowedError').toString())
        if (n < this.min) errors.push(this.$t('App.NumberInput.GreaterOrEqualError', { min: this.min }).toString())
        if ((!this.dynamicRange && n > this.max) || n < this.min)
            errors.push(this.$t('App.NumberInput.MustBeBetweenError', { min: this.min, max: this.max }).toString())
        return errors
    }

    @Watch('lockSliders', { immediate: true })
    lockSlidersChanged(): void {
        this.isLocked = this.lockSliders && this.isTouchDevice
    }

    @Watch('value', { immediate: true })
    valueChanged(newVal: number): void {
        this.numInput = newVal
    }

    @Watch('target', { immediate: true })
    targetChanged(newVal: number): void {
        this.value = Math.round(newVal * this.multi)
        this.growRange()
    }

    @Watch('max', { immediate: true })
    maxChanged(newVal: number): void {
        this.processedMax = newVal > this.value ? newVal : Math.ceil(this.value / this.dynamicStep) * this.dynamicStep
    }

    created(): void {
        this.value = this.target * this.multi
        this.numInput = this.value
        this.dynamicStep = Math.floor(this.max / 2)
        if (this.value >= this.processedMax) {
            this.processedMax = (Math.ceil(this.value / this.dynamicStep) + 1) * this.dynamicStep
        }
    }

    beforeDestroy(): void {
        this.resetLockTimer()
    }

    /** With a dynamic range the track extends once the value reaches its end. */
    growRange(): void {
        if (!this.dynamicRange) return
        if (this.value >= this.processedMax) this.processedMax = this.value + this.dynamicStep
    }

    startLockTimer(): void {
        const t = this.lockSlidersDelay
        if (!this.isTouchDevice || !this.lockSliders || t <= 0) return
        this.resetLockTimer()
        this.timeout = setTimeout(() => (this.isLocked = true), t * 1000)
    }

    resetLockTimer(): void {
        if (this.timeout) clearTimeout(this.timeout)
        this.timeout = null
    }

    @Debounce(250)
    changeSlider(): void {
        this.sendCmd()
        this.growRange()
    }

    checkInvalidChars(event: KeyboardEvent): void {
        const invalid = this.min >= 0 ? ['e', 'E', '+', '-'] : ['e', 'E', '+']
        if (invalid.includes(event.key)) event.preventDefault()
    }

    submitInput(): void {
        if (this.errors.length > 0) return
        const n = Number(this.numInput)
        this.value = !this.dynamicRange && n > this.max ? this.max : n
        this.growRange()
        this.sendCmd()
    }

    resetSlider(): void {
        this.value = this.defaultValue
        this.numInput = this.defaultValue
        this.processedMax = this.max
        if (this.value >= this.processedMax) {
            this.processedMax = (Math.ceil(this.value / this.dynamicStep) + 1) * this.dynamicStep
        }
        this.sendCmd()
    }

    decrement(): void {
        this.value = this.value > this.min ? Math.round(this.value - this.step) : this.min
        this.sendCmd()
    }

    increment(): void {
        this.value =
            this.value < this.processedMax || this.dynamicRange ? Math.round(this.value + this.step) : this.processedMax
        this.growRange()
        this.sendCmd()
    }

    sendCmd(): void {
        const val = (Math.max(1, this.value) * this.attributeScale).toFixed(0)
        const gcode = `${this.command} ${this.attributeName}${val}`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
        this.startLockTimer()
    }
}
</script>

<style scoped>
.tsl {
    display: grid;
    gap: 4px;
    font-family: var(--ss-font);
}
.tsl__head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
}
.tsl__icon {
    color: var(--ss-icon);
}
.tsl__label {
    color: var(--ss-text);
    font-size: 12.5px;
    font-weight: 500;
}
.tsl__spacer {
    flex: 1;
}
.tsl__value {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.tsl__field {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 30px;
    padding: 0 8px;
    border-radius: var(--ss-r-sm);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.tsl__field:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.tsl__field[data-error] {
    box-shadow: inset 0 0 0 1.5px var(--ss-danger);
}
.tsl__input {
    width: 4ch;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 600 13px var(--ss-font);
    font-variant-numeric: tabular-nums;
    text-align: right;
    -moz-appearance: textfield;
}
.tsl__input::-webkit-outer-spin-button,
.tsl__input::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
}
.tsl__unit {
    color: var(--ss-text-faint);
    font-size: 12px;
}
.tsl__error {
    margin: 0;
    color: var(--ss-danger-text);
    font-size: 11.5px;
    text-align: right;
}
.tsl__row {
    display: flex;
    align-items: center;
    gap: 4px;
}
.tsl__slider {
    flex: 1;
    min-width: 0;
}
.tsl__lock--on :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.tsl[data-locked] .tsl__slider {
    opacity: 0.45;
}
</style>
