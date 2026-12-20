<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :icon="icons.Thermometer"
        :title="$t('Panels.TemperaturePanel.Headline')"
        collapsible
        card-class="temperature-panel"
        :menu-items="menuItems">
        <template #buttons>
            <temperature-panel-presets />
        </template>
        <div class="tp">
            <temperature-panel-list />
            <div v-if="boolTempchart" class="tp__chart">
                <temp-chart />
            </div>
            <temperature-panel-pid-dialog />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Temperatures (Mainsail TemperaturePanel): heaters, temperature fans,
 * nevermores, sensors and monitors with their targets, the presets and
 * cooldown menu, the panel settings, the temperature chart, and the PID
 * calibration dialog the heater rows open.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Thermometer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import TempChart from '@/components/charts/TempChart.vue'
import TemperaturePanelList from '@/components/panels/Temperature/TemperaturePanelList.vue'
import TemperaturePanelPresets from '@/components/panels/Temperature/TemperaturePanelPresets.vue'
import TemperaturePanelPidDialog from '@/components/panels/Temperature/TemperaturePanelPidDialog.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: { SsPanel, TempChart, TemperaturePanelList, TemperaturePanelPidDialog, TemperaturePanelPresets },
})
export default class TemperaturePanel extends Mixins(BaseMixin) {
    icons = { Thermometer }

    /** Upstream's TemperaturePanelSettings: view.tempchart toggles (default off), menu stays open. */
    get menuItems(): SsMenuItem[] {
        const view = this.$store.state.gui.view.tempchart ?? {}
        const options = [
            { key: 'boolTempchart', label: 'Panels.TemperaturePanel.ShowChart' },
            { key: 'hideMcuHostSensors', label: 'Panels.TemperaturePanel.HideMcuHostSensors' },
            { key: 'hideMonitors', label: 'Panels.TemperaturePanel.HideMonitors' },
            { key: 'autoscale', label: 'Panels.TemperaturePanel.AutoscaleChart' },
        ]
        return [
            { header: true, label: this.$t('Panels.TemperaturePanel.SetupTemperatures').toString() },
            ...options.map((option) => {
                const value: boolean = view[option.key] ?? false
                return {
                    label: this.$t(option.label).toString(),
                    selected: value,
                    keepOpen: true,
                    action: () =>
                        this.$store.dispatch('gui/saveSetting', {
                            name: `view.tempchart.${option.key}`,
                            value: !value,
                        }),
                }
            }),
        ]
    }

    get boolTempchart(): boolean {
        return this.$store.state.gui.view.tempchart.boolTempchart ?? false
    }
}
</script>

<style scoped>
.tp {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding: 0 18px 14px;
}
.tp__chart {
    margin: 0 -8px;
    padding-top: 6px;
    border-top: 1px solid var(--ss-line-faint);
}
</style>
