<template>
    <div>
        <ss-button variant="danger" size="sm" @click="openDialog">
            {{ $t('Settings.GeneralTab.FactoryReset') }}
        </ss-button>
        <ss-dialog
            v-model="showDialog"
            persistent
            :width="380"
            :title="$t('Settings.GeneralTab.FactoryReset')"
            card-class="mainsail-reset-dialog">
            <p class="set-dlg__text">{{ $t('Settings.GeneralTab.FactoryDialog') }}</p>
            <settings-checkbox-list
                :options="resetableNamespaces"
                select-all
                @update:selectedCheckboxes="onSelectResetCheckboxes" />
            <template #actions>
                <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button
                    variant="solid-danger"
                    :loading="loadings.includes('resetMainsail')"
                    @click="resetMainsailAction">
                    {{ $t('Settings.GeneralTab.Reset') }}
                </ss-button>
            </template>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SettingsCheckboxList from '@/components/settings/General/SettingsCheckboxList.vue'

import { TranslateResult } from 'vue-i18n'
import SettingsGeneralDatabase from '@/components/mixins/settingsGeneralDatabase'

@Component({
    components: { SettingsRow, SettingsCheckboxList, SsDialog },
})
export default class SettingsGeneralTabResetDatabase extends Mixins(BaseMixin, SettingsGeneralDatabase) {
    showDialog = false
    resetableNamespaces: { value: string; label: string | TranslateResult }[] = []
    resetCheckboxes: string[] = []

    async mounted() {
        await this.loadResetableNamespaces()
    }

    onSelectResetCheckboxes(resetCheckboxes: string[]) {
        this.resetCheckboxes = resetCheckboxes
    }

    resetMainsailAction() {
        this.$store.dispatch('socket/addLoading', 'resetMainsail')
        this.$store.dispatch('gui/resetMoonrakerDB', this.resetCheckboxes)
    }

    async openDialog() {
        await this.loadResetableNamespaces()
        this.showDialog = true
    }

    async loadResetableNamespaces() {
        this.resetableNamespaces = await this.loadBackupableNamespaces()

        // stop if history is not enabled
        if (!this.moonrakerComponents.includes('history')) return

        this.resetableNamespaces.push({
            value: 'history_jobs',
            label: this.$t('Settings.GeneralTab.DbHistoryJobs'),
        })

        this.resetableNamespaces.push({
            value: 'history_totals',
            label: this.$t('Settings.GeneralTab.DbHistoryTotals'),
        })
    }

    closeDialog() {
        this.showDialog = false
    }
}
</script>

<style scoped>
.set-dlg__text {
    margin: 0 0 12px;
}
</style>
