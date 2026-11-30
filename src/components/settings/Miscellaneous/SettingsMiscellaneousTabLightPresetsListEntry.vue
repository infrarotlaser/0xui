<template>
    <settings-row :title="preset.name" :sub-title="subTitle" :dynamic-slot-width="true">
        <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="editPreset">{{ $t('Settings.Edit') }}</ss-button>
        <ss-button
            variant="danger"
            size="sm"
            class="ml-3 minwidth-0 px-2"
            :icon="icons.Trash2"
            icon-only
            :label="$t('Buttons.Delete')"
            @click="deletePreset"></ss-button>
    </settings-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Pencil, Trash2 } from 'lucide'

import { GuiMiscellaneousStateEntryPreset } from '@/store/gui/miscellaneous/types'

@Component({
    components: { SettingsRow },
})
export default class SettingsMiscellaneousTabLightPresetsListEntry extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    @Prop({ type: String, required: true }) declare type: string
    @Prop({ type: String, required: true }) declare name: string
    @Prop({ type: Object, required: true }) declare preset: GuiMiscellaneousStateEntryPreset

    get settings() {
        if (!this.type || !this.name) return null

        const key = `${this.type.toLowerCase()} ${this.name.toLowerCase()}`
        return this.$store.state.printer?.configfile?.settings[key] ?? {}
    }

    get colorOrder() {
        if (this.type?.toLowerCase() === 'led') {
            let colorOrder = ''
            if ('red_pin' in this.settings) colorOrder += 'R'
            if ('green_pin' in this.settings) colorOrder += 'G'
            if ('blue_pin' in this.settings) colorOrder += 'B'
            if ('white_pin' in this.settings) colorOrder += 'W'

            return colorOrder
        }

        // is array
        if (Array.isArray(this.settings.color_order)) {
            return this.settings.color_order[0] ?? ''
        }

        return this.settings.color_order ?? ''
    }

    get subTitle() {
        const output: string[] = []

        if (this.colorOrder.includes('R')) output.push(`R: ${this.preset.red}`)
        if (this.colorOrder.includes('G')) output.push(`G: ${this.preset.green}`)
        if (this.colorOrder.includes('B')) output.push(`B: ${this.preset.blue}`)
        if (this.colorOrder.includes('W')) output.push(`W: ${this.preset.white}`)

        return output.join(', ')
    }

    editPreset() {
        this.$emit('edit-preset', this.preset.id)
    }

    deletePreset() {
        this.$store.dispatch('gui/miscellaneous/deletePreset', {
            type: this.type,
            name: this.name,
            presetId: this.preset.id,
        })
    }
}
</script>
