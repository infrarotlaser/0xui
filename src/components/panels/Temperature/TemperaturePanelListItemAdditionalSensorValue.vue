<template>
    <small v-if="isVisible" class="ti-extra"><ss-roll :value="formatValue" /></small>
</template>

<script lang="ts">
/**
 * One extra sensor reading with its unit (hPa, %, mm or μm, VOC/IAQ gas
 * index), shown unless hidden in the row's settings (Mainsail
 * TemperaturePanelListItemAdditionalSensorValue).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsRoll from '@/components/ss/SsRoll.vue'
import { formatAdditionalValue } from '@/components/panels/Temperature/temperatureHelpers'

@Component({ components: { SsRoll } })
export default class TemperaturePanelListItemAdditionalSensorValue extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly printerObject: { [key: string]: number }
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly sensorType: string
    @Prop({ type: String, required: true }) declare readonly keyName: string

    get value(): number | null {
        const value = this.printerObject[this.keyName] ?? null
        if (value === null || isNaN(value)) return null
        return value
    }

    get formatValue(): string {
        return formatAdditionalValue(this.keyName, this.sensorType, this.value)
    }

    get guiSetting(): boolean {
        return this.$store.getters['gui/getDatasetAdditionalSensorValue']({
            name: this.objectName,
            sensor: this.keyName,
        })
    }

    get isVisible(): boolean {
        if (this.value === null) return false
        return this.guiSetting
    }
}
</script>

<style scoped>
.ti-extra {
    color: var(--ss-text-faint);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}
</style>
