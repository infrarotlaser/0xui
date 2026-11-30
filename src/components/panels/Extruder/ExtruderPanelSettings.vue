<template>
    <ss-menu :items="items" :label="$t('Ss.Extruder.ShowParts')">
        <template #activator="{ on, attrs, open }">
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Settings"
                :label="$t('Ss.Extruder.ShowParts')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
    </ss-menu>
</template>

<script lang="ts">
/**
 * Which parts of the extruder panel show (Mainsail ExtruderPanelSettings):
 * each item toggles a view.extruder setting and keeps the menu open. Tools
 * only appear with tool change macros, firmware retraction only when
 * Klipper has it.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Settings } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { SsButton, SsMenu } })
export default class ExtruderPanelSettings extends Mixins(BaseMixin, ControlMixin) {
    icons = { Settings }

    get items(): SsMenuItem[] {
        const parts: { key: string; label: string; show: boolean }[] = [
            { key: 'showTools', label: 'Panels.ExtruderControlPanel.Tools', show: this.toolchangeMacros.length > 0 },
            { key: 'showExtrusionFactor', label: 'Panels.ExtruderControlPanel.ExtrusionFactor', show: true },
            { key: 'showPressureAdvance', label: 'Panels.ExtruderControlPanel.PressureAdvance', show: true },
            {
                key: 'showFirmwareRetraction',
                label: 'Panels.ExtruderControlPanel.FirmwareRetraction',
                show: this.existsFirmwareRetraction,
            },
            { key: 'showExtruderControl', label: 'Panels.ExtruderControlPanel.ExtruderControl', show: true },
        ]
        const view = this.$store.state.gui.view.extruder ?? {}

        return parts
            .filter((part) => part.show)
            .map((part) => {
                const value: boolean = view[part.key] ?? true
                return {
                    label: this.$t(part.label).toString(),
                    selected: value,
                    keepOpen: true,
                    action: () =>
                        this.$store.dispatch('gui/saveSetting', { name: `view.extruder.${part.key}`, value: !value }),
                }
            })
    }
}
</script>
