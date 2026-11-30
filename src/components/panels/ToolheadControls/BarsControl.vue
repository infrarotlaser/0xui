<template>
    <div class="bars">
        <div class="bars__actions">
            <ss-button
                size="sm"
                :icon="icons.House"
                :disabled="isPrinting"
                :loading="loadings.includes('homeAll')"
                :class="homeClass('xyz')"
                @click="doHome">
                {{ $t('Panels.ToolheadControlPanel.ALL') }}
            </ss-button>
            <ss-button
                v-if="enableXYHoming"
                size="sm"
                :icon="icons.House"
                :disabled="isPrinting"
                :loading="loadings.includes('homeXY')"
                :class="homeClass('xy')"
                @click="doHomeXY">
                XY
            </ss-button>
            <ss-button
                v-if="existsQGL"
                size="sm"
                :disabled="isPrinting"
                :loading="loadings.includes('qgl')"
                :class="levelClass(colorQuadGantryLevel)"
                @click="doQGL">
                {{ $t('Panels.ToolheadControlPanel.QGL') }}
            </ss-button>
            <ss-button
                v-if="existsZtilt"
                size="sm"
                :disabled="isPrinting"
                :loading="loadings.includes('zTilt')"
                :class="levelClass(colorZTilt)"
                @click="doZtilt">
                {{ $t('Panels.ToolheadControlPanel.ZTilt') }}
            </ss-button>
            <ss-button
                size="sm"
                icon-only
                :icon="icons.PowerOff"
                :label="$t('Settings.ControlTab.MotorsOff', { isDefault: '' })"
                :disabled="isPrinting"
                :class="homedAxes !== '' ? 'jog-homed' : 'jog-unhomed'"
                @click="doSend('M84')" />
        </div>

        <div v-for="axis in axes" :key="axis.name" class="bars__row" role="group" :aria-label="axis.label">
            <button
                v-for="steps of axis.down"
                :key="`${axis.name}-${steps}`"
                type="button"
                class="bars__btn"
                :disabled="isPrinting"
                :aria-label="`${axis.name} −${steps} mm`"
                @click="doSendMove(`${axis.name}-${steps}`, axis.feedrate)">
                −{{ steps }}
            </button>
            <button
                type="button"
                class="bars__btn bars__home"
                :class="homeClass(axis.name.toLowerCase())"
                :disabled="isPrinting"
                :aria-label="$t('Ss.Toolhead.HomeAxis', { axis: axis.name })"
                @click="axis.home">
                <ss-spinner v-if="loadings.includes(axis.loading)" :size="14" />
                <template v-else>{{ axis.name }}</template>
            </button>
            <button
                v-for="steps of axis.up"
                :key="`${axis.name}+${steps}`"
                type="button"
                class="bars__btn"
                :disabled="isPrinting"
                :aria-label="`${axis.name} +${steps} mm`"
                @click="doSendMove(`${axis.name}+${steps}`, axis.feedrate)">
                +{{ steps }}
            </button>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The "bars" jog style (Mainsail BarsControl): home all / XY, QGL and Z-tilt
 * when present, motors off; then one row per axis, largest step outermost,
 * with the axis' home button in the middle. Home buttons are amber until
 * the axis is homed.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { House, PowerOff } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SsButton from '@/components/ss/SsButton.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

@Component({ components: { SsButton, SsSpinner } })
export default class BarsControl extends Mixins(BaseMixin, ControlMixin) {
    icons = { House, PowerOff }

    get isPrinting(): boolean {
        return ['printing'].includes(this.printer_state)
    }

    get stepsXY(): number[] {
        return [...(this.$store.state.gui.control.stepsXY ?? [])]
    }

    get stepsZ(): number[] {
        return [...(this.$store.state.gui.control.stepsZ ?? [])]
    }

    get axes() {
        const down = (steps: number[]) => [...steps].sort((a, b) => b - a)
        const up = (steps: number[]) => [...steps].sort((a, b) => a - b)
        return [
            {
                name: 'X',
                label: this.$t('Ss.Toolhead.MoveAxis', { axis: 'X' }),
                down: down(this.stepsXY),
                up: up(this.stepsXY),
                feedrate: this.feedrateXY,
                home: this.doHomeX,
                loading: 'homeX',
            },
            {
                name: 'Y',
                label: this.$t('Ss.Toolhead.MoveAxis', { axis: 'Y' }),
                down: down(this.stepsXY),
                up: up(this.stepsXY),
                feedrate: this.feedrateXY,
                home: this.doHomeY,
                loading: 'homeY',
            },
            {
                name: 'Z',
                label: this.$t('Ss.Toolhead.MoveAxis', { axis: 'Z' }),
                down: down(this.stepsZ),
                up: up(this.stepsZ),
                feedrate: this.feedrateZ,
                home: this.doHomeZ,
                loading: 'homeZ',
            },
        ]
    }

    homeClass(axes: string): string {
        return this.homedAxes.includes(axes) ? 'jog-homed' : 'jog-unhomed'
    }

    levelClass(color: string): string {
        return color === 'warning' ? 'jog-unhomed' : 'jog-homed'
    }
}
</script>

<style scoped src="@/components/panels/ToolheadControls/jog.css"></style>
<style scoped>
.bars {
    display: grid;
    gap: 8px;
}
.bars__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-bottom: 4px;
}
.bars__row {
    display: flex;
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.bars__btn {
    display: grid;
    flex: 1 1 0;
    place-items: center;
    min-width: 0;
    height: var(--ss-control);
    padding: 0 2px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 500 12px var(--ss-font);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition:
        background-color 0.12s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.bars__btn + .bars__btn {
    box-shadow: inset 1px 0 0 var(--ss-line-faint);
}
.bars__btn:hover:not(:disabled) {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.bars__btn:active:not(:disabled) {
    background: var(--ss-ink-3);
}
.bars__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.bars__btn:disabled {
    cursor: default;
    opacity: 0.4;
}
.bars__home {
    flex: 0 0 44px;
    font-size: 13px;
    font-weight: 700;
}
</style>
