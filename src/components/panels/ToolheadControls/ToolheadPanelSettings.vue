<template>
    <ss-menu :items="items" :label="$t('Ss.Toolhead.ShowParts')">
        <template #activator="{ on, attrs, open }">
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Settings"
                :label="$t('Ss.Toolhead.ShowParts')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
    </ss-menu>
</template>

<script lang="ts">
/**
 * Which parts of the toolhead panel show (Mainsail ToolheadPanelSettings):
 * each item toggles a view.toolhead setting and keeps the menu open.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Settings } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

const PARTS: { key: string; label: string }[] = [
    { key: 'showPosition', label: 'Panels.ToolheadControlPanel.PositionOutput' },
    { key: 'showCoordinates', label: 'Panels.ToolheadControlPanel.CoordinateFields' },
    { key: 'showControl', label: 'Panels.ToolheadControlPanel.ControlButtons' },
    { key: 'showZOffset', label: 'Panels.ToolheadControlPanel.ZOffset' },
    { key: 'showSpeedFactor', label: 'Panels.ToolheadControlPanel.SpeedFactor' },
]

@Component({ components: { SsButton, SsMenu } })
export default class ToolheadPanelSettings extends Mixins(BaseMixin) {
    icons = { Settings }

    get items(): SsMenuItem[] {
        const view = this.$store.state.gui.view.toolhead ?? {}
        return PARTS.map((part) => {
            const value: boolean = view[part.key] ?? true
            return {
                label: this.$t(part.label).toString(),
                selected: value,
                keepOpen: true,
                role: 'menuitemcheckbox',
                action: () =>
                    this.$store.dispatch('gui/saveSetting', { name: `view.toolhead.${part.key}`, value: !value }),
            }
        })
    }
}
</script>
