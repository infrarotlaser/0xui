<template>
    <settings-row :title="outputName" :dynamic-slot-width="true">
        <ss-button v-if="chainCount > 1" size="sm" class="ml-3" :icon="icons.Pencil" @click="openGroups">
            {{ $t('Settings.MiscellaneousTab.Groups') }}
        </ss-button>
        <ss-button size="sm" class="ml-3" :icon="icons.Palette" @click="openPresets">
            {{ $t('Settings.MiscellaneousTab.Presets') }}
        </ss-button>
    </settings-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '../../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Palette, Pencil } from 'lucide'

import { convertName } from '@/plugins/helpers'
import MiscellaneousMixin from '@/components/mixins/miscellaneous'

@Component({
    components: { SettingsRow },
})
export default class SettingsMiscellaneousTabListLight extends Mixins(BaseMixin, MiscellaneousMixin) {
    icons = { Palette, Pencil }

    convertName = convertName

    @Prop({ type: String, required: true }) readonly type!: string
    @Prop({ type: String, required: true }) readonly name!: string

    get outputName() {
        return this.convertName(this.name)
    }

    get settings() {
        const key = `${this.type.toLowerCase()} ${this.name.toLowerCase()}`
        const settings = this.$store.state.printer.configfile?.settings ?? {}

        return settings[key] ?? {}
    }

    get chainCount() {
        return this.settings.chain_count ?? 1
    }

    openGroups() {
        this.$emit('open-page', { page: 'groups', type: this.type, name: this.name })
    }

    openPresets() {
        this.$emit('open-page', { page: 'presets', type: this.type, name: this.name })
    }
}
</script>
