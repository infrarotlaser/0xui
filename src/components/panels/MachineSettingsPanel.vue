<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :icon="icons.Gauge"
        :title="$t('Panels.MachineSettingsPanel.Headline')"
        collapsible
        card-class="machine-settings-panel">
        <div class="ms">
            <ss-number-field
                :label="$t('Panels.MachineSettingsPanel.MotionSettings.Velocity')"
                name="VELOCITY"
                :value="velocity"
                :default-value="defaultVelocity"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="5"
                :step="1"
                :min="1"
                :max="null"
                :dec="0"
                unit="mm/s"
                @submit="sendCmd" />
            <ss-number-field
                :label="$t('Panels.MachineSettingsPanel.MotionSettings.SquareCornerVelocity')"
                name="SQUARE_CORNER_VELOCITY"
                :value="squareCornerVelocity"
                :default-value="defaultSquareCornerVelocity"
                :output-error-msg="true"
                :has-spinner="true"
                :step="0.1"
                :min="0.1"
                :max="null"
                :dec="1"
                unit="mm/s"
                @submit="sendCmd" />
            <ss-number-field
                :label="$t('Panels.MachineSettingsPanel.MotionSettings.Acceleration')"
                name="ACCEL"
                :value="accel"
                :default-value="defaultAccel"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="100"
                :step="1"
                :min="1"
                :max="null"
                :dec="0"
                unit="mm/s²"
                @submit="sendCmd" />
            <ss-number-field
                v-if="minimumCruiseRatio === null"
                :label="$t('Panels.MachineSettingsPanel.MotionSettings.MaxAccelToDecel')"
                name="ACCEL_TO_DECEL"
                :value="accelToDecel"
                :default-value="defaultAccelToDecel"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="100"
                :step="1"
                :min="1"
                :max="null"
                :dec="0"
                unit="mm/s²"
                @submit="sendCmd" />
            <ss-number-field
                v-else
                :label="$t('Panels.MachineSettingsPanel.MotionSettings.MinimumCruiseRatio')"
                name="MINIMUM_CRUISE_RATIO"
                :value="minimumCruiseRatio"
                :default-value="defaultMinimumCruiseRatio"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="5"
                :step="1"
                :min="0"
                :max="99"
                :dec="0"
                unit="%"
                @submit="sendCruiseRatioCmd" />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Live velocity limits (Mainsail MachineSettingsPanel): velocity, square
 * corner velocity, acceleration and either max accel to decel or minimum
 * cruise ratio, each sent as SET_VELOCITY_LIMIT. Defaults come from
 * printer.cfg. Each field is debounced on its own (upstream shared one
 * debounce, so a quick second edit dropped the first).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Gauge } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

const DEBOUNCE_MS = 500

@Component({ components: { SsNumberField, SsPanel } })
export default class MachineSettingsPanel extends Mixins(BaseMixin) {
    icons = { Gauge }

    timers: Record<string, ReturnType<typeof setTimeout>> = {}

    get toolhead() {
        return this.$store.state.printer?.toolhead ?? {}
    }

    get configPrinter() {
        return this.$store.state.printer?.configfile?.settings?.printer ?? {}
    }

    get velocity(): number {
        return Math.trunc(this.toolhead.max_velocity ?? 300)
    }

    get accel(): number {
        return Math.trunc(this.toolhead.max_accel ?? 3000)
    }

    get accelToDecel(): number {
        return Math.trunc(this.toolhead.max_accel_to_decel ?? this.accel / 2)
    }

    get minimumCruiseRatio(): number | null {
        const value = this.toolhead.minimum_cruise_ratio ?? null
        if (value === null) return null
        return Math.round(value * 100)
    }

    get squareCornerVelocity(): number {
        return Math.floor((this.toolhead.square_corner_velocity ?? 8) * 10) / 10
    }

    get defaultVelocity(): number {
        return Math.trunc(this.configPrinter.max_velocity ?? 300)
    }

    get defaultAccel(): number {
        return Math.trunc(this.configPrinter.max_accel ?? 3000)
    }

    get defaultAccelToDecel(): number {
        return Math.trunc(this.configPrinter.max_accel_to_decel ?? 1500)
    }

    get defaultMinimumCruiseRatio(): number {
        return Math.round((this.configPrinter.minimum_cruise_ratio ?? 0.5) * 100)
    }

    get defaultSquareCornerVelocity(): number {
        return Math.floor((this.configPrinter.square_corner_velocity ?? 8) * 10) / 10
    }

    beforeDestroy(): void {
        Object.values(this.timers).forEach((t) => clearTimeout(t))
    }

    sendCruiseRatioCmd(params: { name: string; value: number }): void {
        this.sendCmd({ name: params.name, value: params.value / 100 })
    }

    sendCmd(params: { name: string; value: number }): void {
        clearTimeout(this.timers[params.name])
        this.timers[params.name] = setTimeout(() => {
            const gcode = `SET_VELOCITY_LIMIT ${params.name}=${params.value}`
            this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
            this.$socket.emit('printer.gcode.script', { script: gcode })
        }, DEBOUNCE_MS)
    }
}
</script>

<style scoped>
.ms {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
    gap: 14px 12px;
    padding: 4px 18px 18px;
}
</style>
