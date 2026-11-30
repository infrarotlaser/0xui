<template>
    <div class="frow" :data-pwm="controllable && pwm ? '' : null">
        <button
            v-if="type === 'led'"
            type="button"
            class="frow__icon frow__icon--btn"
            :aria-label="
                target > 0 ? $t('Ss.Misc.TurnOff', { name: displayName }) : $t('Ss.Misc.TurnOn', { name: displayName })
            "
            :title="
                target > 0 ? $t('Ss.Misc.TurnOff', { name: displayName }) : $t('Ss.Misc.TurnOn', { name: displayName })
            "
            @click="target > 0 ? ledOff() : ledOn()">
            <ss-icon :icon="target > 0 ? icons.Lightbulb : icons.LightbulbOff" :size="16" />
        </button>
        <span v-else class="frow__icon" :class="{ 'frow__icon--spin': fanSpinning }" :style="fanStyle">
            <ss-icon :icon="type.includes('fan') ? icons.Fan : icons.Zap" :size="16" />
        </span>

        <span class="frow__name">
            {{ displayName }}
            <small v-if="rpm !== null && rpm !== false" class="frow__rpm" :data-stalled="rpmStalled ? '' : null">
                {{ Math.round(Number(rpm) || 0) }} RPM
            </small>
        </span>

        <span v-if="!controllable" class="frow__value">{{ Math.round(value * 100) }} %</span>
        <ss-toggle
            v-else-if="!pwm"
            :value="!!value"
            :label="displayName"
            class="frow__value"
            @input="switchOutputPin" />
        <form v-else class="frow__field" :data-error="errors.length ? '' : null" @submit.prevent="submitInput">
            <input
                v-model.number="inputValue"
                class="frow__input"
                type="number"
                inputmode="numeric"
                :aria-label="displayName"
                :aria-invalid="errors.length ? 'true' : null"
                @blur="inputValue = Math.round(sliderValue * 100)"
                @focus="$event.target.select()"
                @keydown="checkInvalidChars" />
            <span class="frow__unit">%</span>
        </form>

        <p v-if="controllable && pwm && errors.length" class="frow__error" role="alert">{{ errors[0] }}</p>

        <div v-if="!controllable" class="frow__ctl">
            <ss-meter :value="value" :label="displayName" />
        </div>
        <div v-else-if="pwm" class="frow__ctl" @pointerdown="resetLockTimer">
            <ss-button
                v-if="lockAvailable"
                variant="ghost"
                size="sm"
                icon-only
                :icon="isLocked ? icons.Lock : icons.LockOpen"
                :label="isLocked ? $t('Ss.Unlock') : $t('Ss.Lock')"
                :class="{ 'frow__lock--on': isLocked }"
                @click="isLocked = !isLocked" />
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.Minus"
                :label="$t('Ss.Decrease', { label: displayName })"
                :disabled="isLocked || sliderValue <= min"
                @click="decrement" />
            <ss-slider
                v-model="sliderValue"
                class="frow__slider"
                :min="0"
                :max="1"
                :step="0.01"
                :warn="sliderValue < off_below && sliderValue > 0"
                :disabled="isLocked"
                :label="displayName"
                @change="changeSliderValue" />
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.Plus"
                :label="$t('Ss.Increase', { label: displayName })"
                :disabled="isLocked || sliderValue >= 1"
                @click="increment" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * One fan, output pin or single-channel LED (Mainsail MiscellaneousSlider):
 * a read-only meter, an on/off switch for non-PWM pins, or a percent field and
 * slider with off_below snapping. Sends M106 (part fan), SET_FAN_SPEED
 * (fan_generic), SET_PIN (pins) or SET_LED (single-channel LEDs) exactly like
 * upstream, debounced 500 ms while dragging, with the touch slider lock.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import { Fan, Lightbulb, LightbulbOff, Lock, LockOpen, Minus, Plus, Zap } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SliderLockMixin from '@/components/panels/Miscellaneous/sliderLock'
import { convertName } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsButton, SsIcon, SsMeter, SsSlider, SsToggle } })
export default class MiscellaneousSlider extends Mixins(BaseMixin, SliderLockMixin) {
    @Prop({ type: Number, required: true }) declare readonly target: number
    @Prop({ type: Number, default: 1 }) declare readonly max: number
    @Prop({ type: String, default: '' }) declare readonly name: string
    @Prop({ type: String, default: '' }) declare readonly type: string
    @Prop({ type: Boolean, default: false }) declare readonly controllable: boolean
    @Prop({ type: Boolean, default: false }) declare readonly pwm: boolean
    @Prop({ type: [Number, Boolean], default: false }) declare readonly rpm: number | boolean | null
    @Prop({ type: Number, default: 1 }) declare readonly multi: number
    @Prop({ type: Number, default: 0 }) declare readonly off_below: number
    @Prop({ type: String, default: '' }) declare readonly colorOrder: string

    icons = { Fan, Lightbulb, LightbulbOff, Lock, LockOpen, Minus, Plus, Zap }

    min = 0
    inputValue: number | string = 0
    sliderValue = 0

    get displayName(): string {
        return convertName(this.name)
    }

    get value(): number {
        return Math.round((this.target / this.max) * 100) / 100
    }

    get errors(): string[] {
        const errors: string[] = []
        const input = Number(this.inputValue) / 100
        if (this.inputValue.toString() === '') errors.push(this.$t('App.NumberInput.NoEmptyAllowedError').toString())
        if (input < this.min)
            errors.push(this.$t('App.NumberInput.GreaterOrEqualError', { min: this.min * 100 }).toString())
        // Upstream accepted more than 100 % and sent e.g. VALUE=1.50
        if (input > 1) errors.push(this.$t('App.NumberInput.MustBeBetweenError', { min: 0, max: 100 }).toString())
        return errors
    }

    get disableFanAnimation(): boolean {
        return this.$store.state.gui.uiSettings.disableFanAnimation ?? false
    }

    get fanSpinning(): boolean {
        return this.type.includes('fan') && !this.disableFanAnimation && this.value >= this.off_below && this.value > 0
    }

    /** The fan icon turns faster the faster the fan runs. */
    get fanStyle(): Record<string, string> {
        if (!this.fanSpinning) return {}
        return { '--spin': `${(1.6 - this.value * 1.2).toFixed(2)}s` }
    }

    get rpmStalled(): boolean {
        return this.rpm === 0 && this.value > 0
    }

    get ledChannelName(): string {
        if (this.colorOrder === 'R') return 'RED'
        if (this.colorOrder === 'G') return 'GREEN'
        if (this.colorOrder === 'B') return 'BLUE'
        return 'WHITE'
    }

    @Watch('value')
    valueChanged(newVal: number): void {
        this.sliderValue = newVal
    }

    @Watch('sliderValue', { immediate: true })
    sliderValueChanged(newVal: number): void {
        this.inputValue = Math.round(newVal * 100)
    }

    mounted(): void {
        this.sliderValue = this.value
    }

    @Debounce(500)
    changeSliderValue(): void {
        if (this.value === this.sliderValue) return
        // Snap to 0 when dragged below off_below from above, to off_below when dragged up from 0
        if (this.sliderValue < this.value && this.sliderValue < this.off_below) {
            this.sliderValue = 0
        } else if (this.sliderValue > this.value && this.sliderValue < this.off_below) {
            this.sliderValue = this.off_below
        }

        this.sendCmd(this.sliderValue)
    }

    sendCmd(newVal: number): void {
        if (this.value === newVal) return
        if (newVal < this.min) newVal = 0
        newVal = newVal * this.multi

        let gcode = `SET_PIN PIN=${this.name} VALUE=${newVal.toFixed(2)}`
        if (this.type === 'fan') gcode = `M106 S${newVal.toFixed(0)}`
        if (this.type === 'fan_generic') gcode = `SET_FAN_SPEED FAN=${this.name} SPEED=${newVal}`
        if (this.type === 'led')
            gcode = `SET_LED LED=${this.name} ${this.ledChannelName}=${newVal.toFixed(2)} SYNC=0 TRANSMIT=1`

        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
        this.startLockTimer()
    }

    ledOff(): void {
        this.sendCmd(0)
    }

    ledOn(): void {
        this.sendCmd(1)
    }

    switchOutputPin(): void {
        const newVal = this.value ? 0 : 1
        const gcode = `SET_PIN PIN=${this.name} VALUE=${(newVal * this.multi).toFixed(2)}`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    decrement(): void {
        let newVal = this.value > 0 ? Math.round((this.value - 0.01) * 100) / 100 : 0
        if (this.value < this.off_below) newVal = 0
        this.sendCmd(newVal)
    }

    increment(): void {
        let newVal = this.value < 1.0 ? Math.round((this.value + 0.01) * 100) / 100 : 1.0
        if (this.value < this.off_below) newVal = this.off_below
        this.sendCmd(newVal)
    }

    checkInvalidChars(event: KeyboardEvent): void {
        if (['e', 'E', '+', '-'].includes(event.key)) event.preventDefault()
    }

    submitInput(): void {
        if (this.errors.length > 0) return
        let newVal = Number(this.inputValue) / 100
        if (this.value === 0 && newVal < this.off_below) {
            newVal = this.off_below
        } else if (this.value >= this.off_below && newVal < this.off_below) {
            newVal = 0
        }
        this.sendCmd(newVal)
    }
}
</script>

<style scoped src="@/components/panels/Miscellaneous/rows.css"></style>
