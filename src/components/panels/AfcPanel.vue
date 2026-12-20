<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :title="$t('Panels.AfcPanel.Headline')"
        :icon="afcIconLogo"
        :collapsible="true"
        card-class="afc-control-panel"
        :menu-items="menuItems"
        :menu-width="260">
        <template #buttons>
            <afc-panel-buttons />
        </template>
        <div class="afc">
            <afc-panel-message />
            <afc-panel-bypass />
            <afc-panel-extruder v-for="extruder in filteredExtruders" :key="extruder" :name="extruder" />
            <afc-panel-unit v-for="unit in filteredUnits" :key="unit" :name="unit" />
        </div>
        <afc-settings-dialog v-model="showAfcSettings" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * AFC (Mainsail AfcPanel): the extruder strip, then each unit with its hubs
 * and lanes. The header keeps the functions (AFC macros); the panel menu
 * holds what upstream's two header menus had besides them: AFC settings, the
 * debug JSON, and which parts, tools and units show.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { FileJson, SlidersHorizontal } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { afcIconLogo } from '@/plugins/afcIcons'
import { convertName } from '@/plugins/helpers'
import { afcDebugOutput } from '@/components/panels/Afc/afcHelpers'
import AfcPanelButtons from '@/components/panels/Afc/AfcPanelButtons.vue'
import AfcPanelBypass from '@/components/panels/Afc/AfcPanelBypass.vue'
import AfcPanelExtruder from '@/components/panels/Afc/AfcPanelExtruder.vue'
import AfcPanelMessage from '@/components/panels/Afc/AfcPanelMessage.vue'
import AfcPanelUnit from '@/components/panels/Afc/AfcPanelUnit.vue'
import AfcSettingsDialog from '@/components/dialogs/AfcSettingsDialog.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

const AFC_DEBUG_FILENAME = 'afc_debug.json'

@Component({
    components: {
        AfcPanelButtons,
        AfcPanelBypass,
        AfcPanelExtruder,
        AfcPanelMessage,
        AfcPanelUnit,
        AfcSettingsDialog,
        SsPanel,
    },
})
export default class AfcPanel extends Mixins(BaseMixin, AfcMixin) {
    afcIconLogo = afcIconLogo

    showAfcSettings = false

    get filteredExtruders() {
        return this.afcExtruders.filter((extruder) => !this.afcHiddenExtruders.includes(extruder))
    }

    get filteredUnits() {
        return this.afcUnits.filter((unit) => !this.afcHiddenUnits.includes(unit))
    }

    get showTd1Color(): boolean {
        return this.$store.state.gui.view.afc?.showTd1Color ?? true
    }

    get menuItems(): SsMenuItem[] {
        const t = (key: string, values?: Record<string, string>) => this.$t(key, values).toString()
        const toggle = (name: string, value: boolean) => () =>
            this.$store.dispatch('gui/saveSetting', { name: `view.afc.${name}`, value: !value })
        const showItem = (label: string, name: string, value: boolean): SsMenuItem => ({
            label: t(label),
            selected: value,
            keepOpen: true,
            action: toggle(name, value),
        })

        return [
            { label: t('Panels.AfcPanel.AfcSettings'), icon: SlidersHorizontal, action: this.openSettings },
            { label: t('Panels.AfcPanel.DebugJson'), icon: FileJson, action: this.downloadDebugJson },
            { divider: true },
            showItem('Panels.AfcPanel.ShowFilamentName', 'showFilamentName', this.afcShowFilamentName),
            showItem('Panels.AfcPanel.ShowLaneInfinite', 'showLaneInfinite', this.afcShowLaneInfinite),
            showItem('Panels.AfcPanel.ShowUnitIcons', 'showUnitIcons', this.afcShowUnitIcons),
            showItem('Panels.AfcPanel.ShowTd1Color', 'showTd1Color', this.showTd1Color),
            { divider: true },
            ...this.afcExtruders.map((name) => ({
                label: t('Panels.AfcPanel.ShowTool', { name }),
                selected: !this.afcHiddenExtruders.includes(name),
                keepOpen: true,
                action: () => this.toggleHidden('hiddenExtruders', this.afcHiddenExtruders, name),
            })),
            ...this.afcUnits.map((unit) => ({
                label: t('Panels.AfcPanel.ShowUnit', { name: convertName(unit.substring(unit.indexOf(' ') + 1)) }),
                selected: !this.afcHiddenUnits.includes(unit),
                keepOpen: true,
                action: () => this.toggleHidden('hiddenUnits', this.afcHiddenUnits, unit),
            })),
        ]
    }

    openSettings(): void {
        this.showAfcSettings = true
    }

    /** Shows or hides an extruder or unit, saved like upstream's checkboxes did. */
    toggleHidden(setting: 'hiddenExtruders' | 'hiddenUnits', current: string[], name: string): void {
        const hidden = [...current]
        const index = hidden.indexOf(name)
        if (index > -1) hidden.splice(index, 1)
        else hidden.push(name)

        this.$store.dispatch('gui/saveSetting', { name: `view.afc.${setting}`, value: hidden })
    }

    downloadDebugJson(): void {
        const output = afcDebugOutput(this.$store.state.printer ?? {})
        const blob = new Blob([JSON.stringify(output, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)

        const link = document.createElement('a')
        link.href = url
        link.download = AFC_DEBUG_FILENAME
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        URL.revokeObjectURL(url)
    }
}
</script>

<style scoped>
.afc {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding: 2px 18px 18px;
    font-family: var(--ss-font);
}
</style>
