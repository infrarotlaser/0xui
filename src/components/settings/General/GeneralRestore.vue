<template>
    <div>
        <input ref="uploadBackupFile" type="file" accept=".json" hidden @change="uploadRestore" />
        <ss-button size="sm" :loading="loadings.includes('restoreUploadButton')" class="ml-3" @click="restoreDb">
            {{ $t('Settings.GeneralTab.Restore') }}
        </ss-button>
        <ss-dialog
            :value="showDialog"
            persistent
            :width="380"
            :title="$t('Settings.GeneralTab.Restore')"
            card-class="mainsail-restore-dialog"
            @input="!$event && closeDialog()">
            <p class="set-dlg__text">{{ $t('Settings.GeneralTab.RestoreDialog') }}</p>
            <settings-checkbox-list
                :options="restoreableNamespaces"
                select-all
                @update:selectedCheckboxes="onSelectRestoreCheckboxes" />
            <template #actions>
                <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button variant="primary" :loading="loadings.includes('restoreDbAction')" @click="restoreDbAction">
                    {{ $t('Settings.GeneralTab.Restore') }}
                </ss-button>
            </template>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Ref } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SettingsCheckboxList from '@/components/settings/General/SettingsCheckboxList.vue'

import { TranslateResult } from 'vue-i18n'
import SettingsGeneralDatabase from '@/components/mixins/settingsGeneralDatabase'
import SettingsGeneralTabBackupDatabase from '@/components/settings/General/GeneralBackup.vue'
import Vue from 'vue'

@Component({
    components: { SettingsGeneralTabBackupDatabase, SettingsRow, SettingsCheckboxList, SsDialog },
})
export default class SettingsGeneralTabRestoreDatabase extends Mixins(BaseMixin, SettingsGeneralDatabase) {
    @Ref() readonly uploadBackupFile!: HTMLInputElement

    showDialog = false
    restoreableNamespaces: { value: string; label: string | TranslateResult }[] = []
    restoreCheckboxes: string[] = []
    restoreObjects: Record<string, unknown> = {}

    onSelectRestoreCheckboxes(backupCheckboxes: string[]) {
        this.restoreCheckboxes = backupCheckboxes
    }

    async restoreDb() {
        this.uploadBackupFile.click()
    }

    uploadRestore() {
        const backup = this.uploadBackupFile?.files?.[0]
        if (!backup) {
            window.console.error('No json uploaded')
            return
        }

        const reader = new FileReader()
        reader.readAsText(backup, 'UTF-8')
        reader.onload = (evt) => {
            this.restoreableNamespaces = []
            try {
                this.restoreObjects = JSON.parse(evt?.target?.result + '')

                const keys = Object.keys(this.restoreObjects)
                this.restoreableNamespaces = keys.map((key) => {
                    const namespace = this.availableKeys.find((namespace) => namespace.value === key)
                    if (namespace) return namespace

                    return { value: key, label: key }
                })

                // sort restoreableNamespaces
                this.restoreableNamespaces = this.restoreableNamespaces.sort(this.sortNamespaces)

                this.openDialog()
            } catch {
                Vue.$toast.error(this.$t('Settings.GeneralTab.CannotReadJson').toString())
            }
        }
        reader.onerror = (evt) => {
            window.console.error(evt)
        }

        // empty input file field
        this.uploadBackupFile.value = ''
    }

    openDialog() {
        this.showDialog = true
    }

    closeDialog() {
        this.showDialog = false
    }

    restoreDbAction() {
        this.$store.dispatch('socket/addLoading', 'restoreDbAction')

        this.$store.dispatch('gui/restoreMoonrakerDB', {
            dbCheckboxes: this.restoreCheckboxes,
            restoreObjects: this.restoreObjects,
        })
    }
}
</script>

<style scoped>
.set-dlg__text {
    margin: 0 0 12px;
}
</style>
