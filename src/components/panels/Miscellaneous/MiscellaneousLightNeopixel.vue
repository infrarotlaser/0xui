<template>
    <div class="neo">
        <miscellaneous-light-row
            v-if="groups.length === 0"
            :label="outputName"
            :channels="channels"
            :color-order="colorOrder"
            :presets="presets"
            :effect="effect"
            @update="sendChannels"
            @open-dialog="showDialog = true" />
        <template v-else>
            <div class="neo__title">{{ outputName }}</div>
            <miscellaneous-light-neopixel-group
                v-for="group in groups"
                :key="group.id"
                :type="type"
                :name="name"
                :group="group"
                :presets="presets" />
        </template>
        <miscellaneous-light-neopixel-dialog
            v-model="showDialog"
            :type="type"
            :name="name"
            :effect-running="effect !== ''"
            @update-color="sendCommand" />
    </div>
</template>

<script lang="ts">
/**
 * A neopixel, dotstar, PCA or multi-channel `led` (Mainsail
 * MiscellaneousLightNeopixel): one color row, or one per light group defined
 * in the interface settings. Sends `SET_LED LED="name" … SYNC=0 TRANSMIT=1`
 * with only the channels the light has.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { caseInsensitiveSort, convertName } from '@/plugins/helpers'
import { GuiMiscellaneousStateEntry } from '@/store/gui/miscellaneous/types'
import MiscellaneousLightNeopixelDialog from '@/components/dialogs/MiscellaneousLightNeopixelDialog.vue'
import MiscellaneousLightNeopixelGroup from '@/components/panels/Miscellaneous/MiscellaneousLightNeopixelGroup.vue'
import MiscellaneousLightRow from '@/components/panels/Miscellaneous/MiscellaneousLightRow.vue'
import {
    channelsFromData,
    drivingLedEffects,
    LedChannels,
    lightColorOrder,
    setLedScript,
} from '@/components/panels/Miscellaneous/lightHelpers'

@Component({
    components: { MiscellaneousLightNeopixelDialog, MiscellaneousLightNeopixelGroup, MiscellaneousLightRow },
})
export default class MiscellaneousLightNeopixel extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly type: string
    @Prop({ type: String, required: true }) declare readonly name: string

    showDialog = false

    get outputName(): string {
        return convertName(this.name)
    }

    get guiEntry(): GuiMiscellaneousStateEntry | null {
        const entries: { [key: string]: GuiMiscellaneousStateEntry } = this.$store.state.gui.miscellaneous.entries ?? {}
        return Object.values(entries).find((value) => value.type === this.type && value.name === this.name) ?? null
    }

    get groups() {
        if (!this.guiEntry?.lightgroups) return []
        return Object.entries(this.guiEntry.lightgroups).map(([key, value]) => ({ ...value, id: key }))
    }

    get presets() {
        if (!this.guiEntry?.presets) return []
        const presets = Object.entries(this.guiEntry.presets).map(([key, value]) => ({ ...value, id: key }))
        return caseInsensitiveSort(presets, 'name')
    }

    get settings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile.settings ?? {}
        return settings[`${this.type.toLowerCase()} ${this.name.toLowerCase()}`] ?? {}
    }

    get colorOrder(): string {
        return lightColorOrder(this.type, this.settings)
    }

    get channels(): LedChannels {
        const printer = this.$store.state.printer ?? {}
        return channelsFromData(printer[`${this.type} ${this.name}`]?.color_data?.[0])
    }

    /** Names of the LED effects driving the light, empty when its color can be set. */
    get effect(): string {
        const effects = drivingLedEffects(this.$store.state.printer ?? {}, this.type, this.name)
        return effects.map(convertName).join(', ')
    }

    sendChannels(c: LedChannels): void {
        this.sendCommand(c.red, c.green, c.blue, c.white)
    }

    sendCommand(red: number, green: number, blue: number, white: number): void {
        const gcode = setLedScript(this.name, this.colorOrder, { red, green, blue, white })
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.neo__title {
    padding: 10px 0 0;
    color: var(--ss-text-faint);
    font: 600 11.5px var(--ss-font);
    letter-spacing: 0.02em;
}
</style>
