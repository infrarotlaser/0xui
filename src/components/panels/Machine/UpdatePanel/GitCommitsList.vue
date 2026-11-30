<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.UpdatePanel.Commits')"
        :width="800"
        persistent
        card-class="machine-update-commits-dialog">
        <div class="gcl">
            <git-commits-list-day
                v-for="group of groupedCommits"
                :key="group.date.getTime()"
                :repo="repo"
                :grouped-commits="group" />
            <div v-if="displayFullHistoryWaring" class="gcl__more">
                <p>{{ $t('Machine.UpdatePanel.MoreCommitsInfo') }}</p>
                <ss-button size="sm" :icon="icons.ExternalLink" :href="linkToGithub" target="_blank">
                    {{ $t('Machine.UpdatePanel.LinkToGithub') }}
                </ss-button>
            </div>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The commits an update brings (Mainsail GitCommitsList), grouped by day as a
 * timeline, with a link to GitHub for the rest when Moonraker reports 30 or
 * more. The link falls back to the repo name when repo_name is missing
 * (upstream wrote "undefined" into the URL).
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { ExternalLink } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import {
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateGitRepoCommit,
    ServerUpdateManagerStateGitRepoGroupedCommits,
} from '@/store/server/updateManager/types'
import GitCommitsListDay from '@/components/panels/Machine/UpdatePanel/GitCommitsListDay.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { GitCommitsListDay, SsButton, SsDialog } })
export default class GitCommitsList extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo | null

    icons = { ExternalLink }

    get commitsBehind(): ServerUpdateManagerStateGitRepoCommit[] {
        return this.repo?.commits_behind ?? []
    }

    get groupedCommits(): ServerUpdateManagerStateGitRepoGroupedCommits[] {
        const output: ServerUpdateManagerStateGitRepoGroupedCommits[] = []
        let lastCommit: ServerUpdateManagerStateGitRepoCommit | null = null

        this.commitsBehind.forEach((commit) => {
            const lastCommitDate = new Date((lastCommit?.date ?? 0) * 1000)
            const commitDate = new Date(commit.date * 1000)

            if (
                commitDate.getFullYear() !== lastCommitDate.getFullYear() ||
                commitDate.getMonth() !== lastCommitDate.getMonth() ||
                commitDate.getDate() !== lastCommitDate.getDate()
            ) {
                output.push({ date: commitDate, commits: [] })
            }

            output[output.length - 1].commits.push(commit)
            lastCommit = commit
        })

        return output
    }

    get displayFullHistoryWaring(): boolean {
        return this.commitsBehind.length >= 30
    }

    get lastCommit(): ServerUpdateManagerStateGitRepoCommit | undefined {
        return this.commitsBehind.slice(-1)[0]
    }

    get linkToGithub(): string {
        const repoName = this.repo?.repo_name ?? this.repo?.name ?? ''
        return `https://github.com/${this.repo?.owner}/${repoName}/commits/${this.repo?.branch}/?after=${this.lastCommit?.sha}+0`
    }
}
</script>

<style scoped>
.gcl {
    display: grid;
    max-height: min(65vh, 560px);
    overflow-y: auto;
}
.gcl__more {
    display: grid;
    justify-items: start;
    gap: 8px;
    margin: 12px 0 0 22px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
    font: 13px/1.5 var(--ss-font);
}
.gcl__more p {
    margin: 0;
}
</style>
