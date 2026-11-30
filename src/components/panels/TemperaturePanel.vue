<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :icon="icons.Thermometer"
        :title="$t('Panels.TemperaturePanel.Headline')"
        collapsible
        card-class="temperature-panel">
        <template #buttons>
            <temperature-panel-presets />
            <temperature-panel-settings />
        </template>
        <div class="tp">
            <temperature-panel-list />
            <div v-if="boolTempchart" class="tp__chart">
                <temp-chart />
            </div>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Temperatures (Mainsail TemperaturePanel): heaters, temperature fans,
 * nevermores, sensors and monitors with their targets, the presets and
 * cooldown menu, the panel settings, and the temperature chart.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Thermometer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import TempChart from '@/components/charts/TempChart.vue'
import TemperaturePanelList from '@/components/panels/Temperature/TemperaturePanelList.vue'
import TemperaturePanelPresets from '@/components/panels/Temperature/TemperaturePanelPresets.vue'
import TemperaturePanelSettings from '@/components/panels/Temperature/TemperaturePanelSettings.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: { SsPanel, TempChart, TemperaturePanelList, TemperaturePanelPresets, TemperaturePanelSettings },
})
export default class TemperaturePanel extends Mixins(BaseMixin) {
    icons = { Thermometer }

    get boolTempchart(): boolean {
        return this.$store.state.gui.view.tempchart.boolTempchart ?? false
    }
}
</script>

<style scoped>
.tp {
    display: grid;
    gap: 6px;
    padding: 0 18px 14px;
}
.tp__chart {
    margin: 0 -8px;
    padding-top: 6px;
    border-top: 1px solid var(--ss-line-faint);
}
</style>
