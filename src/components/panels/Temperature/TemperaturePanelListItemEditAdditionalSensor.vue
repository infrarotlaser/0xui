<template>
    <label class="tier">
        <span class="tier__label">{{ label }}</span>
        <ss-toggle v-model="value" :label="label" />
    </label>
</template>

<script lang="ts">
/**
 * "Show <value> in list" for one additional sensor value (Mainsail
 * TemperaturePanelListItemEditAdditionalSensor). Upstream read the setting
 * with the wrong key (`type` instead of `sensor`), so the switch always
 * showed on, even after turning the value off.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsToggle } })
export default class TemperaturePanelListItemEditAdditionalSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly additionalSensor: string

    get value(): boolean {
        return this.$store.getters['gui/getDatasetAdditionalSensorValue']({
            name: this.objectName,
            sensor: this.additionalSensor,
        })
    }

    set value(newVal: boolean) {
        this.$store.dispatch('gui/setDatasetAdditionalSensorStatus', {
            objectName: this.objectName,
            dataset: this.additionalSensor,
            value: newVal,
        })
    }

    get label(): string {
        return this.$t('Panels.TemperaturePanel.ShowNameInList', { name: this.additionalSensor }).toString()
    }
}
</script>

<style scoped src="@/components/panels/Temperature/tier.css"></style>
