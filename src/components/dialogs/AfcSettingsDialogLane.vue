<template>
    <section class="afcs-sec">
        <h3 class="afcs-title">{{ title }}</h3>
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.DistHub')"
            :sub-title="$t('Panels.AfcPanel.SettingsDialog.DistHubDescription')">
            <ss-number-field
                label="dist_hub"
                name="LENGTH"
                :value="currentDistHub"
                :default-value="settingsDistHub"
                :output-error-msg="true"
                :has-spinner="true"
                :spinner-factor="1"
                :step="1"
                :min="0"
                :max="null"
                :dec="0"
                unit="mm"
                class="set-ctl"
                @submit="setHubDist" />
        </settings-row>
        <div class="afcs-sep" />
        <settings-row
            :mobile-second-row="true"
            :title="$t('Panels.AfcPanel.SettingsDialog.SaveHubDist')"
            :sub-title="$t('Panels.AfcPanel.SettingsDialog.SaveHubDistDescription')"
            :dynamic-slot-width="true">
            <ss-button variant="primary" :icon="icons.Save" :disabled="!enableSaveButton" @click="saveHubDist">
                {{ $t('Panels.AfcPanel.SettingsDialog.WriteToFile') }}
            </ss-button>
        </settings-row>
    </section>
</template>

<script lang="ts">
/** A lane's hub distance (Mainsail AfcSettingsDialogLane): SET_HUB_DIST, written to the config with SAVE_HUB_DIST. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Save } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { convertName } from '@/plugins/helpers'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'

@Component({ components: { SettingsRow, SsButton, SsNumberField } })
export default class AfcSettingsDialogLane extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Save }

    changedValue = false

    get title() {
        const name = convertName(this.name)

        return this.$t('Panels.AfcPanel.SettingsDialog.SettingsForTitle', { name })
    }

    get afcSettingsLane() {
        return this.getAfcLaneSettings(this.name)
    }

    get afcLane() {
        return this.getAfcLaneObject(this.name)
    }

    get settingsDistHub() {
        return this.afcSettingsLane.dist_hub || 0
    }

    get currentDistHub() {
        return this.afcLane.dist_hub || 0
    }

    get enableSaveButton() {
        if (!this.changedValue) return false

        return this.currentDistHub !== this.settingsDistHub
    }

    setHubDist(args: { name: string; value: number }) {
        this.changedValue = true
        this.doSend(`SET_HUB_DIST LANE=${this.name} ${args.name}=${args.value}`)
    }

    saveHubDist() {
        this.changedValue = false
        const gcode = `SAVE_HUB_DIST LANE=${this.name}`
        this.doSend(gcode)
    }

    doSend(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped src="@/components/dialogs/afcSettings.css"></style>
