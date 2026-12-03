<template>
    <ss-popover v-if="macros.length" :width="240" align="end" :label="$t('Panels.AfcPanel.Functions')">
        <template #activator="{ on, attrs, open }">
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Wrench"
                :label="$t('Panels.AfcPanel.Functions')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
        <div class="afcf">
            <macro-button
                v-for="macro in macros"
                :key="macro.macroName"
                :macro="macro.macro"
                :alias="macro.text"
                :icon="macro.icon"
                :disabled="macro.disabled"
                color=""
                class="afcf__btn" />
        </div>
    </ss-popover>
</template>

<script lang="ts">
/**
 * The AFC functions (Mainsail AfcPanelButtons): calibrate, LEDs on/off, TD-1
 * capture, brush and park, each a macro button (so a macro's parameters stay
 * reachable), shown when the macro exists. AFC settings and the debug JSON
 * moved to the panel menu.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import { Brush, Lightbulb, LightbulbOff, Ruler, ScanLine, SquareParking, Wrench } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { PrinterStateMacro } from '@/store/printer/types'
import MacroButton from '@/components/inputs/MacroButton.vue'
import { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsPopover from '@/components/ss/SsPopover.vue'

interface AfcFunction {
    icon: SsIconSource | null
    text: string | TranslateResult
    macroName: string
    disabled: boolean
}

@Component({ components: { MacroButton, SsButton, SsPopover } })
export default class AfcPanelButtons extends Mixins(BaseMixin, AfcMixin) {
    icons = { Wrench }

    get macros() {
        const macros = this.$store.getters['printer/getMacros']
        const settings = this.$store.state.printer.configfile?.settings.afc ?? {}
        const ledState = this.afc.led_state ?? false

        const afcMacros: AfcFunction[] = [
            {
                icon: Ruler,
                text: this.$t('Panels.AfcPanel.Calibrate'),
                macroName: 'AFC_CALIBRATION',
                disabled: this.printerIsPrintingOnly,
            },
            {
                icon: ledState ? LightbulbOff : Lightbulb,
                text: ledState ? this.$t('Panels.AfcPanel.LedOff') : this.$t('Panels.AfcPanel.LedOn'),
                macroName: ledState ? 'TURN_OFF_AFC_LED' : 'TURN_ON_AFC_LED',
                disabled: false,
            },
        ]

        if (this.afc?.td1_present) {
            afcMacros.push({
                icon: ScanLine,
                text: this.$t('Panels.AfcPanel.CaptureTD'),
                macroName: 'AFC_GET_TD_ONE_DATA',
                disabled: this.printerIsPrintingOnly,
            })
        }

        if (settings.wipe) {
            afcMacros.push({
                icon: Brush,
                text: this.$t('Panels.AfcPanel.BrushNozzle'),
                macroName: settings?.wipe_cmd || 'AFC_BRUSH',
                disabled: this.printerIsPrintingOnly,
            })
        }

        if (settings.park) {
            afcMacros.push({
                icon: SquareParking,
                text: this.$t('Panels.AfcPanel.ParkNozzle'),
                macroName: settings?.park_cmd || 'AFC_PARK',
                disabled: this.printerIsPrintingOnly,
            })
        }

        return afcMacros
            .map((button) => ({
                ...button,
                macro:
                    macros.find(
                        (macro: PrinterStateMacro) => macro.name.toLowerCase() === button.macroName.toLowerCase()
                    ) ?? null,
            }))
            .filter((button) => button.macro !== null)
    }
}
</script>

<style scoped>
.afcf {
    display: grid;
    gap: 6px;
    padding: 8px;
}
.afcf__btn,
.afcf__btn :deep(.mb__main) {
    width: 100%;
}
</style>
