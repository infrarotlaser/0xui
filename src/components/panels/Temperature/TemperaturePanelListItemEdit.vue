<template>
    <ss-dialog
        v-model="showDialog"
        :title="formatName"
        :width="400"
        persistent
        card-class="temperature-edit-heater-dialog">
        <template #icon><ss-icon :icon="icon" :size="18" :style="{ color }" /></template>
        <div class="tie">
            <div v-if="chartSeries.length || additionalValues.length" class="tie__group">
                <temperature-panel-list-item-edit-chart-serie
                    v-for="dataset in chartSeries"
                    :key="dataset"
                    :object-name="objectName"
                    :serie-name="dataset" />
                <temperature-panel-list-item-edit-additional-sensor
                    v-for="additionalSensor in additionalValues"
                    :key="additionalSensor"
                    :object-name="objectName"
                    :additional-sensor="additionalSensor" />
            </div>
            <div class="tie__color">
                <span class="tie__label">{{ $t('Ss.Temps.ChartColor') }}</span>
                <ss-swatches
                    :colors="swatches"
                    :value="color"
                    :off-option="false"
                    :label="$t('Ss.Temps.ChartColor')"
                    @input="setChartColor" />
            </div>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Chart settings of one temperature row (Mainsail TemperaturePanelListItemEdit):
 * which series show in the chart (temperature, target, power, speed), which
 * additional sensor values show in the list, and the series color, saved
 * through gui/setChartColor and printer/tempHistory/setColor.
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import BaseMixin from '@/components/mixins/base'
import { colorArray, colorChamber, colorHeaterBed } from '@/store/variables'
import TemperaturePanelListItemEditChartSerie from '@/components/panels/Temperature/TemperaturePanelListItemEditChartSerie.vue'
import TemperaturePanelListItemEditAdditionalSensor from '@/components/panels/Temperature/TemperaturePanelListItemEditAdditionalSensor.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSwatches, { SsSwatch } from '@/components/ss/SsSwatches.vue'

@Component({
    components: {
        SsDialog,
        SsIcon,
        SsSwatches,
        TemperaturePanelListItemEditAdditionalSensor,
        TemperaturePanelListItemEditChartSerie,
    },
})
export default class TemperaturePanelListItemEdit extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ required: true }) declare readonly additionalSensorName: string | null
    @Prop({ type: String, required: true }) declare readonly formatName: string
    @Prop({ type: [Array, String], required: true }) declare readonly icon: SsIconSource
    @Prop({ type: String, required: true }) declare readonly color: string

    get chartSeries(): string[] {
        return this.$store.getters['printer/tempHistory/getSerieNames'](this.objectName) ?? []
    }

    get printerObjectAdditionalSensor(): Record<string, unknown> {
        if (this.additionalSensorName === null || !(this.additionalSensorName in this.$store.state.printer)) return {}
        return this.$store.state.printer[this.additionalSensorName]
    }

    get additionalValues(): string[] {
        if (this.objectName === 'z_thermal_adjust') return ['current_z_adjust']
        if (this.objectName.startsWith('nevermore')) return ['temperature', 'pressure', 'humidity', 'rpm']
        return Object.keys(this.printerObjectAdditionalSensor).filter((key) => key !== 'temperature')
    }

    /** Mainsail's default series colors plus the redesign's heater colors. */
    get swatches(): SsSwatch[] {
        const css = getComputedStyle(document.documentElement)
        const heat = ['--ss-heat-hotend', '--ss-heat-bed', '--ss-heat-chamber']
            .map((name) => css.getPropertyValue(name).trim())
            .filter((value) => /^#[0-9a-f]{6}$/i.test(value))
        const colors = [...heat, colorHeaterBed, colorChamber, ...colorArray].map((c) => c.toLowerCase())
        return Array.from(new Set(colors)).map((value) => ({ value, label: value }))
    }

    @Debounce(500)
    setChartColor(value: string): void {
        this.$store.dispatch('gui/setChartColor', { objectName: this.objectName, value })
        this.$store.dispatch('printer/tempHistory/setColor', { name: this.objectName, value })
    }
}
</script>

<style scoped>
.tie {
    display: grid;
    gap: 18px;
    font-family: var(--ss-font);
}
.tie__group {
    display: grid;
    gap: 2px;
}
.tie__color {
    display: grid;
    gap: 8px;
}
.tie__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
</style>
