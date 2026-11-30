<template>
    <ss-menu :items="items" :label="$t('Panels.TemperaturePanel.SetupTemperatures')">
        <template #activator="{ on, attrs, open }">
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Settings"
                :label="$t('Panels.TemperaturePanel.SetupTemperatures')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
    </ss-menu>
</template>

<script lang="ts">
/**
 * Temperature panel options (Mainsail TemperaturePanelSettings): show the
 * chart, hide MCU/host sensors, hide monitors, autoscale the chart. Each is
 * a view.tempchart setting; the menu stays open while toggling.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Settings } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

const OPTIONS: { key: string; label: string }[] = [
    { key: 'boolTempchart', label: 'Panels.TemperaturePanel.ShowChart' },
    { key: 'hideMcuHostSensors', label: 'Panels.TemperaturePanel.HideMcuHostSensors' },
    { key: 'hideMonitors', label: 'Panels.TemperaturePanel.HideMonitors' },
    { key: 'autoscale', label: 'Panels.TemperaturePanel.AutoscaleChart' },
]

@Component({ components: { SsButton, SsMenu } })
export default class TemperaturePanelSettings extends Mixins(BaseMixin) {
    icons = { Settings }

    get items(): SsMenuItem[] {
        const view = this.$store.state.gui.view.tempchart ?? {}
        return OPTIONS.map((option) => {
            const value: boolean = view[option.key] ?? false
            return {
                label: this.$t(option.label).toString(),
                selected: value,
                keepOpen: true,
                action: () =>
                    this.$store.dispatch('gui/saveSetting', { name: `view.tempchart.${option.key}`, value: !value }),
            }
        })
    }
}
</script>
