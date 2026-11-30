<template>
    <ss-panel
        v-if="klipperReadyForGui && macros.length > 0 && macrogroupStatus"
        :icon="icons.CodeXml"
        :title="macrogroup.name"
        collapsible
        :card-class="'macrogroup_' + panelId + '_panel'">
        <div class="macros">
            <macro-button
                v-for="(macro, index) in macros"
                :key="'macroparam_' + index"
                :macro="macro"
                :color="getColor(macro)" />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * One macro group from the macro settings, expert mode (Mainsail
 * MacrogroupPanel): shown only in the printer states the group allows, with
 * each macro filtered by its own standby / paused / printing switches and
 * sorted by its position. Colors come from the macro or, for "group", the
 * group's color or custom color.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { CodeXml } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MacroButton from '@/components/inputs/MacroButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { PrinterStateMacro } from '@/store/printer/types'
import { GuiMacrosStateMacrogroup, GuiMacrosStateMacrogroupMacro } from '@/store/gui/macros/types'

const STANDBY_STATES = ['standby', 'cancelled', 'complete', 'error']

@Component({ components: { MacroButton, SsPanel } })
export default class MacrogroupPanel extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly panelId: string

    icons = { CodeXml }

    get macrogroup(): GuiMacrosStateMacrogroup {
        return this.$store.getters['gui/macros/getMacrogroup'](this.panelId)
    }

    get allMacros(): PrinterStateMacro[] {
        return this.$store.getters['printer/getMacros'] ?? []
    }

    get macros(): GuiMacrosStateMacrogroupMacro[] {
        const macros = (this.macrogroup?.macros ?? []).filter((macro) => {
            if (!this.allMacros.find((existMacro) => existMacro.name.toLowerCase() === macro.name.toLowerCase()))
                return false

            return this.visibleIn(macro)
        })

        return [...macros].sort((a, b) => a.pos - b.pos)
    }

    get macrogroupStatus(): boolean {
        return !!this.macrogroup && this.visibleIn(this.macrogroup)
    }

    visibleIn(item: { showInStandby: boolean; showInPause: boolean; showInPrinting: boolean }): boolean {
        return (
            (item.showInStandby && STANDBY_STATES.includes(this.printer_state)) ||
            (item.showInPause && this.printer_state === 'paused') ||
            (item.showInPrinting && this.printer_state === 'printing')
        )
    }

    getColor(macro: GuiMacrosStateMacrogroupMacro): string {
        if (macro.color === 'group') {
            if (this.macrogroup.color === 'custom') return this.macrogroup.colorCustom ?? ''
            return this.macrogroup.color
        }

        return macro.color
    }
}
</script>

<style scoped src="@/components/panels/macros.css"></style>
