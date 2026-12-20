<template>
    <div>
        <miscellaneous-light-row
            :label="group.name"
            :sub="indexRange"
            :channels="channels"
            :color-order="colorOrder"
            :presets="presets"
            :effect="effect"
            @update="sendChannels"
            @open-dialog="showDialog = true" />
        <miscellaneous-light-neopixel-dialog
            v-model="showDialog"
            :type="type"
            :name="name"
            :index="group.start"
            :effect-running="effect !== ''"
            @update-color="sendCommand" />
    </div>
</template>

<script lang="ts">
/**
 * One light group of a chain (Mainsail MiscellaneousLightNeopixelGroup): its
 * color is read from the group's first LED, commands set every LED from
 * start to end (`… INDEX=n`, TRANSMIT=1 on the last line).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import { GuiMiscellaneousStateEntryLightgroup, GuiMiscellaneousStateEntryPreset } from '@/store/gui/miscellaneous/types'
import MiscellaneousLightNeopixelDialog from '@/components/dialogs/MiscellaneousLightNeopixelDialog.vue'
import MiscellaneousLightRow from '@/components/panels/Miscellaneous/MiscellaneousLightRow.vue'
import {
    channelsFromData,
    drivingLedEffects,
    LedChannels,
    setLedScript,
} from '@/components/panels/Miscellaneous/lightHelpers'

@Component({ components: { MiscellaneousLightNeopixelDialog, MiscellaneousLightRow } })
export default class MiscellaneousLightNeopixelGroup extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Object, required: true }) declare readonly group: GuiMiscellaneousStateEntryLightgroup
    @Prop({ type: Array, default: () => [] }) declare readonly presets: GuiMiscellaneousStateEntryPreset[]

    showDialog = false

    get indexRange(): string {
        return this.group.start === this.group.end ? `#${this.group.start}` : `#${this.group.start}–${this.group.end}`
    }

    get settings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile.settings ?? {}
        return settings[`${this.type.toLowerCase()} ${this.name.toLowerCase()}`] ?? {}
    }

    /** Upstream reads color_order only (light groups exist for chains), at the group's first index. */
    get colorOrder(): string {
        const colorOrder = (this.settings.color_order as string[] | undefined) ?? []
        return colorOrder[this.group.start - 1] ?? colorOrder[0] ?? ''
    }

    get channels(): LedChannels {
        const printer = this.$store.state.printer ?? {}
        return channelsFromData(printer[`${this.type} ${this.name}`]?.color_data?.[this.group.start - 1])
    }

    /** Names of the LED effects driving the light, empty when its color can be set. */
    get effect(): string {
        const effects = drivingLedEffects(this.$store.state.printer ?? {}, this.type, this.name, this.group)
        return effects.map(convertName).join(', ')
    }

    sendChannels(c: LedChannels): void {
        this.sendCommand(c.red, c.green, c.blue, c.white)
    }

    sendCommand(red: number, green: number, blue: number, white: number): void {
        const gcode = setLedScript(this.name, this.colorOrder, { red, green, blue, white }, this.group)
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>
