<template>
    <div v-if="existsFirmwareRetraction" class="fwr">
        <ss-number-field
            :label="$t('Panels.ExtruderControlPanel.FirmwareRetractionSettings.RetractLength')"
            name="RETRACT_LENGTH"
            :value="retractLength"
            :default-value="defaultRetractLength"
            :output-error-msg="true"
            :has-spinner="true"
            :spinner-factor="10"
            :step="0.01"
            :min="0"
            :max="null"
            :dec="2"
            unit="mm"
            @submit="sendCmd" />
        <ss-number-field
            :label="$t('Panels.ExtruderControlPanel.FirmwareRetractionSettings.RetractSpeed')"
            name="RETRACT_SPEED"
            :value="retractSpeed"
            :default-value="defaultRetractSpeed"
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
            :label="$t('Panels.ExtruderControlPanel.FirmwareRetractionSettings.UnretractExtraLength')"
            name="UNRETRACT_EXTRA_LENGTH"
            :value="unretractExtraLength"
            :default-value="defaultUnretractExtraLength"
            :output-error-msg="true"
            :has-spinner="true"
            :spinner-factor="10"
            :step="0.01"
            :min="0"
            :max="null"
            :dec="2"
            unit="mm"
            @submit="sendCmd" />
        <ss-number-field
            :label="$t('Panels.ExtruderControlPanel.FirmwareRetractionSettings.UnretractSpeed')"
            name="UNRETRACT_SPEED"
            :value="unretractSpeed"
            :default-value="defaultUnretractSpeed"
            :output-error-msg="true"
            :has-spinner="true"
            :spinner-factor="5"
            :step="1"
            :min="1"
            :max="null"
            :dec="0"
            unit="mm/s"
            @submit="sendCmd" />
    </div>
</template>

<script lang="ts">
/**
 * Firmware retraction (Mainsail FirmwareRetractionSettings): SET_RETRACTION
 * with RETRACT_LENGTH, RETRACT_SPEED, UNRETRACT_EXTRA_LENGTH or
 * UNRETRACT_SPEED, debounced 500 ms per field. Reset returns to the
 * printer.cfg values.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import { keyedDebounce } from '@/components/panels/Extruder/keyedDebounce'

@Component({ components: { SsNumberField } })
export default class FirmwareRetractionSettings extends Mixins(BaseMixin, ControlMixin) {
    debouncedSend = keyedDebounce<number>((name, value) => this.send(name, value), 500)

    get live(): Record<string, number> {
        return this.$store.state.printer?.firmware_retraction ?? {}
    }

    get config(): Record<string, number> {
        return this.$store.state.printer?.configfile?.settings?.firmware_retraction ?? {}
    }

    get retractLength(): number {
        return Math.floor((this.live.retract_length ?? 0) * 100) / 100
    }

    get retractSpeed(): number {
        return Math.trunc(this.live.retract_speed ?? 20)
    }

    get unretractExtraLength(): number {
        return Math.floor((this.live.unretract_extra_length ?? 0) * 100) / 100
    }

    get unretractSpeed(): number {
        return Math.trunc(this.live.unretract_speed ?? 10)
    }

    get defaultRetractLength(): number {
        return Math.floor((this.config.retract_length ?? 0) * 100) / 100
    }

    get defaultRetractSpeed(): number {
        return Math.trunc(this.config.retract_speed ?? 20)
    }

    get defaultUnretractExtraLength(): number {
        return Math.floor((this.config.unretract_extra_length ?? 0) * 100) / 100
    }

    /** Klipper's default is 10 mm/s; upstream fell back to 0, which the field (min 1) can't accept. */
    get defaultUnretractSpeed(): number {
        return Math.trunc(this.config.unretract_speed ?? 10)
    }

    beforeDestroy(): void {
        this.debouncedSend.cancel()
    }

    sendCmd(params: { name: string; value: number }): void {
        this.debouncedSend(params.name, params.value)
    }

    send(name: string, value: number): void {
        const gcode = `SET_RETRACTION ${name}=${value}`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.fwr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}
@container (max-width: 350px) {
    .fwr {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
