<template>
    <ss-panel
        v-if="showPanel"
        :icon="icons.ArrowDownToDot"
        :title="$t('Panels.ExtruderControlPanel.Headline')"
        collapsible
        card-class="extruder-control-panel"
        :menu-items="menuItems">
        <template #buttons>
            <ss-popover v-if="showFilamentMacros" :width="260" align="end" :label="$t('Ss.Extruder.FilamentMacros')">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.Disc3"
                        :label="$t('Ss.Extruder.FilamentMacros')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
                <div class="exm">
                    <div v-for="entry in filamentMacros" :key="entry.key" class="exm__item">
                        <macro-button
                            :macro="entry.macro"
                            :alias="entry.alias"
                            :disabled="!entry.canExecute || printerIsPrintingOnly"
                            color="#272727" />
                        <p v-if="!entry.canExecute" class="exm__note">
                            <ss-icon :icon="icons.Thermometer" :size="13" />
                            {{ $t('Panels.ExtruderControlPanel.ExtruderTempTooLow') }} {{ minExtrudeTemp }} °C
                        </p>
                    </div>
                </div>
            </ss-popover>
        </template>

        <div class="ex">
            <section v-if="showTools && toolchangeMacros.length" class="ex__section">
                <extruder-control-panel-tools />
            </section>
            <!-- While printing, extrusion factor and pressure advance live in the print card
                 (StatusPanelTune); pressure advance per extruder_stepper stays here -->
            <section v-if="showExtrusionFactor && !printerIsPrinting" class="ex__section">
                <extrusion-factor-settings />
            </section>
            <section
                v-if="showPressureAdvance && (!printerIsPrinting || extruderSteppers.length > 0)"
                class="ex__section">
                <extruder-pressure-advance-settings v-if="extruderSteppers.length === 0" />
                <div v-else class="ex__steppers">
                    <extruder-stepper-pressure-advance-settings
                        v-for="extruderStepper in extruderSteppers"
                        :key="extruderStepper"
                        :extruder-stepper="extruderStepper" />
                </div>
            </section>
            <section v-if="showFirmwareRetraction" class="ex__section">
                <firmware-retraction-settings />
            </section>
            <section v-if="showExtruderControl" class="ex__section">
                <extruder-control-panel-control />
            </section>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Extruder (Mainsail ExtruderControlPanel): tool change buttons, extrusion
 * factor, pressure advance (per extruder, or per extruder_stepper), firmware
 * retraction and extrude/retract. The "more" popover holds the filament
 * macros Klipper has (unload, load, purge, clean nozzle); load, unload and
 * purge stay usable while cold when the macro heats or waits by itself.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ArrowDownToDot, Disc3, Thermometer } from 'lucide'
import { PrinterStateMacro } from '@/store/printer/types'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import ExtruderMixin from '@/components/mixins/extruder'
import ExtruderControlPanelControl from '@/components/panels/Extruder/ExtruderControlPanelControl.vue'
import ExtruderControlPanelTools from '@/components/panels/Extruder/ExtruderControlPanelTools.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import { showPartItems } from '@/components/ss/utils/menuItems'
import ExtruderPressureAdvanceSettings from '@/components/panels/Extruder/ExtruderPressureAdvanceSettings.vue'
import ExtruderStepperPressureAdvanceSettings from '@/components/panels/Extruder/ExtruderStepperPressureAdvanceSettings.vue'
import ExtrusionFactorSettings from '@/components/panels/Extruder/ExtrusionFactorSettings.vue'
import FirmwareRetractionSettings from '@/components/panels/Extruder/FirmwareRetractionSettings.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsPopover from '@/components/ss/SsPopover.vue'

interface FilamentMacroEntry {
    key: string
    macro: PrinterStateMacro
    alias: string
    canExecute: boolean
}

@Component({
    components: {
        ExtruderControlPanelControl,
        ExtruderControlPanelTools,
        ExtruderPressureAdvanceSettings,
        ExtruderStepperPressureAdvanceSettings,
        ExtrusionFactorSettings,
        FirmwareRetractionSettings,
        SsButton,
        SsIcon,
        SsPanel,
        SsPopover,
    },
})
export default class ExtruderControlPanel extends Mixins(BaseMixin, ControlMixin, ExtruderMixin) {
    icons = { ArrowDownToDot, Disc3, Thermometer }

    /** Which parts show (upstream's ExtruderPanelSettings): tools only with tool macros, retraction only when it exists. */
    get menuItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        return [
            { header: true, label: t('Ss.Show') },
            ...showPartItems(this.$store, t, 'view.extruder', this.$store.state.gui.view.extruder ?? {}, [
                {
                    key: 'showTools',
                    label: 'Panels.ExtruderControlPanel.Tools',
                    show: this.toolchangeMacros.length > 0,
                },
                { key: 'showExtrusionFactor', label: 'Panels.ExtruderControlPanel.ExtrusionFactor' },
                { key: 'showPressureAdvance', label: 'Panels.ExtruderControlPanel.PressureAdvance' },
                {
                    key: 'showFirmwareRetraction',
                    label: 'Panels.ExtruderControlPanel.FirmwareRetraction',
                    show: this.existsFirmwareRetraction,
                },
                { key: 'showExtruderControl', label: 'Panels.ExtruderControlPanel.ExtruderControl' },
            ]),
        ]
    }

    heatWaitGcodes = ['printer.extruder.can_extrude', 'TEMPERATURE_WAIT', 'M109']

    get showPanel(): boolean {
        return this.klipperReadyForGui && this.extruders.length > 0
    }

    get macros(): PrinterStateMacro[] {
        return this.$store.getters['printer/getMacros'] ?? []
    }

    findMacro(names: string[]): PrinterStateMacro | undefined {
        return this.macros.find((macro) => names.includes(macro.name.toUpperCase()))
    }

    get loadFilamentMacro(): PrinterStateMacro | undefined {
        return this.findMacro(['LOAD_FILAMENT', 'FILAMENT_LOAD'])
    }

    get unloadFilamentMacro(): PrinterStateMacro | undefined {
        return this.findMacro(['UNLOAD_FILAMENT', 'FILAMENT_UNLOAD'])
    }

    get purgeFilamentMacro(): PrinterStateMacro | undefined {
        return this.findMacro(['PURGE_FILAMENT', 'FILAMENT_PURGE'])
    }

    get cleanNozzleMacro(): PrinterStateMacro | undefined {
        return this.findMacro(['CLEAN_NOZZLE', 'NOZZLE_CLEAN', 'WIPE_NOZZLE', 'NOZZLE_WIPE'])
    }

    /** A cold extruder may still run a filament macro that heats or waits itself (upstream rule). */
    canExecute(macro: PrinterStateMacro | undefined): boolean {
        if (this.extrudePossible) return true
        return this.heatWaitGcodes.some((gcode) => macro?.prop.gcode.includes(gcode))
    }

    /** Same order as upstream's menu: unload, load, purge, clean nozzle. */
    get filamentMacros(): FilamentMacroEntry[] {
        const entries: FilamentMacroEntry[] = []
        if (this.unloadFilamentMacro)
            entries.push({
                key: 'unload',
                macro: this.unloadFilamentMacro,
                alias: this.$t('Panels.ExtruderControlPanel.UnloadFilament').toString(),
                canExecute: this.canExecute(this.unloadFilamentMacro),
            })
        if (this.loadFilamentMacro)
            entries.push({
                key: 'load',
                macro: this.loadFilamentMacro,
                alias: this.$t('Panels.ExtruderControlPanel.LoadFilament').toString(),
                canExecute: this.canExecute(this.loadFilamentMacro),
            })
        if (this.purgeFilamentMacro)
            entries.push({
                key: 'purge',
                macro: this.purgeFilamentMacro,
                alias: this.$t('Panels.ExtruderControlPanel.PurgeFilament').toString(),
                canExecute: this.canExecute(this.purgeFilamentMacro),
            })
        if (this.cleanNozzleMacro)
            entries.push({
                key: 'clean',
                macro: this.cleanNozzleMacro,
                alias: this.$t('Panels.ExtruderControlPanel.CleanNozzle').toString(),
                canExecute: true,
            })
        return entries
    }

    get showFilamentMacros(): boolean {
        return this.filamentMacros.length > 0
    }

    get showTools(): boolean {
        if (this.toolchangeMacros.length < 1) return false
        return this.$store.state.gui.view.extruder.showTools ?? true
    }

    get showExtrusionFactor(): boolean {
        return this.$store.state.gui.view.extruder.showExtrusionFactor ?? true
    }

    get extruderSteppers(): string[] {
        return Object.keys(this.$store.state.printer)
            .filter((e) => e.startsWith('extruder_stepper '))
            .sort((a, b) => a.localeCompare(b))
    }

    get showPressureAdvance(): boolean {
        return this.$store.state.gui.view.extruder.showPressureAdvance ?? true
    }

    get showFirmwareRetraction(): boolean {
        if (!this.existsFirmwareRetraction) return false
        return this.$store.state.gui.view.extruder.showFirmwareRetraction ?? true
    }

    get showExtruderControl(): boolean {
        return this.$store.state.gui.view.extruder.showExtruderControl ?? true
    }
}
</script>

<style scoped>
.ex {
    container-type: inline-size;
    display: grid;
    padding: 2px 18px 18px;
    font-family: var(--ss-font);
}
.ex__section + .ex__section {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--ss-line-faint);
}
.ex__steppers {
    display: grid;
    gap: 16px;
}
.exm {
    display: grid;
    gap: 6px;
    padding: 8px;
}
.exm__item {
    display: grid;
    gap: 4px;
}
.exm__item :deep(.v-btn),
.exm__item :deep(.ss-btn) {
    width: 100%;
}
.exm__note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 2px 2px;
    color: var(--ss-warning-text);
    font-size: 11.5px;
    line-height: 1.4;
}
</style>
