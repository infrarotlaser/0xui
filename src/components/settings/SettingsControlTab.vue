<template>
    <div class="set-card">
        <div class="set-body">
            <v-form ref="formControlExtruder">
                <!-- TOOLHEAD CONTROL SETTINGS -->
                <div class="d-flex align-center">
                    <ss-icon :icon="icons.Gamepad2" :size="18" style="opacity: 0.7" />
                    <div class="set-title mx-n2">
                        {{ $t('Panels.ToolheadControlPanel.Headline') }}
                    </div>
                    <div class="set-sep" />
                </div>
                <settings-row :title="$t('Settings.ControlTab.Style')">
                    <ss-select v-model="controlStyle" :items="controlStyles" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <template v-if="['circle', 'cross'].includes(controlStyle) && actionOptions.length > 1">
                    <settings-row :title="$t('Settings.ControlTab.OverwriteActionButton')">
                        <ss-select v-model="actionButton" :items="actionOptions" class="set-ctl" />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <settings-row :title="$t('Settings.ControlTab.HideDuringPrint')" :dynamic-slot-width="true">
                    <ss-toggle v-model="hideDuringPrint" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.ControlTab.EnableXYHoming')" :dynamic-slot-width="true">
                    <ss-toggle v-model="enableXYHoming" />
                </settings-row>
                <div class="set-sep" />
                <template v-if="['circle', 'cross'].includes(controlStyle)">
                    <settings-row :title="$t('Settings.ControlTab.InvertXMovement')" :dynamic-slot-width="true">
                        <ss-toggle v-model="reverseX" />
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.ControlTab.InvertYMovement')" :dynamic-slot-width="true">
                        <ss-toggle v-model="reverseY" />
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.ControlTab.InvertZMovement')" :dynamic-slot-width="true">
                        <ss-toggle v-model="reverseZ" />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <settings-row :title="$t('Settings.ControlTab.SpeedXY')">
                    <v-text-field
                        v-model="feedrateXY"
                        type="number"
                        suffix="mm/s"
                        hide-details="auto"
                        :rules="[(v) => v > 0 || $t('Settings.ControlTab.ValueGreaterThan', { value: '0' })]"
                        outlined
                        dense
                        hide-spin-buttons
                        @blur="blurFeedrateXY" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.ControlTab.SpeedZ')">
                    <v-text-field
                        v-model="feedrateZ"
                        type="number"
                        suffix="mm/s"
                        hide-details="auto"
                        :rules="[(v) => v > 0 || $t('Settings.ControlTab.ValueGreaterThan', { value: '0' })]"
                        outlined
                        dense
                        hide-spin-buttons
                        @blur="blurFeedrateZ" />
                </settings-row>
                <div class="set-sep" />
                <!-- CONTROL STYLE CROSS SPECIFICS -->
                <template v-if="controlStyle === 'cross'">
                    <settings-row :title="$t('Settings.ControlTab.MoveDistancesInMm')" :mobile-second-row="true">
                        <v-combobox
                            v-model="stepsAll"
                            hide-selected
                            hide-details="auto"
                            multiple
                            small-chips
                            :deletable-chips="true"
                            append-icon=""
                            type="number"
                            :rules="[
                                (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                                (v) =>
                                    v.length <= 9 ||
                                    $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '9' }),
                            ]"
                            dense
                            outlined
                            hide-spin-buttons />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <!-- CONTROL STYLE CIRCLE SPECIFICS -->
                <template v-else-if="controlStyle === 'circle'">
                    <settings-row :title="$t('Settings.ControlTab.MoveDistancesXYInMm')" :mobile-second-row="true">
                        <v-combobox
                            v-model="stepsCircleXY"
                            hide-selected
                            hide-details="auto"
                            multiple
                            small-chips
                            :deletable-chips="true"
                            append-icon=""
                            type="number"
                            :rules="[
                                (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                                (v) => v.length <= 4 || $t('Settings.ControlTab.MaximumValues', { maximum: '4' }),
                            ]"
                            dense
                            outlined
                            hide-spin-buttons />
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.ControlTab.MoveDistancesZInMm')" :mobile-second-row="true">
                        <v-combobox
                            v-model="stepsCircleZ"
                            hide-selected
                            hide-details="auto"
                            multiple
                            small-chips
                            :deletable-chips="true"
                            append-icon=""
                            type="number"
                            :rules="[
                                (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                                (v) => v.length <= 4 || $t('Settings.ControlTab.MaximumValues', { maximum: '4' }),
                            ]"
                            dense
                            outlined
                            hide-spin-buttons />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <!-- CONTROL STYLE BARS SPECIFICS -->
                <template v-else>
                    <settings-row :title="$t('Settings.ControlTab.MoveDistancesXYInMm')" :mobile-second-row="true">
                        <v-combobox
                            v-model="stepsXY"
                            hide-selected
                            hide-details="auto"
                            multiple
                            small-chips
                            :deletable-chips="true"
                            append-icon=""
                            type="number"
                            :rules="[
                                (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                                (v) =>
                                    v.length <= 3 ||
                                    $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '3' }),
                            ]"
                            dense
                            outlined
                            hide-spin-buttons />
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.ControlTab.MoveDistancesZInMm')" :mobile-second-row="true">
                        <v-combobox
                            v-model="stepsZ"
                            hide-selected
                            hide-details="auto"
                            multiple
                            small-chips
                            :deletable-chips="true"
                            append-icon=""
                            type="number"
                            :rules="[
                                (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                                (v) =>
                                    v.length <= 3 ||
                                    $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '3' }),
                            ]"
                            dense
                            outlined
                            hide-spin-buttons />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <template v-if="klipperReadyForGui && endstop_pin !== null">
                    <settings-row
                        :title="$t('Settings.ControlTab.ZOffsetSaveOption')"
                        :sub-title="$t('Settings.ControlTab.ZOffsetSaveOptionDescription')">
                        <ss-select v-model="offsetZSaveOption" :items="offsetZSaveOptions" class="set-ctl" />
                    </settings-row>
                    <div class="set-sep" />
                </template>
                <settings-row :title="$t('Settings.ControlTab.ZOffsetIncrements')" :mobile-second-row="true">
                    <v-combobox
                        v-model="offsetsZ"
                        hide-selected
                        hide-details="auto"
                        multiple
                        small-chips
                        :deletable-chips="true"
                        append-icon=""
                        type="number"
                        :rules="[
                            (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                            (v) => v.length <= 4 || $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '4' }),
                        ]"
                        dense
                        outlined
                        hide-spin-buttons />
                </settings-row>
                <!-- EXTRUDER CONTROL SETTINGS -->
                <div class="d-flex align-center">
                    <ss-icon :icon="icons.ArrowDownToDot" :size="18" style="opacity: 0.7" />
                    <div class="set-title mx-n2">
                        {{ $t('Panels.ExtruderControlPanel.Headline') }}
                    </div>
                    <div class="set-sep" />
                </div>
                <settings-row :title="$t('Settings.ControlTab.MoveDistancesEInMm')" :mobile-second-row="true">
                    <v-combobox
                        v-model="feedamountsE"
                        hide-selected
                        hide-details="auto"
                        multiple
                        small-chips
                        :deletable-chips="true"
                        append-icon=""
                        type="number"
                        :rules="[
                            (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                            (v) => v.length <= 5 || $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '5' }),
                        ]"
                        dense
                        outlined
                        hide-spin-buttons />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.ControlTab.SpeedEInMms')" :mobile-second-row="true">
                    <v-combobox
                        v-model="feedratesE"
                        hide-selected
                        hide-details="auto"
                        multiple
                        small-chips
                        :deletable-chips="true"
                        append-icon=""
                        type="number"
                        :rules="[
                            (v) => v.length > 0 || $t('Settings.ControlTab.MinimumValues', { minimum: '1' }),
                            (v) => v.length <= 5 || $t('Settings.ControlTab.MaximumValuesVisibility', { maximum: '5' }),
                        ]"
                        dense
                        outlined
                        hide-spin-buttons />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.ControlTab.EstimatedExtrusionInfo')"
                    :sub-title="$t('Settings.ControlTab.EstimatedExtrusionInfoDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="showEstimatedExtrusionInfo" />
                </settings-row>
            </v-form>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Ref } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { ArrowDownToDot, Gamepad2 } from 'lucide'

import ZoffsetMixin from '@/components/mixins/zoffset'

@Component({
    components: { SettingsRow },
})
export default class SettingsControlTab extends Mixins(BaseMixin, ControlMixin, ZoffsetMixin) {
    icons = { ArrowDownToDot, Gamepad2 }

    @Ref() readonly formControlExtruder!: HTMLFormElement

    get controlStyles() {
        return [
            {
                text: this.$t('Settings.ControlTab.Bars'),
                value: 'bars',
            },
            {
                text: this.$t('Settings.ControlTab.Circle'),
                value: 'circle',
            },
            {
                text: this.$t('Settings.ControlTab.Cross'),
                value: 'cross',
            },
        ]
    }

    get controlStyle() {
        return this.$store.state.gui.control.style ?? 'bar'
    }

    set controlStyle(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.style', value: newVal })
    }

    get hideDuringPrint(): boolean {
        return this.$store.state.gui.control.hideDuringPrint ?? false
    }

    set hideDuringPrint(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.hideDuringPrint', value: newVal })
    }

    get actionOptions() {
        const actions = [
            {
                text: this.$t('Settings.ControlTab.MotorsOff', {
                    isDefault: this.defaultActionButton === 'm84' ? this.$t('Settings.ControlTab.IsDefault') : '',
                }),
                value: 'm84',
            },
        ]
        if (this.existsQGL) {
            actions.push({
                text: this.$t('Settings.ControlTab.QuadGantryLevel', {
                    isDefault: this.defaultActionButton === 'qgl' ? this.$t('Settings.ControlTab.IsDefault') : '',
                }),
                value: 'qgl',
            })
        }
        if (this.existsZtilt) {
            actions.push({
                text: this.$t('Settings.ControlTab.ZTiltAdjust', {
                    isDefault: this.defaultActionButton === 'ztilt' ? this.$t('Settings.ControlTab.IsDefault') : '',
                }),
                value: 'ztilt',
            })
        }
        return actions
    }

    get actionButton(): string {
        return this.$store.state.gui.control.actionButton ?? this.defaultActionButton
    }

    set actionButton(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.actionButton', value: newVal })
    }

    get defaultActionButton() {
        return this.$store.getters['gui/getDefaultControlActionButton']
    }

    get enableXYHoming(): boolean {
        return this.$store.state.gui.control.enableXYHoming ?? false
    }

    set enableXYHoming(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.enableXYHoming', value: newVal })
    }

    get reverseX() {
        return this.$store.state.gui.control.reverseX
    }

    set reverseX(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.reverseX', value: newVal })
    }

    get reverseY() {
        return this.$store.state.gui.control.reverseY
    }

    set reverseY(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.reverseY', value: newVal })
    }

    get reverseZ() {
        return this.$store.state.gui.control.reverseZ
    }

    set reverseZ(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.reverseZ', value: newVal })
    }

    get feedrateXY() {
        return this.$store.state.gui.control.feedrateXY
    }

    set feedrateXY(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.feedrateXY', value: newVal })
    }

    get feedrateZ() {
        return this.$store.state.gui.control.feedrateZ
    }

    set feedrateZ(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.feedrateZ', value: newVal })
    }

    get offsetsZ() {
        const steps = this.$store.state.gui.control.offsetsZ
        return steps.sort(function (a: number, b: number) {
            return a - b
        })
    }

    set offsetsZ(steps) {
        // Use a set to prevent adding duplicate entries.
        const absSteps = new Set()
        for (const value of steps) absSteps.add(Math.abs(value))
        this.$store.dispatch('gui/saveSetting', { name: 'control.offsetsZ', value: Array.from(absSteps) })
    }

    get stepsAll() {
        const steps = this.$store.state.gui.control.stepsAll
        return (steps ?? []).sort(function (a: number, b: number) {
            return b - a
        })
    }

    set stepsAll(newVal) {
        const absSteps = []
        for (const value of newVal) absSteps.push(Math.abs(value))
        const steps = absSteps.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.stepsAll', value: steps })
    }

    get stepsXY() {
        const steps = this.$store.state.gui.control.stepsXY
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set stepsXY(newVal) {
        const absSteps = []
        for (const value of newVal) absSteps.push(Math.abs(value))
        const steps = absSteps.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.stepsXY', value: steps })
    }

    get stepsZ() {
        const steps = this.$store.state.gui.control.stepsZ
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set stepsZ(newVal) {
        const absSteps = []
        for (const value of newVal) absSteps.push(Math.abs(value))
        const steps = absSteps.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.stepsZ', value: steps })
    }

    get stepsCircleXY() {
        const steps = this.$store.state.gui.control.stepsCircleXY
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set stepsCircleXY(newVal) {
        const absSteps = []
        for (const value of newVal) absSteps.push(Math.abs(value))
        const steps = absSteps.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.stepsCircleXY', value: steps })
    }

    get stepsCircleZ() {
        const steps = this.$store.state.gui.control.stepsCircleZ
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set stepsCircleZ(newVal) {
        const absSteps = []
        for (const value of newVal) absSteps.push(Math.abs(value))
        const steps = absSteps.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.stepsCircleZ', value: steps })
    }

    get feedamountsE() {
        const steps = this.$store.state.gui.control.extruder.feedamounts
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set feedamountsE(newVal) {
        const absAmounts = []
        for (const value of newVal) absAmounts.push(Math.abs(value))
        const amounts = absAmounts.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.extruder.feedamounts', value: amounts })
    }

    get feedratesE() {
        const steps = this.$store.state.gui.control.extruder.feedrates
        return steps.sort(function (a: number, b: number) {
            return b - a
        })
    }

    set feedratesE(newVal) {
        const absRates = []
        for (const value of newVal) absRates.push(Math.abs(value))
        const rates = absRates.filter(this.onlyUnique)

        this.$store.dispatch('gui/saveSetting', { name: 'control.extruder.feedrates', value: rates })
    }

    get showEstimatedExtrusionInfo() {
        return this.$store.state.gui.control.extruder.showEstimatedExtrusionInfo
    }

    set showEstimatedExtrusionInfo(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.extruder.showEstimatedExtrusionInfo', value: newVal })
    }

    get offsetZSaveOption() {
        return this.$store.state.gui.control.offsetZSaveOption ?? null
    }

    set offsetZSaveOption(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'control.offsetZSaveOption', value: newVal })
    }

    get offsetZSaveOptions() {
        const defaultValue = this.autoSaveZOffsetOption.replace(/Z_OFFSET_APPLY_/g, '')

        const output: { value: string | null; text: string }[] = [
            {
                value: null,
                text: `Auto (${defaultValue})`,
            },
        ]

        if (this.existZOffsetApplyEndstop) {
            output.push({
                value: 'Z_OFFSET_APPLY_ENDSTOP',
                text: 'ENDSTOP',
            })
        }

        if (this.existZOffsetApplyProbe) {
            output.push({
                value: 'Z_OFFSET_APPLY_PROBE',
                text: 'PROBE',
            })
        }

        return output
    }

    blurFeedrateXY() {
        if (!(this.feedrateXY > 0)) this.feedrateXY = 100
    }

    blurFeedrateZ() {
        if (!(this.feedrateZ > 0)) this.feedrateZ = 25
    }

    onlyUnique(value: number, index: number, self: number[]) {
        return self.indexOf(value) === index
    }

    mounted() {
        this.formControlExtruder?.validate()
    }
}
</script>
