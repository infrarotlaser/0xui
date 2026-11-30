<template>
    <div class="ue">
        <div class="ue__row">
            <div class="ue__main">
                <span class="ue__name">{{ name }}</span>
                <span class="ue__version">
                    <button
                        v-if="type === 'git_repo' && commitsBehind.length"
                        type="button"
                        class="ue__link"
                        @click="boolShowCommitList = true">
                        <ss-icon :icon="icons.GitCommitHorizontal" :size="14" />
                        {{ versionOutput }}
                    </button>
                    <a
                        v-else-if="type === 'python' && semverUpdatable"
                        class="ue__link"
                        :href="pythonChangelog"
                        target="_blank"
                        rel="noopener">
                        <ss-icon :icon="icons.ExternalLink" :size="14" />
                        {{ versionOutput }}
                    </a>
                    <a
                        v-else-if="isSemverType && semverUpdatable"
                        class="ue__link"
                        :href="webLinkRelease"
                        target="_blank"
                        rel="noopener">
                        <ss-icon :icon="icons.ExternalLink" :size="14" />
                        {{ versionOutput }}
                    </a>
                    <template v-else>{{ versionOutput }}</template>
                </span>
            </div>
            <div class="ue__actions">
                <ss-button
                    v-if="anomalies.length > 0"
                    size="sm"
                    variant="ghost"
                    icon-only
                    :icon="icons.Info"
                    :active="toggleAnomalies"
                    :label="$t('Ss.Machine.Anomalies')"
                    @click="toggleAnomalies = !toggleAnomalies" />
                <ss-menu v-if="!isValid" :items="recoveryItems" :label="name">
                    <template #activator="{ on, attrs }">
                        <ss-button
                            size="sm"
                            :icon="btnIcon"
                            :icon-right="icons.ChevronDown"
                            :disabled="btnDisabled"
                            class="ue__state"
                            :data-tone="btnTone"
                            v-bind="attrs"
                            v-on="on">
                            {{ btnText }}
                        </ss-button>
                    </template>
                </ss-menu>
                <ss-button
                    v-else
                    size="sm"
                    :variant="btnTone === 'primary' ? 'primary' : 'default'"
                    :icon="btnIcon"
                    :disabled="btnDisabled"
                    class="ue__state"
                    :data-tone="btnTone"
                    @click="clickUpdate">
                    {{ btnText }}
                </ss-button>
            </div>
        </div>
        <p v-for="(message, index) in warnings" :key="'warnings_' + index" class="ue__note" data-tone="warning">
            <ss-icon :icon="icons.TriangleAlert" :size="14" />
            <span>{{ message }}</span>
        </p>
        <template v-if="toggleAnomalies">
            <p v-for="(message, index) in anomalies" :key="'anomalies_' + index" class="ue__note" data-tone="info">
                <ss-icon :icon="icons.Info" :size="14" />
                <span>{{ message }}</span>
            </p>
        </template>
        <git-commits-list v-if="type === 'git_repo'" v-model="boolShowCommitList" :repo="repo" />
        <update-hint
            v-model="boolShowUpdateHint"
            :repo="repo"
            @open-commit-history="boolShowCommitList = true"
            @do-update="doUpdate" />
    </div>
</template>

<script lang="ts">
/**
 * One update manager entry (Mainsail UpdatePanelEntry): name (or its desc
 * info tag), version or commits behind (opens the commit list) or a release
 * link, warnings, anomalies on demand, and the state button: update (asks
 * first unless hideUpdateWarnings), up to date, or for an invalid repo a
 * soft/hard recovery menu. Same RPCs as upstream.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import {
    ChevronDown,
    CircleArrowUp,
    CircleCheck,
    CircleHelp,
    CircleX,
    ExternalLink,
    GitCommitHorizontal,
    Info,
    RotateCcw,
    TriangleAlert,
} from 'lucide'
import semver from 'semver'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import GitCommitsList from '@/components/panels/Machine/UpdatePanel/GitCommitsList.vue'
import UpdateHint from '@/components/panels/Machine/UpdatePanel/UpdateHint.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { GitCommitsList, SsButton, SsIcon, SsMenu, UpdateHint } })
export default class UpdatePanelEntry extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo

    icons = { ChevronDown, ExternalLink, GitCommitHorizontal, Info, TriangleAlert }

    boolShowCommitList = false
    boolShowUpdateHint = false
    toggleAnomalies = false

    get name(): string {
        const info_tags = this.repo.info_tags ?? []
        const description = info_tags.find((tag) => tag.startsWith('desc='))
        if (description && description.trim() !== 'desc=') return description.replace('desc=', '').trim()

        return this.repo.name ?? 'UNKNOWN'
    }

    get type(): string {
        return this.repo.configured_type
    }

    get isSemverType(): boolean {
        return ['executable', 'python', 'web', 'zip'].includes(this.type)
    }

    get localVersion(): string | null {
        const version = this.repo.version ?? '?'
        return semver.valid(version, { loose: true }) ? version : null
    }

    get remoteVersion(): string | null {
        const version = this.repo.remote_version ?? '?'
        return semver.valid(version, { loose: true }) ? version : null
    }

    get branch(): string {
        return this.repo.branch ?? 'master'
    }

    get remoteAlias(): string {
        return this.repo.remote_alias ?? 'origin'
    }

    get branchOutput(): string | null {
        if (this.remoteAlias !== 'origin') return `${this.remoteAlias}/${this.branch}`
        if (!['master', 'main'].includes(this.branch)) return this.branch
        return null
    }

    get commitsBehind() {
        return this.repo.commits_behind ?? []
    }

    get fullVersionString(): string | null {
        return this.repo.full_version_string ?? null
    }

    get versionOutput(): string {
        const output = this.branchOutput ? `${this.branchOutput}: ` : ''
        if (this.semverUpdatable) return `${output}${this.localVersion} > ${this.remoteVersion}`

        if (this.commitsBehind.length) {
            const tmp = this.$tc('Machine.UpdatePanel.CommitsAvailable', this.commitsBehind.length, {
                count: this.commitsBehind.length,
            }).toString()
            if (this.localVersion) return `${output}${this.localVersion} > ${tmp}`
            return `${output}${tmp}`
        }

        if (this.fullVersionString) return this.fullVersionString
        if (this.localVersion) return this.localVersion
        return 'UNKNOWN'
    }

    get configuredType(): string {
        return this.repo.configured_type ?? 'git_repo'
    }

    get isValid(): boolean {
        return this.repo.is_valid ?? true
    }

    get isDirty(): boolean {
        return this.repo.is_dirty ?? false
    }

    get isCorrupt(): boolean {
        // Only git repos can be corrupt
        if (this.configuredType !== 'git_repo') return false
        return this.repo.corrupt ?? false
    }

    get debugEnabled(): boolean {
        return this.repo.debug_enabled ?? false
    }

    get isDetached(): boolean {
        if (this.configuredType !== 'git_repo') return false
        return !this.debugEnabled && (this.repo.detached ?? false)
    }

    get existsRecoveryUrl(): boolean {
        return (this.repo.recovery_url ?? '?') !== '?'
    }

    get btnDisabled(): boolean {
        if (['printing', 'paused'].includes(this.printer_state)) return true
        if (!this.isValid || this.isCorrupt || this.isDirty || this.commitsBehind.length) return false
        if (this.isSemverType) return !this.semverUpdatable
        return this.commitsBehind.length === 0
    }

    get btnIcon(): SsIconSource {
        if (this.isDetached || !this.isValid || this.isCorrupt || this.isDirty) return CircleX
        if (this.isSemverType) {
            if (this.semverUpdatable) return CircleArrowUp
            else if (this.localVersion === null || this.remoteVersion === null) return CircleHelp
        }
        if (this.type === 'git_repo' && this.commitsBehind.length) return CircleArrowUp
        return CircleCheck
    }

    /** Upstream's chip colors: orange (problem), primary (update), green (up to date). */
    get btnTone(): 'warning' | 'primary' | 'success' {
        if (this.isCorrupt || this.isDetached || this.isDirty || !this.isValid) return 'warning'
        if (this.isSemverType && this.semverUpdatable) return 'primary'
        if (this.type === 'git_repo' && this.commitsBehind.length) return 'primary'
        return 'success'
    }

    get btnText(): string {
        if (this.isCorrupt) return this.$t('Machine.UpdatePanel.Corrupt').toString()
        if (this.isDetached) return this.$t('Machine.UpdatePanel.Detached').toString()
        if (this.isDirty) return this.$t('Machine.UpdatePanel.Dirty').toString()
        if (!this.isValid) return this.$t('Machine.UpdatePanel.Invalid').toString()
        if (this.isSemverType) {
            if (this.semverUpdatable) return this.$t('Machine.UpdatePanel.Update').toString()
            else if (this.localVersion === null || this.remoteVersion === null)
                return this.$t('Machine.UpdatePanel.Unknown').toString()
        }
        if (this.type === 'git_repo' && this.commitsBehind.length)
            return this.$t('Machine.UpdatePanel.Update').toString()
        return this.$t('Machine.UpdatePanel.UpToDate').toString()
    }

    get recoveryItems(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        if (!this.isCorrupt)
            items.push({
                label: this.$t('Machine.UpdatePanel.SoftRecovery').toString(),
                icon: RotateCcw,
                action: () => this.doRecovery(false),
            })
        items.push({
            label: this.$t('Machine.UpdatePanel.HardRecovery').toString(),
            icon: RotateCcw,
            disabled: !this.existsRecoveryUrl,
            action: () => this.doRecovery(true),
        })
        return items
    }

    get anomalies(): string[] {
        return this.repo.anomalies ?? []
    }

    get warnings(): string[] {
        return this.repo.warnings ?? []
    }

    get semverUpdatable(): boolean {
        if (!this.localVersion || !this.remoteVersion) return false
        return semver.gt(this.remoteVersion, this.localVersion, { loose: true })
    }

    get repo_name(): string {
        return this.repo.repo_name ?? this.repo.name ?? ''
    }

    get githubRepoUrl(): string {
        return `https://github.com/${this.repo.owner}/${this.repo_name}`
    }

    get webLinkRelease(): string {
        return `${this.githubRepoUrl}/releases/tag/${this.repo.remote_version}`
    }

    get pythonChangelog(): string {
        if (this.repo.channel === 'dev')
            return `${this.githubRepoUrl}/compare/${this.repo.current_hash}..${this.repo.remote_hash}`
        if (this.repo.changelog_url) return this.repo.changelog_url
        return this.webLinkRelease
    }

    get hideUpdateWarning(): boolean {
        return this.$store.state.gui.uiSettings.hideUpdateWarnings ?? false
    }

    clickUpdate(): void {
        if (this.hideUpdateWarning) {
            this.doUpdate()
            return
        }
        this.boolShowUpdateHint = true
    }

    doUpdate(): void {
        if (['klipper', 'moonraker'].includes(this.repo.name)) {
            this.$socket.emit('machine.update.' + this.repo.name, {})
            return
        }
        this.$socket.emit('machine.update.client', { name: this.repo.name })
    }

    doRecovery(hard: boolean): void {
        this.$socket.emit('machine.update.recover', { name: this.repo.name, hard })
    }
}
</script>

<style scoped src="@/components/panels/Machine/UpdatePanel/update.css"></style>
