<template>
    <div class="set-card">
        <v-form @submit.prevent="saveCooldown">
            <div class="set-title">{{ $t('Settings.PresetsTab.EditCooldown') }}</div>
            <div class="set-body">
                <settings-row :title="$t('Settings.PresetsTab.CustomGCode')">
                    <v-textarea v-model="gcode" outlined hide-details />
                </settings-row>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="ghost" @click="closeForm">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button variant="primary" type="submit">{{ $t('Settings.PresetsTab.UpdateCooldown') }}</ss-button>
            </div>
        </v-form>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Pencil, Trash2 } from 'lucide'

@Component({
    components: { SettingsRow },
})
export default class PresetsFormCooldown extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    @Prop({ required: true }) readonly inputGcode!: string

    gcode = ''

    mounted() {
        this.gcode = this.inputGcode
    }

    closeForm() {
        this.$emit('close')
    }

    saveCooldown() {
        this.$store.dispatch('gui/presets/saveSetting', { name: 'cooldownGcode', value: this.gcode })
        this.closeForm()
    }
}
</script>
