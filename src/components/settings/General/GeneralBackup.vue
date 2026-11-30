<template>
    <div>
        <ss-button size="sm" :loading="loadings.includes('backupDbButton')" @click="openDialog">
            {{ $t('Settings.GeneralTab.Backup') }}
        </ss-button>
        <ss-dialog
            v-model="showDialog"
            persistent
            :width="380"
            :title="$t('Settings.GeneralTab.Backup')"
            card-class="mainsail-backup-dialog">
            <p class="set-dlg__text">{{ $t('Settings.GeneralTab.BackupDialog') }}</p>
            <settings-checkbox-list
                :options="backupableNamespaces"
                select-all
                @update:selectedCheckboxes="onSelectBackupCheckboxes" />
            <template #actions>
                <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button variant="primary" :loading="loadings.includes('backupMainsail')" @click="backupMainsail">
                    {{ $t('Settings.GeneralTab.Backup') }}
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
export default class SettingsGeneralTabBackupDatabase extends Mixins(BaseMixin, SettingsGeneralDatabase) {
    showDialog = false
    backupableNamespaces: { value: string; label: string | TranslateResult }[] = []
    backupCheckboxes: string[] = []

    async mounted() {
        this.backupableNamespaces = await this.loadBackupableNamespaces()
    }

    onSelectBackupCheckboxes(backupCheckboxes: string[]) {
        this.backupCheckboxes = backupCheckboxes
    }

    async backupMainsail() {
        await this.$store.dispatch('socket/addLoading', 'backupMainsail')
        await this.$store.dispatch('gui/backupMoonrakerDB', this.backupCheckboxes)
        await this.$store.dispatch('socket/removeLoading', 'backupMainsail')
        this.closeDialog()
    }

    async openDialog() {
        this.backupableNamespaces = await this.loadBackupableNamespaces()
        this.showDialog = true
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
