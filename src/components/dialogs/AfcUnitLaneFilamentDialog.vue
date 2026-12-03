<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.AfcPanel.FilamentForLane', { name })"
        :width="420"
        card-class="afc-unit-lane-filament-dialog">
        <settings-row :title="$t('Panels.AfcPanel.Material')" :sub-title="$t('Panels.AfcPanel.MaterialSubtitle')">
            <ss-text-field v-model="material" placeholder="ABS" class="set-ctl" />
        </settings-row>
        <div class="afcf-sep" />
        <settings-row :title="$t('Panels.AfcPanel.Weight')" :sub-title="$t('Panels.AfcPanel.WeightSubtitle')">
            <ss-text-field
                :value="weight"
                type="number"
                placeholder="1000"
                :min="0"
                :step="1"
                inputmode="numeric"
                class="set-ctl"
                @input="weight = toNumber($event)" />
        </settings-row>
        <div class="afcf-sep" />
        <div class="afcf-color">
            <ss-color-wheel
                :value="wheelValue"
                :size="200"
                :label="$t('Panels.AfcPanel.Color')"
                @input="hex = $event.toUpperCase()"
                @change="setColor" />
            <div class="afcf-color__row">
                <span class="afcf-color__chip" :style="{ background: color }" aria-hidden="true" />
                <ss-text-field
                    v-model="hex"
                    mono
                    :label="$t('Ss.Settings.HexColor')"
                    :error="hexError"
                    class="afcf-color__hex"
                    @enter="submitHex"
                    @blur="submitHex" />
            </div>
        </div>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :disabled="disableSetBtn" @click="setSpool">
                {{ $t('Panels.AfcPanel.SetSpool') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * A lane's filament without Spoolman (Mainsail AfcUnitLaneFilamentDialog):
 * material, weight and color, sent as SET_MATERIAL / SET_WEIGHT / SET_COLOR
 * for what changed. The color comes from the kit wheel or a hex field (so
 * dark filament stays possible), as #RRGGBB like Vuetify's picker gave it.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsColorWheel from '@/components/ss/SsColorWheel.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

import { filamentChanges, HEX_COLOR as HEX, normalizeHex } from '@/components/panels/Afc/afcHelpers'

@Component({ components: { SettingsRow, SsButton, SsColorWheel, SsDialog, SsTextField } })
export default class AfcUnitLaneFilamentDialog extends Mixins(BaseMixin, AfcMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly name: string

    color = '#000000'
    hex = '#000000'
    material = ''
    weight = 0

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get currentColor() {
        return this.lane.color || '#000000'
    }

    get currentMaterial() {
        return this.lane.material ?? ''
    }

    get currentWeight() {
        return Math.round(this.lane.weight ?? 0)
    }

    get wheelValue(): string {
        return HEX.test(this.color) ? normalizeHex(this.color).toLowerCase() : '#ffffff'
    }

    get hexError(): string {
        return this.hex && !HEX.test(this.hex.trim()) ? this.$t('Ss.Settings.InvalidHex').toString() : ''
    }

    get disableSetBtn() {
        return !this.material || !this.weight || !this.color
    }

    toNumber(value: string): number {
        const n = Number(value)
        return Number.isFinite(n) ? n : 0
    }

    setColor(newColor: string) {
        this.color = normalizeHex(newColor)
        this.hex = this.color
    }

    submitHex() {
        if (HEX.test(this.hex.trim())) this.setColor(this.hex)
    }

    setSpool() {
        const gcode = filamentChanges(
            this.name,
            { color: this.color, material: this.material, weight: this.weight },
            { color: this.currentColor, material: this.currentMaterial, weight: this.currentWeight }
        )

        if (gcode.length) this.doSend(gcode.join('\n'))
        this.closeDialog()
    }

    doSend(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    closeDialog() {
        this.showDialog = false
    }

    @Watch('showDialog')
    onShowDialogChange(newValue: boolean) {
        if (!newValue) return

        this.color = this.currentColor
        this.hex = HEX.test(this.currentColor) ? normalizeHex(this.currentColor) : this.currentColor
        this.material = this.currentMaterial
        this.weight = this.currentWeight
    }
}
</script>

<style scoped>
.afcf-sep {
    height: 1px;
    background: var(--ss-line-faint);
}
.afcf-color {
    display: grid;
    justify-items: center;
    gap: 14px;
    padding: 16px 0 4px;
}
.afcf-color__row {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    width: 100%;
    max-width: 260px;
}
.afcf-color__chip {
    flex: none;
    width: 34px;
    height: var(--ss-control);
    border-radius: var(--ss-r-md);
    box-shadow: inset 0 0 0 1px var(--ss-ink-4);
}
.afcf-color__hex {
    flex: 1;
    min-width: 0;
}
</style>
