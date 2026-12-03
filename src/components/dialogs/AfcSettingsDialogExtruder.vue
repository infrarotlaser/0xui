<template>
    <section class="afcs-sec">
        <h3 class="afcs-title">{{ title }}</h3>
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.LoadUnloadLane')"
            :sub-title="$t('Panels.AfcPanel.SettingsDialog.LoadUnloadLaneDescription')">
            <div class="afcs-lanes">
                <ss-button
                    v-for="lane in lanes"
                    :key="lane"
                    size="sm"
                    :variant="lane_loaded === lane ? 'primary' : 'default'"
                    :disabled="!filledLanes.includes(lane)"
                    @click="toggleLane(lane)">
                    {{ lane }}
                </ss-button>
            </div>
        </settings-row>
        <div class="afcs-sep" />
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.ToolStn')"
            :sub-title="toolStnSubTitle">
            <ss-number-field
                label="tool_stn"
                name="TOOL_STN"
                :value="currentToolStn"
                :default-value="settingsToolStn"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="1"
                :step="1"
                :min="0"
                :max="null"
                :dec="0"
                unit="mm"
                class="set-ctl"
                @submit="updateToolheadSensors" />
        </settings-row>
        <div class="afcs-sep" />
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.ToolStnUnload')"
            :sub-title="$t('Panels.AfcPanel.SettingsDialog.ToolStnUnloadDescription')">
            <ss-number-field
                label="tool_stn_unload"
                name="TOOL_STN_UNLOAD"
                :value="currentToolStnUnload"
                :default-value="settingsToolStnUnload"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="1"
                :step="1"
                :min="0"
                :max="null"
                :dec="0"
                unit="mm"
                class="set-ctl"
                @submit="updateToolheadSensors" />
        </settings-row>
        <template v-if="existsToolEndSensor">
            <div class="afcs-sep" />
            <settings-row
                :mobile-second-row="true"
                :title="$t('Panels.AfcPanel.SettingsDialog.ToolSensorAfterExtruder')"
                :sub-title="$t('Panels.AfcPanel.SettingsDialog.ToolSensorAfterExtruderDescription')">
                <ss-number-field
                    label="tool_sensor_after_extruder"
                    name="TOOL_AFTER_EXTRUDER"
                    :value="currentToolSensorAfterExtruder"
                    :default-value="settingsToolSensorAfterExtruder"
                    :output-error-msg="true"
                    :has-spinner="true"
                    :spinner-factor="1"
                    :step="1"
                    :min="0"
                    :max="null"
                    :dec="0"
                    unit="mm"
                    class="set-ctl"
                    @submit="updateToolheadSensors" />
            </settings-row>
        </template>
        <div class="afcs-sep" />
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.SaveExtruderValues')"
            :sub-title="$t('Panels.AfcPanel.SettingsDialog.SaveExtruderValuesDescription')"
            :dynamic-slot-width="true">
            <ss-button variant="primary" :icon="icons.Save" :disabled="!enableSaveButton" @click="saveExtruderValues">
                {{ $t('Panels.AfcPanel.SettingsDialog.WriteToFile') }}
            </ss-button>
        </settings-row>
    </section>
</template>

<script lang="ts">
/**
 * An extruder's AFC settings (Mainsail AfcSettingsDialogExtruder): load or
 * unload a lane, the tool load and unload lengths and the sensor distance
 * after the extruder (UPDATE_TOOLHEAD_SENSORS), and writing them to the
 * config (SAVE_EXTRUDER_VALUES) once one changed.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Save } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { convertName } from '@/plugins/helpers'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'

@Component({ components: { SettingsRow, SsButton, SsNumberField } })
export default class AfcSettingsDialogExtruder extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Save }

    changedValue = false

    get title() {
        const name = convertName(this.name)

        return this.$t('Panels.AfcPanel.SettingsDialog.SettingsForTitle', { name })
    }

    get afcSettingsExtruder() {
        return this.getAfcExtruderSettings(this.name)
    }

    get settingsToolStn() {
        return this.afcSettingsExtruder.tool_stn || 0
    }

    get settingsToolStnUnload() {
        return this.afcSettingsExtruder.tool_stn_unload || 0
    }

    get settingsToolSensorAfterExtruder() {
        return this.afcSettingsExtruder.tool_sensor_after_extruder || 0
    }

    get printerObject() {
        return this.getAfcExtruderObject(this.name)
    }

    get currentToolStn() {
        return this.printerObject.tool_stn || 0
    }

    get currentToolStnUnload() {
        return this.printerObject.tool_stn_unload || 0
    }

    get currentToolSensorAfterExtruder() {
        return this.printerObject.tool_sensor_after_extruder || 0
    }

    get lanes(): string[] {
        return this.printerObject.lanes ?? []
    }

    get lane_loaded() {
        return this.printerObject.lane_loaded ?? ''
    }

    get filledLanes() {
        const filledLanes = []

        for (const lane of this.lanes) {
            const laneObject = this.getAfcLaneObject(lane)

            if (laneObject?.load && laneObject?.prep) {
                filledLanes.push(lane)
            }
        }

        return filledLanes
    }

    get existsToolEndSensor() {
        return 'pin_tool_end' in this.afcSettingsExtruder
    }

    get toolStnSubTitle() {
        if (this.existsToolEndSensor) {
            return this.$t('Panels.AfcPanel.SettingsDialog.ToolStnDescriptionWithEndSensor')
        }

        if (this.afcSettingsExtruder.pin_tool_start === 'buffer') {
            return this.$t('Panels.AfcPanel.SettingsDialog.ToolStnDescriptionWithRamming')
        }

        return this.$t('Panels.AfcPanel.SettingsDialog.ToolStnDescriptionWithoutEndSensor')
    }

    get enableSaveButton() {
        if (!this.changedValue) return false

        return (
            this.currentToolStn !== this.settingsToolStn ||
            this.currentToolStnUnload !== this.settingsToolStnUnload ||
            this.currentToolSensorAfterExtruder !== this.settingsToolSensorAfterExtruder
        )
    }

    toggleLane(lane: string) {
        if (this.lane_loaded === lane) {
            this.doSend(`TOOL_UNLOAD LANE=${lane}`)

            return
        }

        this.doSend(`CHANGE_TOOL LANE=${lane}`)
    }

    updateToolheadSensors(args: { name: string; value: number }) {
        this.changedValue = true
        this.doSend(`UPDATE_TOOLHEAD_SENSORS EXTRUDER=${this.name} ${args.name}=${args.value}`)
    }

    saveExtruderValues() {
        this.changedValue = false
        const gcode = `SAVE_EXTRUDER_VALUES EXTRUDER=${this.name}`
        this.doSend(gcode)
    }

    doSend(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped src="@/components/dialogs/afcSettings.css"></style>
