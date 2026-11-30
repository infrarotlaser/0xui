<template>
    <span class="tas">
        <temperature-panel-list-item-additional-sensor-value
            v-for="keyName of additionalValues"
            :key="keyName"
            :printer-object="printerObject"
            :object-name="objectName"
            :sensor-type="sensorType"
            :key-name="keyName" />
    </span>
</template>

<script lang="ts">
/**
 * Extra readings of a sensor that sits next to a temperature (e.g. a BME280's
 * pressure and humidity, z_thermal_adjust's current adjust), Mainsail
 * TemperaturePanelListItemAdditionalSensor.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TemperaturePanelListItemAdditionalSensorValue from '@/components/panels/Temperature/TemperaturePanelListItemAdditionalSensorValue.vue'

@Component({ components: { TemperaturePanelListItemAdditionalSensorValue } })
export default class TemperaturePanelListItemAdditionalSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly additionalObjectName: string

    get printerObject(): Record<string, number> {
        return this.$store.state.printer[this.additionalObjectName] ?? {}
    }

    get additionalValues(): string[] {
        if (this.objectName === 'z_thermal_adjust') return ['current_z_adjust']
        return Object.keys(this.printerObject).filter((key) => key !== 'temperature')
    }

    get sensorType(): string {
        return this.additionalObjectName.split(' ')[0]
    }
}
</script>

<style scoped>
.tas {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
}
</style>
