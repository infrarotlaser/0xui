<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.UpdatePanel.AreYouSure')"
        :width="600"
        persistent
        card-class="machine-update-hint-dialog">
        <div class="uhl">
            <update-hint-alert
                v-for="repo of filteredModules"
                :key="repo.name"
                :repo="repo.data"
                :bool-title="true"
                @open-commit-history="openCommitHistory(repo.data)" />
        </div>
        <ss-checkbox v-model="checkboxUpdateQuestion">{{ $t('Machine.UpdatePanel.IUnderstandTheRisks') }}</ss-checkbox>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Machine.UpdatePanel.Abort') }}</ss-button>
            <ss-button variant="primary" :disabled="!checkboxUpdateQuestion" @click="updateAll">
                {{ $t('Machine.UpdatePanel.StartUpdate') }}
            </ss-button>
        </template>
        <git-commits-list v-model="boolShowCommitHistory" :repo="showCommitsRepo" />
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Confirm "update all" (Mainsail UpdateHintAll): a warning per repo or web
 * client with an update, each with its commit history. Closes when the
 * update starts; the checkbox is cleared each time it opens.
 */
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import semver from 'semver'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateGitRepo, ServerUpdateManagerStateGuiList } from '@/store/server/updateManager/types'
import GitCommitsList from '@/components/panels/Machine/UpdatePanel/GitCommitsList.vue'
import UpdateHintAlert from '@/components/panels/Machine/UpdatePanel/UpdateHintAlert.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { GitCommitsList, SsButton, SsCheckbox, SsDialog, UpdateHintAlert } })
export default class UpdateHintAll extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    checkboxUpdateQuestion = false
    boolShowCommitHistory = false
    showCommitsRepo: ServerUpdateManagerStateGitRepo | null = null

    get modules(): ServerUpdateManagerStateGuiList[] {
        return this.$store.getters['server/updateManager/getUpdateManagerList'] ?? []
    }

    get filteredModules(): ServerUpdateManagerStateGuiList[] {
        return this.modules.filter((module) => {
            if (module.type === 'git' && module.data?.commits_behind?.length) return true

            return (
                module.type === 'web' &&
                !!semver.valid(module.data?.remote_version, { loose: true }) &&
                !!semver.valid(module.data?.version, { loose: true }) &&
                semver.gt(module.data?.remote_version, module.data?.version, { loose: true })
            )
        })
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (newVal) this.checkboxUpdateQuestion = false
    }

    openCommitHistory(repo: ServerUpdateManagerStateGitRepo): void {
        this.showCommitsRepo = repo
        this.boolShowCommitHistory = true
    }

    updateAll(): void {
        this.$emit('update-all')
        this.closeDialog()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.uhl {
    max-height: 50vh;
    overflow-y: auto;
}
</style>
