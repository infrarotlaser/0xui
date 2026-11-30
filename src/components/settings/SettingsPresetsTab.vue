<template>
    <div>
        <presets-form v-if="boolForm" :preset="formPreset" @close="boolForm = false" />
        <presets-form-cooldown
            v-else-if="boolFormCooldown"
            :input-gcode="cooldownGcode"
            @close="boolFormCooldown = false" />
        <div v-else class="set-card">
            <div class="set-body">
                <h3 class="set-title">{{ $t('Settings.PresetsTab.PreheatPresets') }}</h3>
                <div v-for="(preset, key) in presets" :key="preset.index">
                    <div v-if="key" class="set-sep" />
                    <presets-entry :preset="preset" @edit="edit" />
                </div>
                <div v-if="presets.length" class="set-sep" />
                <presets-entry-cooldown @edit="boolFormCooldown = true" />
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="primary" @click="createPreset">{{ $t('Settings.PresetsTab.AddPreset') }}</ss-button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'
import { Pencil, Trash2 } from 'lucide'

import PresetsEntry from '@/components/settings/Presets/PresetsEntry.vue'
import PresetsEntryCooldown from '@/components/settings/Presets/PresetsEntryCooldown.vue'
import PresetsForm from '@/components/settings/Presets/PresetsForm.vue'

@Component({
    components: { PresetsForm, PresetsEntryCooldown, PresetsEntry, SettingsRow },
})
export default class SettingsPresetsTab extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    boolForm = false
    boolFormCooldown = false

    formPreset: GuiPresetsStatePreset = {} as GuiPresetsStatePreset

    get presets() {
        return this.$store.getters['gui/presets/getPresets'] ?? []
    }

    get cooldownGcode() {
        return this.$store.getters['gui/presets/getCooldownGcode']
    }

    createPreset() {
        this.formPreset.id = null
        this.formPreset.name = ''
        this.formPreset.values = {}
        this.formPreset.gcode = ''

        this.boolForm = true
    }

    edit(preset: GuiPresetsStatePreset) {
        this.formPreset = structuredClone(preset)
        this.boolForm = true
    }
}
</script>
