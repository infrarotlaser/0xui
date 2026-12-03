<template>
    <div class="gd">
        <p class="gd__note">{{ spoolmanSupportOutput }}</p>

        <div class="gd__grid">
            <div class="gd__fields">
                <div class="gd__row">
                    <label v-if="!hideSpoolmanSwitch" class="gd__switch">
                        <ss-toggle
                            :value="useSpoolman"
                            :label="$t('Panels.MmuPanel.GateMapDialog.Spoolman')"
                            @input="onUseSpoolman" />
                        <span>{{ $t('Panels.MmuPanel.GateMapDialog.Spoolman') }}</span>
                    </label>
                    <ss-text-field
                        class="gd__grow"
                        :value="spoolIdInput !== null ? spoolIdInput : spoolId"
                        type="number"
                        inputmode="numeric"
                        :label="$t('Panels.MmuPanel.GateMapDialog.SpoolmanId')"
                        :error="spoolIdError"
                        :disabled="disableSpoolId"
                        @input="onSpoolIdInput" />
                </div>

                <ss-text-field
                    :value="filamentName"
                    :label="$t('Panels.MmuPanel.GateMapDialog.FilamentName')"
                    :disabled="disableFilamentFields"
                    @input="filamentName = $event.trim()">
                    <template v-if="!disableFilamentFields && filamentName" #append>
                        <ss-button
                            variant="ghost"
                            size="sm"
                            icon-only
                            :icon="icons.X"
                            :label="$t('Ss.Mmu.Clear')"
                            @click="filamentName = null" />
                    </template>
                </ss-text-field>

                <div class="gd__row">
                    <ss-text-field
                        class="gd__grow"
                        :value="filamentMaterial"
                        :label="$t('Panels.MmuPanel.GateMapDialog.Material')"
                        :disabled="disableFilamentFields"
                        @input="filamentMaterial = $event.trim()">
                        <template v-if="!disableFilamentFields && filamentMaterial" #append>
                            <ss-button
                                variant="ghost"
                                size="sm"
                                icon-only
                                :icon="icons.X"
                                :label="$t('Ss.Mmu.Clear')"
                                @click="filamentMaterial = null" />
                        </template>
                    </ss-text-field>
                    <ss-text-field
                        class="gd__temp"
                        :value="tempInput !== null ? tempInput : filamentTemperature"
                        type="number"
                        inputmode="numeric"
                        :label="$t('Panels.MmuPanel.GateMapDialog.Temperature')"
                        :error="temperatureError"
                        :disabled="disableFilamentFields"
                        @input="onTemperatureInput">
                        <template #append><span class="gd__unit">°C</span></template>
                    </ss-text-field>
                </div>

                <div class="gd__sep" />

                <label class="gd__switch">
                    <ss-toggle :value="gateStatusSwitch" :label="gateStatusLabel" @input="gateStatusSwitch = $event" />
                    <span>{{ gateStatusLabel }}</span>
                </label>

                <div class="gd__speed">
                    <div class="gd__speed-head">
                        <ss-icon :icon="icons.Gauge" :size="15" class="gd__speed-icon" />
                        <span class="gd__speed-label">{{ $t('Panels.MmuPanel.GateMapDialog.LoadSpeed') }}</span>
                        <span class="gd__speed-value">{{ speedOverride }} %</span>
                        <ss-button
                            v-if="speedOverride !== 100"
                            variant="ghost"
                            size="sm"
                            icon-only
                            :icon="icons.RotateCcw"
                            :label="$t('Ss.Reset')"
                            @click="resetSpeed" />
                    </div>
                    <div class="gd__speed-ctl">
                        <ss-button
                            variant="ghost"
                            size="sm"
                            icon-only
                            :icon="icons.Minus"
                            :label="$t('Ss.Decrease', { label: $t('Panels.MmuPanel.GateMapDialog.LoadSpeed') })"
                            :disabled="speedOverride <= FILAMENT_SPEED_OVERRIDE_MIN"
                            @click="decrementSpeed" />
                        <ss-slider
                            class="gd__slider"
                            :value="speedOverride"
                            :min="FILAMENT_SPEED_OVERRIDE_MIN"
                            :max="FILAMENT_SPEED_OVERRIDE_MAX"
                            :label="$t('Panels.MmuPanel.GateMapDialog.LoadSpeed')"
                            @input="speedOverride = $event" />
                        <ss-button
                            variant="ghost"
                            size="sm"
                            icon-only
                            :icon="icons.Plus"
                            :label="$t('Ss.Increase', { label: $t('Panels.MmuPanel.GateMapDialog.LoadSpeed') })"
                            :disabled="speedOverride >= FILAMENT_SPEED_OVERRIDE_MAX"
                            @click="incrementSpeed" />
                    </div>
                </div>
            </div>

            <div class="gd__side">
                <div v-if="!useSpoolman" class="gd__picker">
                    <ss-color-wheel
                        :value="picker.hex"
                        :size="168"
                        :label="$t('Ss.CustomColor')"
                        @input="onPicker({ hex: $event })" />
                    <label class="gd__slider-row">
                        <span class="gd__label">{{ $t('Ss.Misc.BrightnessLabel') }}</span>
                        <ss-slider
                            :value="Math.round(picker.value * 100)"
                            :min="0"
                            :max="100"
                            :label="$t('Ss.Misc.BrightnessLabel')"
                            @input="onPicker({ value: $event / 100 })" />
                    </label>
                    <label class="gd__slider-row">
                        <span class="gd__label">{{ $t('Ss.Mmu.Opacity') }}</span>
                        <ss-slider
                            :value="Math.round(picker.alpha * 100)"
                            :min="0"
                            :max="100"
                            :label="$t('Ss.Mmu.Opacity')"
                            @input="onPicker({ alpha: $event / 100 })" />
                    </label>
                    <ss-swatches
                        :colors="swatches"
                        :value="pickerHexa.slice(0, 7)"
                        :off-option="false"
                        :custom-option="false"
                        :label="$t('Ss.Misc.Presets')"
                        @input="onSwatch" />
                    <div class="gd__color">
                        <span class="gd__chip" :style="{ '--c': pickerHexa }" />
                        <code class="gd__hexa">{{ pickerHexa }}</code>
                    </div>
                </div>
                <div v-else class="gd__spool">
                    <div :class="{ 'gd__spool--none': !spoolIdExists }">
                        <spool-icon
                            class="gd__spool-icon"
                            height="120"
                            :color="spoolmanColor"
                            :multi-color-hexes="spoolmanSpool?.filament?.multi_color_hexes"
                            :multi-color-direction="spoolmanSpool?.filament?.multi_color_direction"
                            @click-spool="showSpoolmanSpoolChooserDialog = true" />
                        <div class="gd__spool-used">
                            {{ $t('Panels.SpoolmanPanel.LastUsed') }}: {{ spoolmanLastUsed }}
                        </div>
                        <div class="gd__spool-weight">
                            <strong>{{ spoolmanRemainingWeight }}</strong>
                            <small>/ {{ spoolmanTotalWeight }}</small>
                        </div>
                    </div>
                    <ss-button :icon="icons.Disc3" @click="showSpoolmanSpoolChooserDialog = true">
                        {{ $t('Panels.MmuPanel.GateMapDialog.ChooseSpool') }}
                    </ss-button>
                </div>
            </div>
        </div>

        <!-- SPOOLMAN (ADAPTED) SPOOL SELECTOR -->
        <spoolman-change-spool-dialog
            v-model="showSpoolmanSpoolChooserDialog"
            :set-active-spool="false"
            @select-spool="selectSpoolmanSpool" />
    </div>
</template>

<script lang="ts">
/**
 * One gate's filament (Mainsail MmuEditGateMapDialogGateDetails): Spoolman
 * spool id, name, material, temperature, availability, load speed override,
 * and its color (wheel with brightness and opacity, presets) or the Spoolman
 * spool. Every change sends `MMU_GATE_MAP GATE=<n> <ATTR>=<value> QUIET=1`,
 * typing and dragging debounced 500 ms like upstream.
 */
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import { Disc3, Gauge, Minus, Plus, RotateCcw, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    GATE_EMPTY,
    GATE_AVAILABLE,
    GATE_AVAILABLE_FROM_BUFFER,
    GATE_UNKNOWN,
    FILAMENT_SPEED_OVERRIDE_MIN,
    FILAMENT_SPEED_OVERRIDE_MAX,
} from '@/components/mixins/mmu'
import type { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsColorWheel from '@/components/ss/SsColorWheel.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsSwatches, { SsSwatch } from '@/components/ss/SsSwatches.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import SpoolIcon from '@/components/ui/SpoolIcon.vue'
import { joinHexa, MmuHexaParts, splitHexa } from '@/components/panels/Mmu/mmuHelpers'

/** Filament colors people load most, as presets. */
const SWATCHES: [string, string][] = [
    ['#000000', 'Black'],
    ['#FFFFFF', 'White'],
    ['#808080', 'Grey'],
    ['#E53935', 'Red'],
    ['#FB8C00', 'Orange'],
    ['#FDD835', 'Yellow'],
    ['#43A047', 'Green'],
    ['#00ACC1', 'Teal'],
    ['#1E88E5', 'Blue'],
    ['#8E24AA', 'Purple'],
    ['#EC407A', 'Pink'],
    ['#795548', 'Brown'],
]

/** After a local color change, the printer's value takes over again only after this long (ms). */
const PICKER_HOLD_MS = 1500

@Component({
    components: { SsButton, SsColorWheel, SsIcon, SsSlider, SsSwatches, SsTextField, SsToggle, SpoolIcon },
})
export default class MmuEditGateMapDialogGateDetails extends Mixins(BaseMixin, MmuMixin) {
    FILAMENT_SPEED_OVERRIDE_MIN = FILAMENT_SPEED_OVERRIDE_MIN
    FILAMENT_SPEED_OVERRIDE_MAX = FILAMENT_SPEED_OVERRIDE_MAX

    icons = { Disc3, Gauge, Minus, Plus, RotateCcw, X }

    @Prop({ required: true }) readonly selectedGate!: number

    useSpoolman = false
    showSpoolmanSpoolChooserDialog = false

    /** What was typed into the number fields (they show the printer's value otherwise). */
    spoolIdInput: string | null = null
    tempInput: string | null = null

    /** The color picker's state while the user picks; follows the gate's color otherwise. */
    picker: MmuHexaParts = { hex: '#ffffff', value: 1, alpha: 1 }
    pickerTouched = 0

    @Watch('selectedGate', { immediate: true })
    onSelectedGateChanged() {
        this.useSpoolman = this.spoolId === null || this.spoolId > 0
        this.spoolIdInput = null
        this.tempInput = null
        this.pickerTouched = 0
        this.syncPicker()
    }

    /** The printer's value changed (a reset, the console): the fields show it again instead of what was typed. */
    @Watch('filamentTemperature')
    onFilamentTemperatureChanged() {
        this.tempInput = null
    }

    @Watch('spoolId')
    onSpoolIdChanged() {
        this.spoolIdInput = null
    }

    @Watch('filamentColor')
    onFilamentColorChanged() {
        if (Date.now() - this.pickerTouched > PICKER_HOLD_MS) this.syncPicker()
    }

    syncPicker() {
        this.picker = splitHexa(this.filamentColor)
    }

    get swatches(): SsSwatch[] {
        return SWATCHES.map(([value, name]) => ({
            value: value.toLowerCase(),
            label: this.$t(`Ss.Mmu.Colors.${name}`).toString(),
        }))
    }

    get pickerHexa() {
        return joinHexa(this.picker.hex, this.picker.value, this.picker.alpha)
    }

    get extruderSettings() {
        return this.$store.state.server.printer?.extruder ?? undefined
    }

    get minExtruderTemp() {
        return this.extruderSettings?.min_extrude_temp ?? 170
    }

    get maxExtruderTemp() {
        return this.extruderSettings?.max_temp ?? 290
    }

    get spoolmanSupportOutput() {
        if (this.mmuSpoolmanSupport === 'off') return this.$t('Panels.MmuPanel.GateMapDialog.SpoolmanOff')
        else if (this.mmuSpoolmanSupport === 'pull') return this.$t('Panels.MmuPanel.GateMapDialog.SpoolmanPull')

        return this.$t('Panels.MmuPanel.GateMapDialog.SpoolmanOther', { mode: this.mmuSpoolmanSupport })
    }

    get spoolmanSpools() {
        return this.$store.state.server.spoolman?.spools ?? []
    }

    get spoolIdRules() {
        return [
            (val: string | number) => {
                const numValue = typeof val === 'string' ? parseInt(val) : val
                if (!numValue || numValue <= 0) return true
                const spoolExists = this.spoolmanSpools.some((spool: ServerSpoolmanStateSpool) => spool.id === numValue)
                return spoolExists ? true : this.$t('Panels.MmuPanel.GateMapDialog.NoMatchingSpool')
            },
        ]
    }

    get spoolIdError(): string {
        if (this.disableSpoolId) return ''
        const value = this.spoolIdInput !== null ? this.spoolIdInput : this.spoolId
        const failed = this.spoolIdRules.map((rule) => rule(value)).find((result) => result !== true)
        return failed ? failed.toString() : ''
    }

    get spoolId() {
        return this.mmu?.gate_spool_id[this.selectedGate] ?? -1
    }

    set spoolId(newSpoolId: number | string) {
        const spool_id = typeof newSpoolId !== 'number' ? parseInt(newSpoolId) : newSpoolId
        if (isNaN(spool_id)) return

        const isValid = this.spoolIdRules.every((rule) => rule(spool_id) === true)
        if (!isValid) return

        if (spool_id === -1) {
            this.resetSpoolId()
            return
        }

        const spool = this.spoolmanSpools.find((spool: ServerSpoolmanStateSpool) => spool.id === spool_id)
        if (!spool) return

        const name = String(spool?.filament?.name ?? this.$t('Panels.MmuPanel.Unknown')).replace(/["']/g, '')
        const material = String(spool?.filament?.material ?? this.$t('Panels.MmuPanel.Unknown')).replace(/["']/g, '')
        const color = this.formColorString(spool?.filament?.color_hex).slice(1)
        const temperature = spool?.filament?.settings_extruder_temp ?? -1

        const gcode = `MMU_GATE_MAP GATE=${this.selectedGate} SPOOLID=${spool_id} NAME="${name}" MATERIAL="${material}" COLOR="${color}" TEMP=${temperature} QUIET=1`
        this.doSend(gcode)
    }

    onSpoolIdInput(value: string) {
        this.spoolIdInput = value
        this.spoolId = value
    }

    onUseSpoolman(value: boolean) {
        this.useSpoolman = value
        this.resetSpoolId()
    }

    get spoolIdExists() {
        return this.spoolmanSpool ?? false
    }

    get disableSpoolId() {
        return !this.useSpoolman || ['pull', 'off'].includes(this.mmuSpoolmanSupport)
    }

    get disableFilamentFields() {
        return this.useSpoolman || this.mmuSpoolmanSupport === 'pull'
    }

    get hideSpoolmanSwitch() {
        return ['pull', 'off'].includes(this.mmuSpoolmanSupport)
    }

    get filamentName() {
        return this.mmu?.gate_filament_name[this.selectedGate] ?? this.$t('Panels.MmuPanel.Unknown')
    }

    set filamentName(newName: unknown) {
        const value = String(newName ?? 'Unknown').replace(/["']/g, '')

        this.debounceSetMmuGateMap('name', value)
    }

    get filamentMaterial() {
        return this.mmu?.gate_material[this.selectedGate] ?? this.$t('Panels.MmuPanel.Unknown')
    }

    set filamentMaterial(newValue: unknown) {
        const value = String(newValue ?? 'Unknown').replace(/["']/g, '')
        this.debounceSetMmuGateMap('material', value)
    }

    get filamentTemperature() {
        return this.mmu?.gate_temperature[this.selectedGate] ?? 0
    }

    set filamentTemperature(newValue: number) {
        const isValid = this.temperatureRules.every((rule) => rule(newValue) === true)
        if (!isValid) return

        this.debounceSetMmuGateMap('temp', newValue)
    }

    onTemperatureInput(value: string) {
        this.tempInput = value
        this.filamentTemperature = value as unknown as number
    }

    get temperatureRules() {
        return [
            (v: string | number) => {
                const num = parseFloat(String(v))
                return !isNaN(num) && num >= this.minExtruderTemp && num <= this.maxExtruderTemp
                    ? true
                    : this.$t('Panels.MmuPanel.GateMapDialog.BadTemperature')
            },
        ]
    }

    /** Shown only for a typed value; an unset gate temperature isn't an error until it is edited. */
    get temperatureError(): string {
        if (this.tempInput === null || this.disableFilamentFields) return ''
        const failed = this.temperatureRules.map((rule) => rule(this.tempInput as string)).find((r) => r !== true)
        return failed ? failed.toString() : ''
    }

    get filamentColor() {
        return this.formColorString(this.mmu?.gate_color[this.selectedGate] ?? null)
    }

    set filamentColor(newValue: string) {
        if (this.filamentColor.toUpperCase() === newValue.toUpperCase()) return

        this.setMmuGateMap('color', newValue.slice(1))
    }

    get gateStatus() {
        return this.mmu?.gate_status[this.selectedGate] ?? GATE_UNKNOWN
    }

    get gateStatusSwitch() {
        return this.gateStatus === GATE_AVAILABLE || this.gateStatus === GATE_AVAILABLE_FROM_BUFFER
    }

    set gateStatusSwitch(value: boolean) {
        this.setMmuGateMap('available', value ? GATE_AVAILABLE : GATE_EMPTY)
    }

    get gateStatusLabel() {
        switch (this.gateStatus) {
            case GATE_EMPTY:
                return this.$t('Panels.MmuPanel.GateMapDialog.FilamentEmpty').toString()
            case GATE_UNKNOWN:
                return this.$t('Panels.MmuPanel.GateMapDialog.FilamentUnknown').toString()
            default:
                return this.$t('Panels.MmuPanel.GateMapDialog.FilamentAvailable').toString()
        }
    }

    get speedOverride() {
        return this.mmu?.gate_speed_override[this.selectedGate] ?? 100
    }

    set speedOverride(newValue: number) {
        const value = isNaN(newValue)
            ? 100
            : Math.min(Math.max(newValue, FILAMENT_SPEED_OVERRIDE_MIN), FILAMENT_SPEED_OVERRIDE_MAX)
        this.debounceSetMmuGateMap('speed', value)
    }

    get spoolmanSpool() {
        return this.spoolmanSpools.find((spool: ServerSpoolmanStateSpool) => spool.id === this.spoolId) ?? null
    }

    get spoolmanColor(): string {
        return `#${this.spoolmanSpool?.filament?.color_hex ?? '000'}`
    }

    get spoolmanRemainingWeight() {
        if (!this.spoolmanSpool) return '-'

        const remaining = this.spoolmanSpool.remaining_weight ?? 0
        return `${remaining.toFixed(0)}g`
    }

    get spoolmanTotalWeight() {
        if (!this.spoolmanSpool) return '-'

        const total = this.spoolmanSpool.initial_weight ?? this.spoolmanSpool.filament?.weight ?? 0
        if (total < 1000) {
            return `${total.toFixed(0)}g`
        }

        let totalRound = Math.round(total / 1000)
        if (totalRound !== total / 1000) {
            totalRound = Math.round(total / 100) / 10
        }

        return `${totalRound}kg`
    }

    get spoolmanLastUsed() {
        if (!this.spoolmanSpool) return '-'

        const last_used = this.spoolmanSpool.last_used ?? null
        if (!last_used) return this.$t('Panels.SpoolmanPanel.Never')

        const date = new Date(this.spoolmanSpool.last_used)
        const now = new Date()
        const diff = now.getTime() - date.getTime()

        if (diff <= 1000 * 60 * 60 * 24) return this.$t('Panels.SpoolmanPanel.Today')
        if (diff <= 1000 * 60 * 60 * 24 * 2) return this.$t('Panels.SpoolmanPanel.Yesterday')
        if (diff <= 1000 * 60 * 60 * 24 * 14) {
            const days = Math.floor(diff / (1000 * 60 * 60 * 24))
            return this.$t('Panels.SpoolmanPanel.DaysAgo', { days })
        }

        return date.toLocaleDateString()
    }

    /** A change of wheel, brightness or opacity: shown at once, sent like upstream's picker (500 ms debounce). */
    onPicker(patch: Partial<MmuHexaParts>) {
        this.picker = { ...this.picker, ...patch }
        this.pickerTouched = Date.now()
        this.selectFilamentColor(this.pickerHexa)
    }

    onSwatch(hex: string) {
        this.picker = { ...splitHexa(hex), alpha: 1 }
        this.pickerTouched = Date.now()
        this.selectFilamentColor(this.pickerHexa)
    }

    /** Takes the picker's '#RRGGBBAA' (upstream: the color picker's `hexa`). */
    @Debounce(500)
    selectFilamentColor(hexa: string) {
        this.filamentColor = hexa
    }

    selectSpoolmanSpool(newSpool: ServerSpoolmanStateSpool) {
        this.spoolId = newSpool.id
    }

    decrementSpeed() {
        const value = Math.max(FILAMENT_SPEED_OVERRIDE_MIN, Math.round(this.speedOverride - 10))
        this.setMmuGateMap('speed', value)
    }

    incrementSpeed() {
        const value = Math.min(FILAMENT_SPEED_OVERRIDE_MAX, Math.round(this.speedOverride + 10))
        this.setMmuGateMap('speed', value)
    }

    resetSpeed() {
        this.setMmuGateMap('speed', 100)
    }

    resetSpoolId() {
        if (this.spoolId === -1) return

        this.setMmuGateMap('spoolid', -1)
    }

    setMmuGateMap(attribute: string, value: string | number) {
        let escapedValue = value
        if (typeof value === 'string' && value.includes(' ')) {
            escapedValue = `"${value}"`
        }

        const gcode = `MMU_GATE_MAP GATE=${this.selectedGate} ${attribute.toUpperCase()}=${escapedValue} QUIET=1`
        this.doSend(gcode)
    }

    @Debounce(500)
    debounceSetMmuGateMap(attribute: string, value: string | number) {
        this.setMmuGateMap(attribute, value)
    }
}
</script>

<style scoped>
.gd {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.gd__note {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
}
.gd__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 24px;
    align-items: start;
}
.gd__fields {
    display: grid;
    gap: 12px;
    min-width: 0;
}
.gd__row {
    display: flex;
    align-items: flex-end;
    gap: 12px;
    min-width: 0;
}
.gd__grow {
    flex: 1;
    min-width: 0;
}
.gd__temp {
    width: 112px;
    flex: none;
}
.gd__unit {
    padding-right: 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.gd__switch {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: var(--ss-control);
    color: var(--ss-text-strong);
    font-size: 13px;
    cursor: pointer;
}
.gd__sep {
    height: 1px;
    margin: 4px 0;
    background: var(--ss-line-faint);
}
.gd__speed {
    display: grid;
    gap: 6px;
}
.gd__speed-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
}
.gd__speed-icon {
    color: var(--ss-icon);
}
.gd__speed-label {
    flex: 1;
    min-width: 0;
    color: var(--ss-text-strong);
    font-size: 13px;
}
.gd__speed-value {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.gd__speed-ctl {
    display: flex;
    align-items: center;
    gap: 6px;
}
.gd__slider {
    flex: 1;
    min-width: 0;
}
.gd__side {
    display: grid;
    justify-items: center;
    min-width: 0;
}
.gd__picker {
    display: grid;
    justify-items: center;
    gap: 12px;
    width: 100%;
    max-width: 280px;
}
.gd__slider-row {
    display: grid;
    gap: 6px;
    width: 100%;
}
.gd__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
.gd__color {
    display: flex;
    align-items: center;
    gap: 8px;
}
.gd__chip {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background:
        linear-gradient(var(--c), var(--c)),
        repeating-conic-gradient(var(--ss-raised-2) 0 25%, var(--ss-fill) 0 50%) 0 0 / 8px 8px;
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.gd__hexa {
    padding: 0;
    background: none;
    color: var(--ss-text);
    font: 500 12px var(--ss-mono);
}
.gd__spool {
    display: grid;
    justify-items: center;
    gap: 14px;
    color: var(--ss-text);
    font-size: 12.5px;
    text-align: center;
}
.gd__spool--none {
    opacity: 0.3;
}
.gd__spool-icon {
    width: 100%;
}
.gd__spool-used {
    padding-top: 12px;
}
.gd__spool-weight strong {
    color: var(--ss-text-strong);
}
.gd__spool-weight small {
    margin-left: 4px;
}
@media (max-width: 767px) {
    .gd__grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
