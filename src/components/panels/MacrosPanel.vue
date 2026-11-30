<template>
    <ss-panel
        v-if="klipperReadyForGui && macros.length > 0"
        :icon="icons.CodeXml"
        :title="$t('Panels.MacrosPanel.Headline')"
        collapsible
        card-class="macros-panel">
        <div class="macros">
            <macro-button v-for="(macro, index) in macros" :key="'macro_' + index" :macro="macro" color="" />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * All macros Klipper reports, minus the ones hidden in the macro settings
 * (Mainsail MacrosPanel). printer/getMacros already drops `_` macros and
 * renamed built-ins. Buttons are neutral here, as in the prototype;
 * macro groups (MacrogroupPanel) keep their colors.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CodeXml } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MacroButton from '@/components/inputs/MacroButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { PrinterStateMacro } from '@/store/printer/types'

@Component({ components: { MacroButton, SsPanel } })
export default class MacrosPanel extends Mixins(BaseMixin) {
    icons = { CodeXml }

    get hiddenMacros(): string[] {
        return (this.$store.state.gui?.macros?.hiddenMacros ?? []).map((name: string) => name.toLowerCase())
    }

    get macros(): PrinterStateMacro[] {
        const macros: PrinterStateMacro[] = this.$store.getters['printer/getMacros'] ?? []
        return macros.filter((macro) => !this.hiddenMacros.includes(macro.name.toLowerCase()))
    }
}
</script>

<style scoped src="@/components/panels/macros.css"></style>
