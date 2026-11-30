<template>
    <settings-row :title="preset.name" :sub-title="subTitle">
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
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'
import { convertName } from '@/plugins/helpers'
import { Pencil, Trash2 } from 'lucide'

@Component({
    components: { SettingsRow },
})
export default class PresetsEntry extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    @Prop({ required: true }) readonly preset!: GuiPresetsStatePreset

    get subTitle() {
        const output: string[] = []

        Object.keys(this.preset.values).forEach((key: string) => {
            const values = this.preset.values[key]

            if (values.bool) {
                const name = key.indexOf(' ') ? key.slice(key.indexOf(' ') + 1) : key

                output.push(convertName(name) + ': ' + values.value + '°C')
            }
        })

        if (this.preset.gcode) output.push(this.$t('Settings.PresetsTab.CustomGCode').toString())

        return output.join(', ')
    }

    editPreset() {
        this.$emit('edit', this.preset)
    }

    deletePreset() {
        this.$store.dispatch('gui/presets/delete', this.preset.id)
    }
}
</script>
