<template>
    <div class="jog">
        <div class="pad" role="group" :aria-label="$t('Ss.Toolhead.MoveAxis', { axis: 'XY' })">
            <i />
            <button
                type="button"
                class="pb"
                :disabled="!canMove(yAxisHomed)"
                :aria-label="`Y ${reverseY ? '−' : '+'}`"
                @click="doSendMove(`Y${reverseY ? '-' : '+'}${stepSize}`, feedrateXY)">
                <ss-icon :icon="icons.ChevronUp" :size="20" />
            </button>
            <i />
            <button
                type="button"
                class="pb"
                :disabled="!canMove(xAxisHomed)"
                :aria-label="`X ${!reverseX ? '−' : '+'}`"
                @click="doSendMove(`X${!reverseX ? '-' : '+'}${stepSize}`, feedrateXY)">
                <ss-icon :icon="icons.ChevronLeft" :size="20" />
            </button>
            <button
                type="button"
                class="pb pb--home"
                :class="homeClass('xyz')"
                :disabled="isPrinting"
                :aria-label="$t('Ss.Toolhead.HomeAll')"
                :title="$t('Ss.Toolhead.HomeAll')"
                @click="doHome">
                <ss-spinner v-if="loadings.includes('homeAll')" :size="16" />
                <ss-icon v-else :icon="icons.House" :size="18" />
            </button>
            <button
                type="button"
                class="pb"
                :disabled="!canMove(xAxisHomed)"
                :aria-label="`X ${reverseX ? '−' : '+'}`"
                @click="doSendMove(`X${reverseX ? '-' : '+'}${stepSize}`, feedrateXY)">
                <ss-icon :icon="icons.ChevronRight" :size="20" />
            </button>
            <i />
            <button
                type="button"
                class="pb"
                :disabled="!canMove(yAxisHomed)"
                :aria-label="`Y ${!reverseY ? '−' : '+'}`"
                @click="doSendMove(`Y${!reverseY ? '-' : '+'}${stepSize}`, feedrateXY)">
                <ss-icon :icon="icons.ChevronDown" :size="20" />
            </button>
            <i />
        </div>

        <div class="zpill" role="group" :aria-label="$t('Ss.Toolhead.MoveAxis', { axis: 'Z' })">
            <button
                type="button"
                class="pb"
                :disabled="!canMove(zAxisHomed)"
                :aria-label="`Z ${reverseZ ? '−' : '+'}`"
                @click="doSendMove(`Z${reverseZ ? '-' : '+'}${stepSize}`, feedrateZ)">
                <ss-icon :icon="icons.ChevronUp" :size="20" />
            </button>
            <button
                type="button"
                class="pb pb--home"
                :class="homeClass('z')"
                :disabled="isPrinting"
                :aria-label="$t('Ss.Toolhead.HomeAxis', { axis: 'Z' })"
                @click="doHomeZ">
                <ss-spinner v-if="loadings.includes('homeZ')" :size="16" />
                <template v-else>Z</template>
            </button>
            <button
                type="button"
                class="pb"
                :disabled="!canMove(zAxisHomed)"
                :aria-label="`Z ${!reverseZ ? '−' : '+'}`"
                @click="doSendMove(`Z${!reverseZ ? '-' : '+'}${stepSize}`, feedrateZ)">
                <ss-icon :icon="icons.ChevronDown" :size="20" />
            </button>
        </div>

        <div class="jog__side">
            <template v-if="stepsReversed.length > 0">
                <span class="jog__label">{{ $t('Ss.Toolhead.StepMm') }}</span>
                <ss-segmented
                    :key="`all-steps-${stepsReversed.join('_')}`"
                    :value="selectedCrossStep"
                    :options="stepOptions"
                    :disabled="isPrinting"
                    :label="$t('Ss.Toolhead.StepMm')"
                    block
                    @input="selectedCrossStep = $event" />
            </template>
            <div v-else class="jog__warn">
                {{ $t('Panels.ToolheadControlPanel.PleaseConfigureSteps') }}
                <button type="button" class="jog__link" @click="openControlSettings">
                    {{ $t('Panels.ToolheadControlPanel.SettingsInterfaceControl') }}
                </button>
            </div>
            <div class="jog__actions">
                <template v-if="!enableXYHoming">
                    <ss-button
                        :disabled="isPrinting"
                        :loading="loadings.includes('homeX')"
                        :class="homeClass('x')"
                        :icon="icons.House"
                        @click="doHomeX">
                        X
                    </ss-button>
                    <ss-button
                        :disabled="isPrinting"
                        :loading="loadings.includes('homeY')"
                        :class="homeClass('y')"
                        :icon="icons.House"
                        @click="doHomeY">
                        Y
                    </ss-button>
                </template>
                <ss-button
                    v-else
                    :disabled="isPrinting"
                    :loading="loadings.includes('homeXY')"
                    :class="homeClass('xy')"
                    :icon="icons.House"
                    @click="doHomeXY">
                    XY
                </ss-button>
                <ss-button
                    v-if="actionButton === 'qgl'"
                    :disabled="isPrinting"
                    :loading="loadings.includes('qgl')"
                    :class="levelClass(colorQuadGantryLevel)"
                    :icon="icons.Layers"
                    @click="doQGL">
                    {{ $t('Panels.ToolheadControlPanel.QGL') }}
                </ss-button>
                <ss-button
                    v-else-if="actionButton === 'ztilt'"
                    :disabled="isPrinting"
                    :loading="loadings.includes('zTilt')"
                    :class="levelClass(colorZTilt)"
                    :icon="icons.Layers"
                    @click="doZtilt">
                    {{ $t('Panels.ToolheadControlPanel.ZTilt') }}
                </ss-button>
                <ss-button
                    v-else
                    :disabled="isPrinting"
                    :class="homedAxes !== '' ? 'jog-homed' : 'jog-unhomed'"
                    :icon="icons.PowerOff"
                    @click="doSend('M84')">
                    {{ $t('Ss.Toolhead.MotorsOff') }}
                </ss-button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The "cross" jog style (Mainsail CrossControl), drawn as the redesign's XY
 * pad and Z pill: arrows move by the selected step (honoring the reverse
 * settings), the pad's center homes all, the pill's homes Z; beside them the
 * step sizes, X/Y (or XY) homing and the action button (QGL, Z-tilt or motors
 * off). Arrows wait for their axis to be homed, as upstream.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, House, Layers, PowerOff } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSegmented, { SsSegmentedOption } from '@/components/ss/SsSegmented.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'
import { EventBus, OPEN_SETTINGS } from '@/plugins/eventBus'

@Component({ components: { SsButton, SsIcon, SsSegmented, SsSpinner } })
export default class CrossControl extends Mixins(BaseMixin, ControlMixin) {
    icons = { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, House, Layers, PowerOff }

    get isPrinting(): boolean {
        return ['printing'].includes(this.printer_state)
    }

    /** Index into stepsReversed (Mainsail stores the index, not the size). */
    get selectedCrossStep(): number | null {
        return this.$store.state.gui.control.selectedCrossStep ?? null
    }

    set selectedCrossStep(newVal: number | null) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.selectedCrossStep', value: newVal })
    }

    get stepSize(): number {
        return this.stepsReversed[this.selectedCrossStep ?? -1]
    }

    get reverseX(): boolean {
        return this.$store.state.gui.control.reverseX
    }

    get reverseY(): boolean {
        return this.$store.state.gui.control.reverseY
    }

    get reverseZ(): boolean {
        return this.$store.state.gui.control.reverseZ
    }

    get stepsAll(): number[] {
        return this.$store.state.gui.control?.stepsAll ?? []
    }

    /** Despite the name (kept from upstream) these are ascending. */
    get stepsReversed(): number[] {
        return Array.from(new Set([...(this.stepsAll ?? [])])).sort((a, b) => a - b)
    }

    get stepOptions(): SsSegmentedOption[] {
        return this.stepsReversed.map((step, index) => ({ value: index, label: String(step) }))
    }

    canMove(axisHomed: boolean): boolean {
        return axisHomed && this.stepSize !== undefined && !this.isPrinting
    }

    homeClass(axes: string): string {
        return this.homedAxes.includes(axes) ? 'jog-homed' : 'jog-unhomed'
    }

    levelClass(color: string): string {
        return color === 'warning' ? 'jog-unhomed' : 'jog-homed'
    }

    openControlSettings(): void {
        EventBus.$emit(OPEN_SETTINGS, 'control')
    }
}
</script>

<style scoped src="@/components/panels/ToolheadControls/jog.css"></style>
<style scoped>
/* A 3×3 grid in a circle and a Z pill of the same height, so every button
   sits on one grid and every glyph is centered in its own box */
.jog {
    --pb: 38px;
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 14px;
    align-items: center;
    font-family: var(--ss-font);
}
@media (pointer: coarse) {
    .jog {
        --pb: 44px;
    }
}
.pad {
    display: grid;
    grid-template: repeat(3, var(--pb)) / repeat(3, var(--pb));
    gap: 4px;
    place-content: center;
    width: calc(var(--pb) * 3 + 26px);
    height: calc(var(--pb) * 3 + 26px);
    border-radius: 50%;
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.pad > i {
    display: block;
}
.zpill {
    display: grid;
    grid-template-rows: repeat(3, var(--pb));
    gap: 4px;
    place-content: center;
    width: calc(var(--pb) + 8px);
    height: calc(var(--pb) * 3 + 26px);
    border-radius: calc(var(--pb) / 2 + 4px);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.pb {
    display: grid;
    place-items: center;
    width: var(--pb);
    height: var(--pb);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ss-icon);
    font: 600 12px/1 var(--ss-font);
    cursor: pointer;
    transition:
        background-color 0.15s ease,
        opacity 0.15s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.pb:active:not(:disabled) {
    background: var(--ss-ink-3);
    transform: scale(0.88);
}
@media (hover: hover) {
    .pb:hover:not(:disabled) {
        background: var(--ss-ink-2);
        color: var(--ss-text-strong);
    }
}
.pb:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.pb:disabled {
    cursor: default;
    opacity: 0.35;
}
.pb--home {
    box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.35),
        inset 0 0 0 0.5px rgba(255, 255, 255, 0.08);
}
.jog__side {
    display: grid;
    gap: 10px;
    align-content: center;
    min-width: 0;
}
.jog__label {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 500;
}
.jog__actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
    gap: 8px;
}
.jog__warn {
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.jog__link {
    display: block;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    cursor: pointer;
}
@container (max-width: 480px) {
    .jog {
        grid-template-columns: auto auto;
        justify-content: center;
    }
    .jog__side {
        grid-column: 1 / -1;
    }
}
</style>
