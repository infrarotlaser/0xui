<template>
    <miscellaneous-slider
        v-if="isSingleChannelLight && !effectRunning"
        :name="name"
        type="led"
        :rpm="null"
        :controllable="true"
        :pwm="true"
        :target="singleChannelTarget"
        :color-order="ledColorOrder" />
    <miscellaneous-light-neopixel v-else :type="type" :name="name" />
</template>

<script lang="ts">
/**
 * A light (Mainsail MiscellaneousLight): a single-channel `led` is a plain
 * brightness slider, everything else gets the color row. So does a light an
 * LED effect drives, where that row shows the effect.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MiscellaneousSlider from '@/components/inputs/MiscellaneousSlider.vue'
import MiscellaneousLightNeopixel from '@/components/panels/Miscellaneous/MiscellaneousLightNeopixel.vue'
import { drivingLedEffects, lightColorOrder } from '@/components/panels/Miscellaneous/lightHelpers'

@Component({ components: { MiscellaneousLightNeopixel, MiscellaneousSlider } })
export default class MiscellaneousLight extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string

    get config(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile.settings
        const configname = `${this.type.toLowerCase()} ${this.name.toLowerCase()}`
        return settings[configname] ?? {}
    }

    get ledColorOrder(): string {
        if (this.type !== 'led') return ''
        return lightColorOrder('led', this.config)
    }

    get isSingleChannelLight(): boolean {
        return this.type === 'led' && this.ledColorOrder.length === 1
    }

    get effectRunning(): boolean {
        return drivingLedEffects(this.$store.state.printer ?? {}, this.type, this.name).length > 0
    }

    get printerState(): { color_data?: number[][] } {
        const printer = this.$store.state.printer
        return printer[`${this.type} ${this.name}`] ?? {}
    }

    get firstColorData(): number[] {
        if (!this.isSingleChannelLight) return []
        return this.printerState.color_data?.[0] ?? []
    }

    get singleChannelTarget(): number {
        if (!this.isSingleChannelLight) return 0
        const channel = { R: 0, G: 1, B: 2, W: 3 }[this.ledColorOrder] ?? -1
        return this.firstColorData[channel] ?? 0
    }
}
</script>
