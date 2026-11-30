<template>
    <div v-if="showSpeed || showFlow || showZOffset" class="tune">
        <div v-if="showSpeed" class="tune__item">
            <span class="tune__label">{{ $t('Panels.ToolheadControlPanel.SpeedFactor') }}</span>
            <div class="tune__stepper">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Minus"
                    :label="`${$t('Panels.ToolheadControlPanel.SpeedFactor')} −`"
                    :disabled="speed <= 1"
                    @click="setSpeed(speed - SPEED_STEP)" />
                <span class="tune__value"><ss-roll :value="`${speed}%`" /></span>
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Plus"
                    :label="`${$t('Panels.ToolheadControlPanel.SpeedFactor')} +`"
                    @click="setSpeed(speed + SPEED_STEP)" />
            </div>
        </div>
        <div v-if="showFlow" class="tune__item">
            <span class="tune__label">{{ $t('Panels.ExtruderControlPanel.ExtrusionFactor') }}</span>
            <div class="tune__stepper">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Minus"
                    :label="`${$t('Panels.ExtruderControlPanel.ExtrusionFactor')} −`"
                    :disabled="flow <= 1"
                    @click="setFlow(flow - 1)" />
                <span class="tune__value"><ss-roll :value="`${flow}%`" /></span>
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Plus"
                    :label="`${$t('Panels.ExtruderControlPanel.ExtrusionFactor')} +`"
                    :disabled="flow >= FLOW_MAX"
                    @click="setFlow(flow + 1)" />
            </div>
        </div>
        <div v-if="showZOffset" class="tune__item">
            <div class="tune__label tune__label--row">
                <span>{{ $t('Panels.ZoffsetPanel.Headline') }}</span>
                <ss-menu :items="zMenu" :label="$t('Panels.ZoffsetPanel.Headline')" :width="220">
                    <template #activator="{ on, attrs, open }">
                        <button type="button" class="tune__step" :data-open="open ? '' : null" v-bind="attrs" v-on="on">
                            ±{{ zStep }}
                        </button>
                    </template>
                </ss-menu>
            </div>
            <div class="tune__stepper">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.ArrowDown"
                    :label="`${$t('Panels.ZoffsetPanel.Headline')} −${zStep}`"
                    :loading="loadings.includes('babyStepDown')"
                    @click="babyStep(-1)" />
                <span class="tune__value"><ss-roll :value="zOffsetText" /></span>
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.ArrowUp"
                    :label="`${$t('Panels.ZoffsetPanel.Headline')} +${zStep}`"
                    :loading="loadings.includes('babyStepUp')"
                    @click="babyStep(1)" />
            </div>
        </div>

        <ss-dialog v-model="saveOffsetDialog" :title="$t('Panels.ZoffsetPanel.SaveInfoHeadline')" :width="320">
            {{
                printerIsPrinting
                    ? $t('Panels.ZoffsetPanel.SaveInfoDescriptionPrint')
                    : $t('Panels.ZoffsetPanel.SaveInfoDescription')
            }}
            <template #actions>
                <template v-if="printerIsPrinting">
                    <ss-button variant="primary" @click="saveOffsetDialog = false">
                        {{ $t('Panels.ZoffsetPanel.Ok') }}
                    </ss-button>
                </template>
                <template v-else>
                    <ss-button variant="ghost" @click="saveOffsetDialog = false">
                        {{ $t('Panels.ZoffsetPanel.Later') }}
                    </ss-button>
                    <ss-button variant="primary" :loading="loadings.includes('topbarSaveConfig')" @click="saveConfig">
                        {{ $t('Ss.Shell.SaveConfig') }}
                    </ss-button>
                </template>
            </template>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
/**
 * Live adjustments in the print card while printing or paused: speed factor
 * (M220), extrusion factor (M221) and Z offset baby steps. They honor the
 * Toolhead/Extruder panels' show settings and send exactly what Mainsail's
 * ToolSlider and ZoffsetControl send.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ArrowDown, ArrowUp, Minus, Plus, RotateCcw, Save } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ZoffsetMixin from '@/components/mixins/zoffset'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsRoll from '@/components/ss/SsRoll.vue'

@Component({ components: { SsButton, SsDialog, SsMenu, SsRoll } })
export default class StatusPanelTune extends Mixins(BaseMixin, ZoffsetMixin) {
    icons = { ArrowDown, ArrowUp, Minus, Plus }
    SPEED_STEP = 5
    FLOW_MAX = 200
    saveOffsetDialog = false
    zStepChoice: number | null = null

    get showSpeed(): boolean {
        return this.$store.state.gui.view.toolhead?.showSpeedFactor ?? true
    }

    get showFlow(): boolean {
        return this.$store.state.gui.view.extruder?.showExtrusionFactor ?? true
    }

    get showZOffset(): boolean {
        return this.$store.state.gui.view.toolhead?.showZOffset ?? true
    }

    get speed(): number {
        return Math.round((this.$store.state.printer.gcode_move?.speed_factor ?? 1) * 100)
    }

    get flow(): number {
        return Math.round((this.$store.state.printer.gcode_move?.extrude_factor ?? 1) * 100)
    }

    get offsetsZ(): number[] {
        return this.$store.state.gui.control.offsetsZ ?? [0.005, 0.01, 0.025, 0.05]
    }

    get zStep(): number {
        if (this.zStepChoice !== null && this.offsetsZ.includes(this.zStepChoice)) return this.zStepChoice
        return [...this.offsetsZ].sort((a, b) => a - b)[Math.min(1, this.offsetsZ.length - 1)] ?? 0.01
    }

    get zOffsetText(): string {
        const v = this.z_gcode_offset
        return (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(3)
    }

    get homedAxes(): string {
        return this.$store.state.printer.toolhead?.homed_axes ?? ''
    }

    get zMenu(): SsMenuItem[] {
        const steps: SsMenuItem[] = [...this.offsetsZ]
            .sort((a, b) => a - b)
            .map((v) => ({ label: `±${v} mm`, selected: v === this.zStep, action: () => (this.zStepChoice = v) }))
        const extra: SsMenuItem[] = []
        if (this.z_gcode_offset !== 0)
            extra.push({
                label: this.$t('Panels.ZoffsetPanel.Clear') as string,
                icon: RotateCcw,
                action: this.clearZOffset,
            })
        if (this.showSaveButton)
            extra.push({ label: this.$t('Buttons.Save') as string, icon: Save, action: this.saveZOffset })
        return extra.length ? [...steps, { divider: true }, ...extra] : steps
    }

    send(gcode: string, loading?: string): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, loading ? { loading } : undefined)
    }

    setSpeed(value: number): void {
        this.send(`M220 S${Math.max(1, value).toFixed(0)}`)
    }

    setFlow(value: number): void {
        this.send(`M221 S${Math.min(this.FLOW_MAX, Math.max(1, value)).toFixed(0)}`)
    }

    babyStep(direction: 1 | -1): void {
        const move = this.homedAxes === 'xyz' ? ' MOVE=1' : ''
        const sign = direction > 0 ? '+' : '-'
        this.send(
            `SET_GCODE_OFFSET Z_ADJUST=${sign}${this.zStep}${move}`,
            direction > 0 ? 'babyStepUp' : 'babyStepDown'
        )
    }

    clearZOffset(): void {
        this.send('SET_GCODE_OFFSET Z=0' + (this.homedAxes === 'xyz' ? ' MOVE=1' : ''), 'babySteppingClear')
    }

    saveZOffset(): void {
        const gcode = this.$store.state.gui.control.offsetZSaveOption ?? this.autoSaveZOffsetOption
        this.send(gcode)
        this.saveOffsetDialog = true
    }

    saveConfig(): void {
        this.send('SAVE_CONFIG', 'topbarSaveConfig')
        this.saveOffsetDialog = false
    }
}
</script>

<style scoped>
.tune {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
    padding-top: 16px;
    border-top: 1px solid var(--ss-line-faint);
}
.tune__item {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.tune__label {
    color: var(--ss-text);
    font-size: 12px;
}
.tune__label--row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}
.tune__step {
    height: 22px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-text);
    font: 500 11px/1 var(--ss-font);
    cursor: pointer;
}
.tune__step[data-open],
.tune__step:hover {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.tune__stepper {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    height: var(--ss-control);
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-2);
}
.tune__value {
    text-align: center;
    font-size: 14px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
@media (pointer: coarse) {
    .tune__step {
        height: 32px;
    }
}
</style>
