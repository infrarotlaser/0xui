<template>
    <div>
        <div class="set-body">
            <h3 class="set-title">{{ $t('Settings.MiscellaneousTab.LightPresets', { name }) }}</h3>
            <template v-if="presets.length">
                <div v-for="(preset, index) in presets" :key="preset.id">
                    <div v-if="index" class="set-sep" />
                    <settings-miscellaneous-tab-light-presets-list-entry
                        :type="type"
                        :name="name"
                        :preset="preset"
                        @edit-preset="editPreset" />
                </div>
            </template>
            <p v-else class="mb-0 text-center font-italic">{{ $t('Settings.MiscellaneousTab.NoPresetFound') }}</p>
        </div>
        <div class="set-actions">
            <span class="set-spacer" />
            <ss-button variant="ghost" @click="close">{{ $t('Buttons.Close') }}</ss-button>
            <ss-button variant="primary" @click="createPreset">
                {{ $t('Settings.MiscellaneousTab.AddPreset') }}
            </ss-button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { caseInsensitiveSort } from '@/plugins/helpers'
import { GuiMiscellaneousStateEntryPreset } from '@/store/gui/miscellaneous/types'

@Component({
    components: { SettingsRow },
})
export default class SettingsMiscellaneousTabLightPresetsList extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare type: string
    @Prop({ type: String, required: true }) declare name: string

    get entry() {
        const entries = this.$store.state.gui.miscellaneous.entries ?? {}
        const key =
            Object.keys(entries).find((key) => {
                const entry = entries[key]
                return entry.type === this.type && entry.name === this.name
            }) ?? ''

        return entries[key] ?? {}
    }

    get presets() {
        if (!this.entry) return []

        const presets = this.entry.presets ?? {}

        const output: GuiMiscellaneousStateEntryPreset[] = []
        Object.keys(presets).forEach((key) => {
            const preset = presets[key]

            output.push({
                ...preset,
                id: key,
            })
        })

        return caseInsensitiveSort(output, 'name')
    }

    editPreset(presetId: string) {
        this.$emit('edit-preset', presetId)
    }

    close() {
        this.$emit('close')
    }

    createPreset() {
        this.$emit('create-preset')
    }
}
</script>
