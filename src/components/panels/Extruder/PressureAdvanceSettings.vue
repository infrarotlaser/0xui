<template>
    <div class="pa">
        <ss-number-field
            :label="$t('Panels.ExtruderControlPanel.PressureAdvanceSettings.Advance')"
            name="ADVANCE"
            :value="pressureAdvance"
            :default-value="defaultPressureAdvance"
            :output-error-msg="true"
            :has-spinner="true"
            :min="0"
            :max="null"
            :step="0.001"
            :dec="3"
            unit="s"
            @submit="sendCmd" />
        <ss-number-field
            :label="$t('Panels.ExtruderControlPanel.PressureAdvanceSettings.SmoothTime')"
            name="SMOOTH_TIME"
            :value="smoothTime"
            :default-value="defaultSmoothTime"
            :output-error-msg="true"
            :has-spinner="true"
            :spinner-factor="10"
            :min="0"
            :max="0.2"
            :step="0.001"
            :dec="3"
            unit="s"
            @submit="sendCmd" />
    </div>
</template>

<script lang="ts">
/**
 * Pressure advance and smooth time of one extruder or extruder_stepper
 * (Mainsail PressureAdvanceSettings): SET_PRESSURE_ADVANCE EXTRUDER=… ADVANCE=…
 * or SMOOTH_TIME=…, debounced 500 ms per field (upstream shared one debounce,
 * so a second field changed within 500 ms swallowed the first).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import { keyedDebounce } from '@/components/panels/Extruder/keyedDebounce'

const PRECISION = 1000
const DEFAULT_SMOOTH_TIME = 0.04

@Component({ components: { SsNumberField } })
export default class PressureAdvanceSettings extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly extruder: string

    debouncedSend = keyedDebounce<{ extruder: string; name: string; value: number }>(
        (_key, { extruder, name, value }) => this.send(extruder, name, value),
        500
    )

    get extruderObject(): Record<string, number> | undefined {
        return this.$store.state.printer?.[this.extruder] ?? undefined
    }

    get extruderSettings(): Record<string, number> | undefined {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        return settings[this.extruder] ?? undefined
    }

    get pressureAdvance(): number {
        return this.roundToThreeDecimals(this.extruderObject?.pressure_advance ?? 0)
    }

    get smoothTime(): number {
        return this.roundToThreeDecimals(this.extruderObject?.smooth_time ?? DEFAULT_SMOOTH_TIME)
    }

    get defaultPressureAdvance(): number {
        return this.roundToThreeDecimals(this.extruderSettings?.pressure_advance ?? 0)
    }

    get defaultSmoothTime(): number {
        return this.roundToThreeDecimals(
            this.extruderSettings?.pressure_advance_smooth_time ??
                this.extruderSettings?.smooth_time ??
                DEFAULT_SMOOTH_TIME
        )
    }

    beforeDestroy(): void {
        this.debouncedSend.cancel()
    }

    roundToThreeDecimals(value: number): number {
        return Math.floor(value * PRECISION) / PRECISION
    }

    sendCmd(params: { name: string; value: number }): void {
        // The extruder is captured now, so switching extruders within 500 ms can't redirect the command
        this.debouncedSend(`${this.extruder}|${params.name}`, {
            extruder: this.extruder,
            name: params.name,
            value: params.value,
        })
    }

    send(extruderName: string, name: string, value: number): void {
        const extruder = extruderName.startsWith('extruder_stepper ')
            ? extruderName.substring('extruder_stepper '.length)
            : extruderName
        const gcode = `SET_PRESSURE_ADVANCE EXTRUDER=${extruder} ${name}=${value}`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.pa {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}
@container (max-width: 350px) {
    .pa {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
