<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :icon="icons.Move"
        :title="$t('Panels.ToolheadControlPanel.Headline')"
        collapsible
        card-class="toolhead-control-panel"
        :menu-items="menuItems">
        <template #buttons-title>
            <ss-badge v-if="homedAxes !== 'xyz'" tone="warning" dot>{{ $t('Ss.Toolhead.NotHomed') }}</ss-badge>
        </template>

        <div class="th">
            <move-to-control />
            <section v-if="axisControlVisible" class="th__section">
                <component :is="`${controlStyle}-control`" />
            </section>
            <!-- While printing, Z offset and speed factor live in the print card (StatusPanelTune) -->
            <section v-if="showZOffset && !printerIsPrinting" class="th__section th__section--line">
                <zoffset-control />
            </section>
            <section v-if="showSpeedFactor && !printerIsPrinting" class="th__section th__section--line">
                <tool-slider
                    :label="$t('Panels.ToolheadControlPanel.SpeedFactor')"
                    :icon="icons.Gauge"
                    :target="speedFactor"
                    :min="1"
                    :max="200"
                    :multi="100"
                    :step="5"
                    :dynamic-range="true"
                    :has-input-field="true"
                    command="M220"
                    attribute-name="S" />
            </section>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Toolhead (Mainsail ToolheadControlPanel): position and move-to fields, the
 * jog controls in the chosen style (bars, cross or circle), Z offset baby
 * steps and the speed factor. The "more" menu holds the calibration commands
 * Klipper offers; the cog toggles which parts show.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Gauge, Move, PowerOff, RotateCcw, RotateCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import BarsControl from '@/components/panels/ToolheadControls/BarsControl.vue'
import CircleControl from '@/components/panels/ToolheadControls/CircleControl.vue'
import CrossControl from '@/components/panels/ToolheadControls/CrossControl.vue'
import MoveToControl from '@/components/panels/ToolheadControls/MoveToControl.vue'
import { showPartItems } from '@/components/ss/utils/menuItems'
import ZoffsetControl from '@/components/panels/ToolheadControls/ZoffsetControl.vue'
import ToolSlider from '@/components/inputs/ToolSlider.vue'
import SsBadge from '@/components/ss/SsBadge.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: {
        BarsControl,
        CircleControl,
        CrossControl,
        MoveToControl,
        SsBadge,
        SsPanel,
        ToolSlider,
        ZoffsetControl,
    },
})
export default class ToolheadControlPanel extends Mixins(BaseMixin, ControlMixin) {
    icons = { Gauge, Move }

    get controlStyle(): string {
        return this.$store.state.gui.control.style ?? 'bars'
    }

    get speedFactor(): number {
        return this.$store.state.printer?.gcode_move?.speed_factor ?? 1
    }

    get isPrinting(): boolean {
        return ['printing'].includes(this.printer_state)
    }

    get axisControlVisible(): boolean {
        if (!this.showControl) return false

        return !(this.isPrinting && (this.$store.state.gui.control.hideDuringPrint ?? false))
    }

    get showButtons(): boolean {
        if (this.controlStyle !== 'bars' && (this.existsZtilt || this.existsQGL)) return true

        return this.existsBedScrews || this.existsBedTilt || this.existsDeltaCalibrate || this.existsScrewsTilt
    }

    get showControl(): boolean {
        return this.$store.state.gui.view.toolhead.showControl ?? true
    }

    get showZOffset(): boolean {
        return this.$store.state.gui.view.toolhead.showZOffset ?? true
    }

    get showSpeedFactor(): boolean {
        return this.$store.state.gui.view.toolhead.showSpeedFactor ?? true
    }

    /** The panel menu: upstream's 3-dot calibration list (off while printing), then which parts show. */
    get menuItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        const calibration = this.showButtons
            ? this.calibrationItems.map((item) => (item.divider ? item : { ...item, disabled: this.isPrinting }))
            : []
        const parts = showPartItems(this.$store, t, 'view.toolhead', this.$store.state.gui.view.toolhead ?? {}, [
            { key: 'showPosition', label: 'Panels.ToolheadControlPanel.PositionOutput' },
            { key: 'showCoordinates', label: 'Panels.ToolheadControlPanel.CoordinateFields' },
            { key: 'showControl', label: 'Panels.ToolheadControlPanel.ControlButtons' },
            { key: 'showZOffset', label: 'Panels.ToolheadControlPanel.ZOffset' },
            { key: 'showSpeedFactor', label: 'Panels.ToolheadControlPanel.SpeedFactor' },
        ])
        return [
            ...calibration,
            ...(calibration.length ? [{ divider: true }] : []),
            { header: true, label: t('Ss.Show') },
            ...parts,
        ]
    }

    /** Upstream's 3-dot menu: the style's own action button is left out, the rest always shows. */
    get calibrationItems(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        const notBars = this.controlStyle !== 'bars'
        if (notBars && this.actionButton !== 'm84')
            items.push({
                label: this.$t('Settings.ControlTab.MotorsOff', { isDefault: '' }).toString(),
                icon: PowerOff,
                hint: 'M84',
                action: () => this.doSend('M84'),
            })
        if (notBars && this.existsZtilt && this.actionButton !== 'ztilt')
            items.push({ label: 'Z-Tilt Adjust', hint: 'Z_TILT_ADJUST', action: this.doZtilt })
        if (notBars && this.existsQGL && this.actionButton !== 'qgl')
            items.push({ label: 'Quad Gantry Level', hint: 'QUAD_GANTRY_LEVEL', action: this.doQGL })

        const special: SsMenuItem[] = []
        if (this.existsBedTilt)
            special.push({ label: 'Bed tilt calibrate', action: () => this.doSend('BED_TILT_CALIBRATE') })
        if (this.existsBedScrews)
            special.push({ label: 'Bed screws adjust', action: () => this.doSend('BED_SCREWS_ADJUST') })
        if (this.existsDeltaCalibrate)
            special.push({ label: 'Delta calibrate', action: () => this.doSend('DELTA_CALIBRATE') })
        if (this.existsScrewsTilt)
            special.push(
                { label: 'Screws tilt calculate', action: () => this.doSend('SCREWS_TILT_CALCULATE') },
                {
                    label: 'Screws tilt calculate',
                    hint: 'CW',
                    icon: RotateCw,
                    action: () => this.doSend('SCREWS_TILT_CALCULATE DIRECTION=CW'),
                },
                {
                    label: 'Screws tilt calculate',
                    hint: 'CCW',
                    icon: RotateCcw,
                    action: () => this.doSend('SCREWS_TILT_CALCULATE DIRECTION=CCW'),
                }
            )

        if (items.length && special.length) items.push({ divider: true })
        return [...items, ...special]
    }
}
</script>

<style scoped>
.th {
    container-type: inline-size;
    display: grid;
    gap: 16px;
    padding: 2px 18px 18px;
}
.th__section--line {
    padding-top: 16px;
    border-top: 1px solid var(--ss-line-faint);
}
</style>
