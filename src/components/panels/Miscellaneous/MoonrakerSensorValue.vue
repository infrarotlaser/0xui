<template>
    <div class="frow frow--sub">
        <span class="frow__icon"><ss-icon :icon="unitToSymbol(unit)" :size="14" /></span>
        <span class="frow__name">{{ name }}</span>
        <span class="frow__value">{{ output }}</span>
    </div>
</template>

<script lang="ts">
/** One value of a Moonraker sensor, with the unit from its parameter config (Mainsail MoonrakerSensorValue). */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { convertName, unitToSymbol } from '@/plugins/helpers'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class MoonrakerSensorValue extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly sensor: string
    @Prop({ type: String, required: true }) declare readonly valueName: string

    unitToSymbol = unitToSymbol

    get sensorData(): Record<string, number> {
        const sensors = this.$store.state.server.sensor.sensors
        if (!(this.sensor in sensors)) return {}
        return sensors[this.sensor].values
    }

    get sensorConfig(): Record<string, Record<string, string>> {
        const serverConfig = this.$store.state.server.config?.config ?? {}
        return serverConfig[`sensor ${this.sensor}`] ?? {}
    }

    get parameterConfig(): Record<string, string> {
        return this.sensorConfig[`parameter_${this.valueName}`] ?? {}
    }

    get unit(): string | null {
        return this.parameterConfig.units ?? null
    }

    get value(): number | string {
        if (!(this.valueName in this.sensorData)) return '--'
        return Math.round(this.sensorData[this.valueName] * 1000) / 1000
    }

    get output(): string {
        if (this.unit === null) return String(this.value)
        return `${this.value} ${this.unit}`
    }

    get name(): string {
        return convertName(this.valueName)
    }
}
</script>

<style scoped src="@/components/panels/Miscellaneous/rows.css"></style>
<style scoped>
.frow--sub {
    padding: 4px 0;
}
.frow--sub .frow__name {
    color: var(--ss-text);
    font-weight: 400;
}
</style>
