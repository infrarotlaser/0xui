<template>
    <div class="frow light">
        <span v-if="effect" class="frow__icon">
            <span class="led-chip" :style="{ '--c': lit ? hex : null, '--b': lit ? level : 0 }" />
        </span>
        <button
            v-else
            type="button"
            class="frow__icon frow__icon--btn"
            :aria-label="lit ? $t('Ss.Misc.TurnOff', { name: label }) : $t('Ss.Misc.TurnOn', { name: label })"
            :title="lit ? $t('Ss.Misc.TurnOff', { name: label }) : $t('Ss.Misc.TurnOn', { name: label })"
            :aria-pressed="String(lit)"
            @click="$emit('update', toggled)">
            <span class="led-chip" :style="{ '--c': lit ? hex : null, '--b': lit ? level : 0 }" />
        </button>
        <span class="frow__name">
            {{ label }}
            <small v-if="sub">{{ sub }}</small>
        </span>
        <span v-if="effect" class="frow__value light__effect" :title="effect">{{ effect }}</span>
        <span v-else class="frow__actions">
            <span class="frow__value" :class="{ 'frow__value--faint': !lit }">
                {{ lit ? `${Math.round(level * 100)} %` : $t('Ss.Off') }}
            </span>
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.SlidersHorizontal"
                :label="$t('Ss.Misc.ColorDetails', { name: label })"
                @click="$emit('open-dialog')" />
        </span>

        <div v-if="hasRgb && !effect" class="frow__ctl">
            <ss-swatches
                :colors="swatches"
                :value="normalizedHex"
                :off="!lit"
                :label="$t('Ss.Misc.LightColor', { name: label })"
                @input="onSwatchInput"
                @off="$emit('update', { red: 0, green: 0, blue: 0, white: 0 })" />
        </div>
        <div v-if="!effect" class="frow__ctl" @pointerdown="resetLockTimer">
            <ss-button
                v-if="lockAvailable"
                variant="ghost"
                size="sm"
                icon-only
                :icon="isLocked ? icons.Lock : icons.LockOpen"
                :label="isLocked ? $t('Ss.Unlock') : $t('Ss.Lock')"
                :class="{ 'frow__lock--on': isLocked }"
                @click="isLocked = !isLocked" />
            <ss-slider
                v-model="levelInput"
                class="frow__slider"
                :min="0"
                :max="100"
                :step="1"
                :disabled="isLocked"
                :label="$t('Ss.Misc.Brightness', { name: label })"
                @change="onLevelChange" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The color row of a light or light group (the redesign's light row): the
 * chip toggles it like Mainsail's bulb icon, the swatches are the light's
 * presets (or a default set) with off and a custom wheel, the slider sets the
 * brightness by scaling all channels. The sliders icon opens the full color
 * dialog. While an LED effect drives the light, which would overwrite all of
 * that, the row only shows the effect's name. Emits `update` with the new channel values (0..1); the parent
 * builds the SET_LED command.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { Debounce } from 'vue-debounce-decorator'
import { Lock, LockOpen, SlidersHorizontal } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SliderLockMixin from '@/components/panels/Miscellaneous/sliderLock'
import SsButton from '@/components/ss/SsButton.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsSwatches, { SsSwatch } from '@/components/ss/SsSwatches.vue'
import {
    brightness,
    channelsFromHex,
    displayHex,
    isLit,
    LedChannels,
    presetHex,
    round2,
    toggledChannels,
    withBrightness,
} from '@/components/panels/Miscellaneous/lightHelpers'
import { GuiMiscellaneousStateEntryPreset } from '@/store/gui/miscellaneous/types'

const DEFAULT_SWATCHES = [
    { value: '#ffffff', label: 'Ss.Misc.Colors.White' },
    { value: '#ffd8a8', label: 'Ss.Misc.Colors.WarmWhite' },
    { value: '#ff4d3d', label: 'Ss.Misc.Colors.Red' },
    { value: '#3b82f6', label: 'Ss.Misc.Colors.Blue' },
    { value: '#22c55e', label: 'Ss.Misc.Colors.Green' },
]

@Component({ components: { SsButton, SsSlider, SsSwatches } })
export default class MiscellaneousLightRow extends Mixins(BaseMixin, SliderLockMixin) {
    @Prop({ type: String, required: true }) declare readonly label: string
    @Prop({ type: String, default: '' }) declare readonly sub: string
    @Prop({ type: Object, required: true }) declare readonly channels: LedChannels
    @Prop({ type: String, required: true }) declare readonly colorOrder: string
    @Prop({ type: Array, default: () => [] }) declare readonly presets: (GuiMiscellaneousStateEntryPreset & {
        id: string
    })[]
    @Prop({ type: String, default: '' }) declare readonly effect: string

    icons = { Lock, LockOpen, SlidersHorizontal }

    levelInput = 0
    pendingHex: string | null = null

    get lit(): boolean {
        return isLit(this.channels)
    }

    get level(): number {
        return brightness(this.channels)
    }

    get hex(): string {
        return displayHex(this.channels)
    }

    get hasRgb(): boolean {
        return ['R', 'G', 'B'].some((c) => this.colorOrder.includes(c))
    }

    /** The color at full brightness, to match it against the swatches. */
    get normalizedHex(): string {
        if (this.pendingHex) return this.pendingHex
        const max = Math.max(this.channels.red, this.channels.green, this.channels.blue)
        if (max === 0) return this.channels.white > 0 ? '#ffffff' : '#000000'
        return displayHex({
            red: this.channels.red / max,
            green: this.channels.green / max,
            blue: this.channels.blue / max,
            white: 0,
        })
    }

    get swatches(): SsSwatch[] {
        if (this.presets.length) return this.presets.map((p) => ({ value: presetHex(p), label: p.name }))
        return DEFAULT_SWATCHES.map((s) => ({ value: s.value, label: this.$t(s.label).toString() }))
    }

    get toggled(): LedChannels {
        return toggledChannels(this.channels, this.colorOrder)
    }

    @Watch('level', { immediate: true })
    levelChanged(newVal: number): void {
        this.levelInput = Math.round(newVal * 100)
    }

    @Watch('channels')
    channelsChanged(): void {
        this.pendingHex = null
    }

    onSwatchInput(hex: string): void {
        this.pendingHex = hex
        this.sendSwatch(hex)
    }

    /** Debounced like Mainsail's color picker (500 ms), so dragging the wheel sends one command. */
    @Debounce(500)
    sendSwatch(hex: string): void {
        const preset = this.presets.find((p) => presetHex(p).toLowerCase() === hex.toLowerCase())
        if (preset) {
            this.$emit('update', {
                red: round2((preset.red ?? 0) / 255),
                green: round2((preset.green ?? 0) / 255),
                blue: round2((preset.blue ?? 0) / 255),
                white: round2((preset.white ?? 0) / 255),
            })
            return
        }

        // A color keeps the light's brightness; an unlit light comes on at full
        const color = channelsFromHex(hex, 0)
        this.$emit('update', this.lit ? withBrightness(color, this.level, this.colorOrder) : color)
    }

    onLevelChange(): void {
        this.$emit('update', withBrightness(this.channels, this.levelInput / 100, this.colorOrder))
        this.startLockTimer()
    }
}
</script>

<style scoped src="@/components/panels/Miscellaneous/rows.css"></style>
<style scoped>
.light .frow__ctl {
    min-height: 32px;
}
.light__effect {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
