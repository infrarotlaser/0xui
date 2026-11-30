<template>
    <label class="tier">
        <span class="tier__label">{{ label }}</span>
        <ss-toggle v-model="value" :label="label" />
    </label>
</template>

<script lang="ts">
/**
 * "Show <series> in chart" for one series of a row (Mainsail
 * TemperaturePanelListItemEditChartSerie), saved with gui/setChartDatasetStatus.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { capitalize } from '@/plugins/helpers'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsToggle } })
export default class TemperaturePanelListItemEditChartSerie extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly serieName: string

    get value(): boolean {
        return this.$store.getters['gui/getDatasetValue']({ name: this.objectName, type: this.serieName })
    }

    set value(newVal: boolean) {
        this.$store.dispatch('gui/setChartDatasetStatus', {
            objectName: this.objectName,
            dataset: this.serieName,
            value: newVal,
        })
    }

    get label(): string {
        return this.$t('Panels.TemperaturePanel.ShowNameInChart', { name: capitalize(this.serieName) }).toString()
    }
}
</script>

<style scoped src="@/components/panels/Temperature/tier.css"></style>
