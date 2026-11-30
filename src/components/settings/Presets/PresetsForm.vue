<template>
    <div class="set-card">
        <v-form v-model="valid" @submit.prevent="savePreset">
            <div class="set-title">{{ title }}</div>
            <div class="set-body">
                <v-row v-if="boolInvalidMin" class="mt-3">
                    <v-col class="py-0">
                        <div class="set-note" data-tone="danger" role="note">
                            {{ $t('Settings.PresetsTab.PresetInfo') }}
                        </div>
                    </v-col>
                </v-row>
                <settings-row :title="$t('Settings.PresetsTab.Name')">
                    <v-text-field
                        v-model="preset.name"
                        :placeholder="$t('Settings.PresetsTab.PresetNamePlaceholder')"
                        hide-details="auto"
                        :rules="[rules.required, rules.unique]"
                        dense
                        outlined />
                </settings-row>
                <div v-for="(value, key) of preset.values" :key="key">
                    <div class="set-sep" />
                    <settings-row :title="converNameObject(key)">
                        <ss-checkbox v-model="value.bool" />
                        <v-text-field
                            v-model.number="value.value"
                            hide-details="auto"
                            :rules="[rules.invalid]"
                            type="number"
                            suffix="°C"
                            dense
                            outlined
                            hide-spin-buttons
                            @focus="$event.target.select()" />
                    </settings-row>
                </div>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.PresetsTab.CustomGCode')">
                    <v-textarea v-model="preset.gcode" outlined hide-details />
                </settings-row>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="ghost" @click="closeForm">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button variant="primary" type="submit" :disabled="!valid">{{ storeButtonText }}</ss-button>
            </div>
        </v-form>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'
import { convertName } from '@/plugins/helpers'
import { Pencil, Trash2 } from 'lucide'

@Component({
    components: { SettingsRow },
})
export default class PresetsForm extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    @Prop({ required: true }) readonly preset!: GuiPresetsStatePreset

    valid = false
    boolInvalidMin = false

    private rules = {
        required: (value: string) => value !== '' || this.$t('Settings.PresetsTab.ErrorNameRequired'),
        unique: (value: string) => !this.existsPresetName(value) || this.$t('Settings.PresetsTab.ErrorNameNotUnique'),
        invalid: (value: string) => parseFloat(value) >= 0 || this.$t('Settings.PresetsTab.ErrorInvalidValue'),
    }

    get title() {
        if (this.preset.id === null) return this.$t('Settings.PresetsTab.CreateHeadline')

        return this.$t('Settings.PresetsTab.EditHeadline')
    }

    get storeButtonText() {
        if (this.preset.id === null) return this.$t('Settings.PresetsTab.StoreButton')

        return this.$t('Settings.PresetsTab.UpdateButton')
    }

    get presets() {
        return this.$store.getters['gui/presets/getPresets'] ?? []
    }

    get available_heaters() {
        return (this.$store.state.printer?.heaters?.available_heaters ?? []).sort()
    }

    get available_temperature_fans() {
        return (this.$store.state.printer?.heaters?.available_sensors ?? [])
            .filter((name: string) => name.startsWith('temperature_fan '))
            .sort()
    }

    mounted() {
        const presetValues = Object.keys(this.preset.values)

        // add missing heaters to preset
        this.available_heaters
            .filter((name: string) => !presetValues.includes(name))
            .forEach((name: string) => {
                this.preset.values[name] = {
                    bool: false,
                    type: 'heater',
                    value: 0,
                }
            })

        // add missing temperature_fans to preset
        this.available_temperature_fans
            .filter((name: string) => !presetValues.includes(name))
            .forEach((name: string) => {
                this.preset.values[name] = {
                    bool: false,
                    type: 'temperature_fan',
                    value: 0,
                }
            })

        // remove unused values from preset
        presetValues
            .filter(
                (name: string) =>
                    !this.available_heaters.includes(name) && !this.available_temperature_fans.includes(name)
            )
            .forEach((name) => {
                delete this.preset.values[name]
            })
    }

    existsPresetName(name: string) {
        return this.presets.some(
            (preset: GuiPresetsStatePreset) => preset.name === name && preset.id !== this.preset.id
        )
    }

    converNameObject(name: string) {
        return convertName(name.replace('temperature_fan ', ''))
    }

    closeForm() {
        this.$emit('close')
    }

    savePreset() {
        let setValues = 0
        Object.keys(this.preset.values).forEach((key: string) => {
            if (this.preset.values[key].bool) setValues++
        })
        if (this.preset.gcode.length) setValues++

        // stop here, when no values are set
        if (setValues === 0) {
            this.boolInvalidMin = true
            return
        }

        const values = structuredClone(this.preset)

        // create new preset, if id === null
        if (this.preset.id === null) {
            this.$store.dispatch('gui/presets/store', { values })
            this.closeForm()
            return
        }

        // update existing preset
        this.$store.dispatch('gui/presets/update', { id: this.preset.id, values })
        this.closeForm()
    }
}
</script>
