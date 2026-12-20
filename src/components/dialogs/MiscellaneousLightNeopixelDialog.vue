<template>
    <ss-dialog
        :value="showDialog"
        :title="outputName"
        :width="420"
        card-class="miscellaneous-light-neopixel-dialog"
        @input="showDialog = $event">
        <template #icon><ss-icon :icon="icons.Palette" :size="18" class="nd__icon" /></template>
        <div class="nd">
            <template v-if="presets.length">
                <span class="nd__label">{{ $t('Ss.Misc.Presets') }}</span>
                <ss-swatches
                    :colors="presetSwatches"
                    :value="normalizedHex"
                    :off-option="false"
                    :custom-option="false"
                    :label="$t('Ss.Misc.Presets')"
                    @input="usePreset" />
            </template>

            <div v-if="hasRgbWheel" class="nd__wheel">
                <ss-color-wheel :value="normalizedHex" :size="200" :label="$t('Ss.CustomColor')" @input="onWheel" />
                <label class="nd__slider">
                    <span class="nd__label">{{ $t('Ss.Misc.BrightnessLabel') }}</span>
                    <ss-slider
                        :value="rgbLevel"
                        :min="0"
                        :max="255"
                        :label="$t('Ss.Misc.BrightnessLabel')"
                        @input="onRgbLevel" />
                </label>
            </div>
            <template v-else>
                <label v-for="ch in rgbChannels" :key="ch.name" class="nd__slider">
                    <span class="nd__label">{{ ch.label }}</span>
                    <ss-slider
                        :value="local[ch.name]"
                        :min="0"
                        :max="255"
                        :label="ch.label"
                        @input="onChannelSlider(ch.name, $event)" />
                </label>
            </template>
            <label v-if="colorOrder.includes('W')" class="nd__slider">
                <span class="nd__label">{{ $t('Panels.MiscellaneousPanel.Light.White') }}</span>
                <ss-slider
                    :value="local.white"
                    :min="0"
                    :max="255"
                    :label="$t('Panels.MiscellaneousPanel.Light.White')"
                    @input="onChannelSlider('white', $event)" />
            </label>

            <div class="nd__fields">
                <ss-number-field
                    v-for="ch in allChannels"
                    :key="`f-${ch.name}`"
                    :name="ch.name"
                    :label="ch.label"
                    :value="target[ch.name]"
                    :default-value="defaults[ch.name]"
                    :min="0"
                    :max="255"
                    :step="1"
                    :dec="0"
                    has-spinner
                    @submit="onColorInput" />
            </div>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Full color control of a light (Mainsail MiscellaneousLightNeopixelDialog):
 * presets, a hue/saturation wheel with brightness for RGB lights (or one
 * slider per channel), a white slider, and 0–255 fields per channel with the
 * configured initial values as defaults. Emits `update-color` with red, green,
 * blue, white as 0..1 (two decimals), debounced 500 ms like upstream.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import { Palette } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { caseInsensitiveSort, convertName } from '@/plugins/helpers'
import { GuiMiscellaneousStateEntry } from '@/store/gui/miscellaneous/types'
import SsColorWheel from '@/components/ss/SsColorWheel.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsSwatches, { SsSwatch } from '@/components/ss/SsSwatches.vue'
import { hexToRgb } from '@/components/ss/utils/color'
import { lightColorOrder, presetHex } from '@/components/panels/Miscellaneous/lightHelpers'

interface ColorData {
    red: number
    green: number
    blue: number
    white: number
    [key: string]: number
}

type Channel = 'red' | 'green' | 'blue' | 'white'

@Component({ components: { SsColorWheel, SsDialog, SsIcon, SsNumberField, SsSlider, SsSwatches } })
export default class MiscellaneousLightNeopixelDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Object, required: false }) declare readonly group: GuiMiscellaneousStateEntry
    @Prop({ type: Number, default: 1 }) declare readonly index: number
    @Prop({ type: Boolean, default: false }) declare readonly effectRunning: boolean

    icons = { Palette }

    /** What the controls show (0..255) while a change is on its way to Klipper. */
    local: ColorData = { red: 0, green: 0, blue: 0, white: 0 }

    get outputName(): string {
        return convertName(this.name)
    }

    get settings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile.settings ?? {}
        return settings[`${this.type.toLowerCase()} ${this.name.toLowerCase()}`] ?? {}
    }

    get guiEntry(): GuiMiscellaneousStateEntry | null {
        const entries: { [key: string]: GuiMiscellaneousStateEntry } = this.$store.state.gui.miscellaneous.entries ?? {}
        return Object.values(entries).find((value) => value.type === this.type && value.name === this.name) ?? null
    }

    get presets() {
        if (!this.guiEntry?.presets) return []
        const presets = Object.entries(this.guiEntry.presets).map(([key, value]) => ({ ...value, id: key }))
        return caseInsensitiveSort(presets, 'name')
    }

    get presetSwatches(): SsSwatch[] {
        return this.presets.map((p) => ({ value: presetHex(p), label: p.name }))
    }

    /** Upstream's rule: neopixels use color_order[0] here, `led` objects their pins. */
    get colorOrder(): string {
        return lightColorOrder(this.type, this.settings)
    }

    get hasRgbWheel(): boolean {
        return ['R', 'G', 'B'].every((c) => this.colorOrder.includes(c))
    }

    get rgbChannels(): { name: Channel; label: string }[] {
        const all: { name: Channel; letter: string; label: string }[] = [
            { name: 'red', letter: 'R', label: this.$t('Panels.MiscellaneousPanel.Light.Red').toString() },
            { name: 'green', letter: 'G', label: this.$t('Panels.MiscellaneousPanel.Light.Green').toString() },
            { name: 'blue', letter: 'B', label: this.$t('Panels.MiscellaneousPanel.Light.Blue').toString() },
        ]
        return all.filter((c) => this.colorOrder.includes(c.letter)).map(({ name, label }) => ({ name, label }))
    }

    get allChannels(): { name: Channel; label: string }[] {
        const out = [...this.rgbChannels]
        if (this.colorOrder.includes('W'))
            out.push({ name: 'white', label: this.$t('Panels.MiscellaneousPanel.Light.White').toString() })
        return out
    }

    get defaults(): ColorData {
        const v = (key: string) => Math.round(((this.settings[key] as number | undefined) ?? 0) * 255)
        return { red: v('initial_red'), green: v('initial_green'), blue: v('initial_blue'), white: v('initial_white') }
    }

    get current(): ColorData {
        const printer = this.$store.state.printer ?? {}
        const data: number[] = printer[`${this.type} ${this.name}`]?.color_data?.[this.index - 1] ?? []
        return { red: data[0] ?? 0, green: data[1] ?? 0, blue: data[2] ?? 0, white: data[3] ?? 0 }
    }

    /** Current channels 0..255 (Mainsail's targetRed…targetWhite). */
    get target(): ColorData {
        return {
            red: Math.round(this.current.red * 255),
            green: Math.round(this.current.green * 255),
            blue: Math.round(this.current.blue * 255),
            white: Math.round(this.current.white * 255),
        }
    }

    get rgbLevel(): number {
        return Math.max(this.local.red, this.local.green, this.local.blue)
    }

    /** The RGB color at full brightness, for the wheel and the preset ring. */
    get normalizedHex(): string {
        const max = this.rgbLevel
        if (max === 0) return '#ffffff'
        const h = (v: number) =>
            Math.round((v / max) * 255)
                .toString(16)
                .padStart(2, '0')
        return `#${h(this.local.red)}${h(this.local.green)}${h(this.local.blue)}`
    }

    /** The effect overwrites every color set here. */
    @Watch('effectRunning')
    effectRunningChanged(running: boolean): void {
        if (running) this.showDialog = false
    }

    @Watch('target', { immediate: true, deep: true })
    targetChanged(newVal: ColorData): void {
        this.local = { ...newVal }
    }

    onWheel(hex: string): void {
        const level = this.rgbLevel || 255
        const [r, g, b] = hexToRgb(hex)
        this.local = {
            ...this.local,
            red: Math.round((r / 255) * level),
            green: Math.round((g / 255) * level),
            blue: Math.round((b / 255) * level),
        }
        this.sendLocal()
    }

    onRgbLevel(level: number): void {
        const max = this.rgbLevel
        if (max === 0) {
            this.local = { ...this.local, red: level, green: level, blue: level }
        } else {
            const f = level / max
            this.local = {
                ...this.local,
                red: Math.round(this.local.red * f),
                green: Math.round(this.local.green * f),
                blue: Math.round(this.local.blue * f),
            }
        }
        this.sendLocal()
    }

    onChannelSlider(name: Channel, value: number): void {
        this.local = { ...this.local, [name]: value }
        this.sendLocal()
    }

    usePreset(hex: string): void {
        const preset = this.presets.find((p) => presetHex(p).toLowerCase() === hex.toLowerCase())
        if (!preset) return
        this.updateColor({
            red: preset.red ?? 0,
            green: preset.green ?? 0,
            blue: preset.blue ?? 0,
            white: preset.white ?? 0,
        })
    }

    @Debounce({ time: 500 })
    sendLocal(): void {
        const t = this.target
        const l = this.local
        if (l.red === t.red && l.green === t.green && l.blue === t.blue && l.white === t.white) return
        this.updateColor({ ...l })
    }

    @Debounce({ time: 500 })
    onColorInput(payload: { name: string; value: number }): void {
        const color: ColorData = { ...this.target }
        // stop when the value is the same as the current value
        if (!(payload.name in color) || color[payload.name] === payload.value) return
        color[payload.name] = payload.value
        this.updateColor(color)
    }

    updateColor(colorData: ColorData): void {
        const red = Math.round((colorData.red / 255) * 100) / 100
        const green = Math.round((colorData.green / 255) * 100) / 100
        const blue = Math.round((colorData.blue / 255) * 100) / 100
        const white = Math.round((colorData.white / 255) * 100) / 100
        this.$emit('update-color', red, green, blue, white)
    }
}
</script>

<style scoped>
.nd {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.nd__icon {
    color: var(--ss-icon);
}
.nd__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
.nd__wheel {
    display: grid;
    gap: 14px;
}
.nd__slider {
    display: grid;
    gap: 6px;
}
.nd__fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}
</style>
