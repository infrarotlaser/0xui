<template>
    <div class="set-card">
        <div v-if="showGeneral" class="set-body">
            <h3 class="set-title">{{ $t('Settings.MacrosTab.General') }}</h3>
            <settings-row :title="$t('Settings.MacrosTab.Management')">
                <ss-select v-model="mode" :items="modes" class="set-ctl" />
            </settings-row>
            <div class="set-sep" />
        </div>
        <template v-if="mode === 'expert'">
            <settings-macros-tab-expert
                @update:showGeneral="updateShowGeneral"
                @scrollToTop="scrollToTop"></settings-macros-tab-expert>
        </template>
        <template v-else>
            <settings-macros-tab-simple></settings-macros-tab-simple>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsMacrosTabSimple from '@/components/settings/SettingsMacrosTabSimple.vue'
import SettingsMacrosTabExpert from '@/components/settings/SettingsMacrosTabExpert.vue'
@Component({
    components: { SettingsMacrosTabExpert, SettingsMacrosTabSimple, SettingsRow },
})
export default class SettingsMacrosTab extends Mixins(BaseMixin) {
    private showGeneral = true

    get modes() {
        return [
            {
                text: this.$t('Settings.MacrosTab.Simple'),
                value: 'simple',
            },
            {
                text: this.$t('Settings.MacrosTab.Expert'),
                value: 'expert',
            },
        ]
    }

    get mode() {
        return this.$store.state.gui?.macros?.mode ?? 'simple'
    }

    set mode(newVal) {
        this.$store.dispatch('gui/macros/saveSetting', { name: 'mode', value: newVal })
    }

    updateShowGeneral(newVal: boolean) {
        this.showGeneral = newVal
    }

    scrollToTop() {
        this.$emit('scrollToTop')
    }
}
</script>
