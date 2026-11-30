<template>
    <div class="msens">
        <div class="msens__name">{{ displayName }}</div>
        <moonraker-sensor-value
            v-for="valueName of valueNames"
            :key="'moonraker_sensor_value_' + valueName"
            :sensor="name"
            :value-name="valueName" />
    </div>
</template>

<script lang="ts">
/** A Moonraker [sensor] with one row per value (Mainsail MoonrakerSensor). */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import MoonrakerSensorValue from '@/components/panels/Miscellaneous/MoonrakerSensorValue.vue'

@Component({ components: { MoonrakerSensorValue } })
export default class MoonrakerSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get sensor(): { friendly_name?: string; values?: Record<string, number> } | undefined {
        const sensors = this.$store.state.server.sensor.sensors
        if (!(this.name in sensors)) return undefined
        return sensors[this.name]
    }

    get displayName(): string {
        // Moonraker falls back to the sensor name as friendly name; prettify that one
        if (this.sensor === undefined || this.sensor?.friendly_name === this.name) return convertName(this.name)
        return this.sensor?.friendly_name ?? ''
    }

    get valueNames(): string[] {
        return Object.keys(this.sensor?.values ?? {})
    }
}
</script>

<style scoped>
.msens {
    padding: 10px 0 4px;
    font-family: var(--ss-font);
}
.msens__name {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 500;
}
</style>
