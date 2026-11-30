<template>
    <ss-panel
        v-if="enableUpdateManager"
        :title="$t('Machine.UpdatePanel.UpdateManager')"
        card-class="machine-update-panel"
        :collapsible="true">
        <template #buttons>
            <ss-button
                size="sm"
                variant="ghost"
                :icon="icons.RefreshCw"
                :loading="loadings.includes('loadingBtnSyncUpdateManager')"
                :disabled="['printing', 'paused'].includes(printer_state)"
                @click="btnSync">
                {{ $t('Machine.UpdatePanel.CheckForUpdates') }}
            </ss-button>
        </template>
        <div class="up">
            <template v-if="checkInitState">
                <update-panel-entry v-for="module in modules" :key="module.name" :repo="module.data" />
                <update-panel-entry-system v-if="existsSystemModul" />
                <update-panel-entry-all v-if="showUpdateAll" />
            </template>
            <p v-else class="up__init">
                <ss-icon :icon="icons.Info" :size="16" />
                {{ $t('Machine.UpdatePanel.InitUpdateManager') }}
            </p>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Update manager (Mainsail UpdatePanel): one row per repo/client, the OS
 * packages, and "update all" when more than one thing can be updated.
 * Refresh sends machine.update.status with refresh (not while printing).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Info, RefreshCw } from 'lucide'
import semver from 'semver'
import BaseMixin from '@/components/mixins/base'
import UpdatePanelEntry from '@/components/panels/Machine/UpdatePanel/Entry.vue'
import UpdatePanelEntrySystem from '@/components/panels/Machine/UpdatePanel/EntrySystem.vue'
import UpdatePanelEntryAll from '@/components/panels/Machine/UpdatePanel/EntryAll.vue'
import { ServerUpdateManagerStateGuiList } from '@/store/server/updateManager/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { SsButton, SsIcon, SsPanel, UpdatePanelEntry, UpdatePanelEntryAll, UpdatePanelEntrySystem } })
export default class UpdatePanel extends Mixins(BaseMixin) {
    icons = { Info, RefreshCw }

    get enableUpdateManager(): boolean {
        return this.$store.state.server.components.includes('update_manager')
    }

    get modules(): ServerUpdateManagerStateGuiList[] {
        return this.$store.getters['server/updateManager/getUpdateManagerList'] ?? []
    }

    get existsSystemModul(): boolean {
        return 'system' in this.$store.state.server.updateManager
    }

    get systemPackagesCount(): number {
        return this.$store.state.server.updateManager?.system?.package_count ?? 0
    }

    get checkInitState(): boolean {
        return this.modules.some((module) => module.data.remote_version !== '?')
    }

    get showUpdateAll(): boolean {
        let count = 0
        this.modules.forEach((module) => {
            if (module.type === 'git' && module.data?.commits_behind?.length) {
                count++
                return
            }
            if (
                module.type === 'web' &&
                semver.valid(module.data?.remote_version, { loose: true }) &&
                semver.valid(module.data?.version, { loose: true }) &&
                semver.gt(module.data?.remote_version, module.data?.version, { loose: true })
            )
                count++
        })
        if (this.systemPackagesCount > 0) count++
        return count > 1
    }

    btnSync(): void {
        this.$socket.emit(
            'machine.update.status',
            { refresh: true },
            { action: 'server/updateManager/onUpdateStatus', loading: 'loadingBtnSyncUpdateManager' }
        )
    }
}
</script>

<style scoped>
.up {
    display: grid;
    padding: 0 16px 10px;
}
.up > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
.up__init {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
    font: 13px/1.5 var(--ss-font);
}
</style>
