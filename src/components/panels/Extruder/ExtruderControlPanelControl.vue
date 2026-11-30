<template>
    <div class="exc">
        <div v-if="blockReason" class="exc__lock" role="status">
            <ss-icon :icon="blockReason.icon" :size="16" />
            <span>
                <template v-for="(line, i) in blockReason.lines">
                    <br v-if="i > 0" :key="`br${i}`" />
                    <span :key="`l${i}`">{{ line }}</span>
                </template>
            </span>
        </div>

        <div class="exc__grid">
            <div class="exc__col">
                <ss-number-field
                    :label="$t('Panels.ExtruderControlPanel.FilamentLength')"
                    name="feedamount"
                    :value="feedamount"
                    :disabled="printerIsPrintingOnly"
                    :output-error-msg="true"
                    :has-spinner="true"
                    :spinner-factor="100"
                    :step="0.01"
                    :min="0.01"
                    :max="maxExtrudeOnlyDistance"
                    :dec="2"
                    unit="mm"
                    @submit="setFeedamount" />
                <ss-segmented
                    v-if="feedamountOptions.length"
                    :value="feedamountOptions.some((o) => o.value === feedamount) ? feedamount : null"
                    :options="feedamountOptions"
                    :disabled="printerIsPrintingOnly"
                    :label="$t('Panels.ExtruderControlPanel.FilamentLength')"
                    block
                    @input="setFeedamount({ value: $event })" />
            </div>
            <div class="exc__col">
                <ss-number-field
                    :label="$t('Panels.ExtruderControlPanel.ExtrusionFeedrate')"
                    name="feedrate"
                    :value="feedrate"
                    :disabled="printerIsPrintingOnly"
                    :output-error-msg="true"
                    :has-spinner="true"
                    :spinner-factor="100"
                    :step="0.01"
                    :min="0.01"
                    :max="null"
                    :dec="2"
                    unit="mm/s"
                    @submit="setFeedrate" />
                <ss-segmented
                    v-if="feedrateOptions.length"
                    :value="feedrateOptions.some((o) => o.value === feedrate) ? feedrate : null"
                    :options="feedrateOptions"
                    :disabled="printerIsPrintingOnly"
                    :label="$t('Panels.ExtruderControlPanel.ExtrusionFeedrate')"
                    block
                    @input="setFeedrate({ value: $event })" />
            </div>
        </div>

        <div class="exc__actions">
            <ss-button
                :icon="icons.ArrowUp"
                :loading="loadings.includes('btnRetract')"
                :disabled="!extrudePossible || tooLargeExtrusion || printerIsPrintingOnly"
                @click="sendRetract">
                {{ $t('Panels.ExtruderControlPanel.Retract') }}
            </ss-button>
            <ss-button
                :icon="icons.ArrowDown"
                :loading="loadings.includes('btnExtrude')"
                :disabled="!extrudePossible || tooLargeExtrusion || printerIsPrintingOnly"
                @click="sendExtrude">
                {{ $t('Panels.ExtruderControlPanel.Extrude') }}
            </ss-button>
        </div>

        <estimated-extrusion-output />
    </div>
</template>

<script lang="ts">
/**
 * Extrude and retract (Mainsail ExtruderControlPanelControl): filament length
 * and feedrate (stored in gui.control.extruder) with their quick picks, the
 * two buttons, and the estimated output. Moves use _CLIENT_LINEAR_MOVE E=… when
 * it exists, else M83/G1 E inside a saved G-code state. Why the buttons are
 * locked (cold, too long for max_extrude_only_distance, printing) is shown
 * as a note instead of upstream's hover-only tooltip.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { ArrowDown, ArrowUp, Info, Ruler, Thermometer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ExtruderMixin from '@/components/mixins/extruder'
import EstimatedExtrusionOutput from '@/components/panels/Extruder/EstimatedExtrusionOutput.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import SsSegmented, { SsSegmentedOption } from '@/components/ss/SsSegmented.vue'
import { parseNumber } from '@/plugins/helpers'

@Component({ components: { EstimatedExtrusionOutput, SsButton, SsIcon, SsNumberField, SsSegmented } })
export default class ExtruderControlPanelControl extends Mixins(BaseMixin, ExtruderMixin) {
    icons = { ArrowDown, ArrowUp }

    get feedamounts(): number[] {
        return this.$store.state.gui.control.extruder?.feedamounts ?? []
    }

    get feedrates(): number[] {
        return this.$store.state.gui.control.extruder?.feedrates ?? []
    }

    /** Ascending like the toolhead's steps (upstream listed them largest first). */
    get feedamountOptions(): SsSegmentedOption[] {
        return [...this.feedamounts].sort((a, b) => a - b).map((value) => ({ value, label: String(value) }))
    }

    get feedrateOptions(): SsSegmentedOption[] {
        return [...this.feedrates].sort((a, b) => a - b).map((value) => ({ value, label: String(value) }))
    }

    get maxExtrudeOnlyDistance(): number {
        return parseNumber(this.activeExtruderSettings?.max_extrude_only_distance, 50)
    }

    get tooLargeExtrusion(): boolean {
        return this.feedamount * this.extrudeFactor > this.maxExtrudeOnlyDistance
    }

    get existsClientLinearMoveMacro(): boolean {
        const macros = this.$store.state.printer?.gcode?.commands ?? {}
        return '_CLIENT_LINEAR_MOVE' in macros
    }

    get blockReason(): { icon: SsIconSource; lines: string[] } | null {
        if (this.printerIsPrintingOnly)
            return { icon: Info, lines: [this.$t('Ss.Extruder.LockedWhilePrinting').toString()] }
        if (!this.extrudePossible)
            return {
                icon: Thermometer,
                lines: [`${this.$t('Panels.ExtruderControlPanel.ExtruderTempTooLow')} ${this.minExtrudeTemp} °C`],
            }
        if (this.tooLargeExtrusion)
            return {
                icon: Ruler,
                lines: [
                    this.$t('Panels.ExtruderControlPanel.TooLargeExtrusion').toString(),
                    `${this.$t('Panels.ExtruderControlPanel.Requested')}: ${this.feedamount * this.extrudeFactor} mm`,
                    `${this.$t('Panels.ExtruderControlPanel.Allowed')}: ${this.maxExtrudeOnlyDistance} mm`,
                ],
            }
        return null
    }

    @Watch('maxExtrudeOnlyDistance', { immediate: true })
    onMaxExtrudeOnlyDistanceChange(): void {
        // Switching to an extruder with a smaller limit clamps the stored length to it
        if (this.feedamount > this.maxExtrudeOnlyDistance) {
            this.setFeedamount({ value: this.maxExtrudeOnlyDistance })
        }
    }

    setFeedamount(params: { value: number | string | null }): void {
        this.$store.dispatch('gui/saveSetting', { name: 'control.extruder.feedamount', value: params.value })
    }

    setFeedrate(params: { value: number | string | null }): void {
        this.$store.dispatch('gui/saveSetting', { name: 'control.extruder.feedrate', value: params.value })
    }

    sendRetract(): void {
        this.sendCommand(this.feedamount * -1, 'btnRetract')
    }

    sendExtrude(): void {
        this.sendCommand(this.feedamount, 'btnExtrude')
    }

    sendCommand(length: number, loading: string): void {
        let gcode =
            `SAVE_GCODE_STATE NAME=_ui_extrude\n` +
            `M83\n` +
            `G1 E${length} F${this.feedrate * 60}\n` +
            `RESTORE_GCODE_STATE NAME=_ui_extrude`

        if (this.existsClientLinearMoveMacro) {
            gcode = `_CLIENT_LINEAR_MOVE E=${length} F=${this.feedrate * 60}`
        }

        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading })
    }
}
</script>

<style scoped>
.exc {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.exc__lock {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.exc__lock :deep(.ss-icon) {
    flex: none;
    margin-top: 1px;
    color: var(--ss-warning-text);
}
.exc__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}
.exc__col {
    display: grid;
    gap: 8px;
    align-content: start;
    min-width: 0;
}
.exc__actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}
@container (max-width: 470px) {
    .exc__grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
