<template>
    <div class="frow">
        <span class="frow__icon"><ss-icon :icon="icons.Disc3" :size="16" /></span>
        <span class="frow__name">{{ displayName }}</span>
        <span class="frow__actions">
            <ss-badge :tone="statusTone" dot>{{ statusText }}</ss-badge>
            <ss-toggle :value="enabled" :label="displayName" @input="changeSensor" />
        </span>
    </div>
</template>

<script lang="ts">
/**
 * A filament sensor (Mainsail FilamentSensor): detected/empty (or the measured
 * diameter of a width sensor) and a switch that sends SET_FILAMENT_SENSOR,
 * plus ENABLE/DISABLE_FILAMENT_WIDTH_SENSOR for hall width sensors.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Disc3 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import SsBadge, { SsTone } from '@/components/ss/SsBadge.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsBadge, SsIcon, SsToggle } })
export default class FilamentSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Boolean, required: true }) declare readonly enabled: boolean
    @Prop({ type: Boolean, required: true }) declare readonly filament_detected: boolean
    @Prop({ type: Number }) declare readonly filament_diameter: number

    icons = { Disc3 }

    get displayName(): string {
        return convertName(this.name)
    }

    get statusTone(): SsTone {
        if (!this.enabled) return ''
        return this.filament_detected ? 'success' : 'warning'
    }

    get statusText(): string {
        if (this.filament_diameter !== undefined && this.filament_detected) {
            return this.filament_diameter.toPrecision(3) + 'mm'
        }
        if (this.filament_detected) return this.$t('Panels.MiscellaneousPanel.RunoutSensor.Detected').toString()
        return this.$t('Panels.MiscellaneousPanel.RunoutSensor.Empty').toString()
    }

    changeSensor(): void {
        const gcodes = ['SET_FILAMENT_SENSOR SENSOR=' + this.name + ' ENABLE=' + (this.enabled ? 0 : 1)]
        if (this.type == 'hall_filament_width_sensor') {
            gcodes.push((this.enabled ? 'DIS' : 'EN') + 'ABLE_FILAMENT_WIDTH_SENSOR')
        }
        for (const gcode of gcodes) {
            this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
            this.$socket.emit('printer.gcode.script', { script: gcode })
        }
    }
}
</script>

<style scoped src="@/components/panels/Miscellaneous/rows.css"></style>
