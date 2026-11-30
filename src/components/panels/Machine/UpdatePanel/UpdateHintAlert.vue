<template>
    <div class="uha">
        <strong v-if="boolTitle" class="uha__title">
            {{ $t('Machine.UpdatePanel.UpdateWarning', { name: formatName }) }}
        </strong>
        <p v-if="description1">{{ description1 }}</p>
        <p v-if="description2">{{ description2 }}</p>
        <div class="uha__actions">
            <ss-button
                v-if="configured_type === 'git_repo' && repo.commits_behind?.length"
                size="sm"
                :icon="icons.GitCommitHorizontal"
                @click="$emit('open-commit-history')">
                {{ $t('Machine.UpdatePanel.CommitHistory') }}
            </ss-button>
            <ss-button v-if="externalLink" size="sm" :icon="icons.ExternalLink" :href="externalLink" target="_blank">
                {{ externalLinkText }}
            </ss-button>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The warning shown before an update (Mainsail UpdateHintAlert): what the
 * update affects (Klipper firmware and config, Moonraker, web client or a
 * generic repo), the commit history and the changelog / GitHub link.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ExternalLink, GitCommitHorizontal } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import { capitalize } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class UpdateHintAlert extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo
    @Prop({ required: false, default: false }) declare readonly boolTitle: boolean

    icons = { ExternalLink, GitCommitHorizontal }

    get name(): string {
        return this.repo?.name ?? 'UNKNOWN'
    }

    get formatName(): string {
        return capitalize(this.name)
    }

    get configured_type(): string {
        return this.repo?.configured_type ?? 'UNKNOWN'
    }

    get description1(): string {
        if (this.name === 'klipper') return this.$t('Machine.UpdatePanel.KlipperUpdateQuestionFirmware').toString()
        if (this.name === 'moonraker') return this.$t('Machine.UpdatePanel.MoonrakerUpdateQuestion').toString()
        if (this.configured_type === 'web') return this.$t('Machine.UpdatePanel.WebClientUpdateQuestion').toString()
        return this.$t('Machine.UpdatePanel.GenericUpdateQuestion').toString()
    }

    get description2(): string | null {
        if (this.name === 'klipper') return this.$t('Machine.UpdatePanel.KlipperUpdateQuestionConfig').toString()
        return null
    }

    get repo_name(): string {
        return this.repo.repo_name ?? this.repo.name ?? ''
    }

    get externalLink(): string {
        if (this.name === 'klipper') return '//www.klipper3d.org/Config_Changes.html'
        if (this.name === 'moonraker') return '//moonraker.readthedocs.io/en/latest/changelog/'
        if (this.repo?.configured_type === 'web')
            return `//github.com/${this.repo.owner}/${this.repo_name}/releases/tag/${this.repo.remote_version}`
        return `//github.com/${this.repo.owner}/${this.repo_name}`
    }

    get externalLinkText(): string {
        if (['klipper', 'moonraker'].includes(this.name)) return this.$t('Machine.UpdatePanel.ConfigChanges').toString()
        return this.$t('Machine.UpdatePanel.GitHubPage').toString()
    }
}
</script>

<style scoped>
.uha {
    display: grid;
    gap: 8px;
    margin-bottom: 12px;
    padding: 12px 14px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font: 13px/1.5 var(--ss-font);
}
.uha p {
    margin: 0;
}
.uha__title {
    font-weight: 600;
}
.uha__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
</style>
