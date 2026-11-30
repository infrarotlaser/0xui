<template>
    <li class="gcc">
        <div class="gcc__main">
            <h4 class="gcc__title">
                {{ title }}
                <button
                    v-if="message"
                    type="button"
                    class="gcc__more"
                    :aria-expanded="String(showDetails)"
                    :aria-label="$t('Ss.Machine.CommitDetails')"
                    @click="showDetails = !showDetails">
                    <ss-icon :icon="icons.Ellipsis" :size="14" />
                </button>
            </h4>
            <p v-if="showDetails" class="gcc__msg">{{ message }}</p>
            <p class="gcc__meta">
                <b>{{ author }}</b>
                {{ commitFormatDate }}
            </p>
        </div>
        <a class="gcc__sha" :href="commitHref" target="_blank" rel="noopener">{{ commitShortSha }}</a>
    </li>
</template>

<script lang="ts">
/**
 * One commit (Mainsail GitCommitsListDayCommit): subject, the full message on
 * demand, author, relative date and a link to the commit. The message is
 * shown as text (upstream inserted it as HTML, so a commit could inject
 * markup into the page).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Ellipsis } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import {
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateGitRepoCommit,
} from '@/store/server/updateManager/types'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class GitCommitsListDayCommit extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly commit: ServerUpdateManagerStateGitRepoCommit
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo

    icons = { Ellipsis }

    showDetails = false

    get title(): string {
        return this.commit.subject
    }

    get message(): string {
        return this.commit.message
    }

    get author(): string {
        return this.commit.author
    }

    get commitFormatDate(): string {
        const commitDay = new Date(this.commit.date * 1000)
        commitDay.setHours(0, 0, 0, 0)
        const todayDay = new Date()
        todayDay.setHours(0, 0, 0, 0)

        const diff = Math.floor((todayDay.getTime() - commitDay.getTime()) / (1000 * 60 * 60 * 24))
        if (diff === 0) {
            const diffHours = Math.floor((new Date().getTime() - this.commit.date * 1000) / (1000 * 60 * 60))
            return this.$t('Machine.UpdatePanel.CommittedHoursAgo', { hours: diffHours }).toString()
        }
        if (diff === 1) return this.$t('Machine.UpdatePanel.CommittedYesterday').toString()
        if (diff < 29) return this.$t('Machine.UpdatePanel.CommittedDaysAgo', { days: diff }).toString()

        return this.$t('Machine.UpdatePanel.CommittedOnDate', {
            date: commitDay.toLocaleDateString(this.browserLocale, { year: 'numeric', month: 'short', day: 'numeric' }),
        }).toString()
    }

    get repo_name(): string {
        return this.repo.repo_name ?? this.repo.name ?? ''
    }

    get commitHref(): string {
        return `https://github.com/${this.repo.owner}/${this.repo_name}/commit/${this.commit.sha}`
    }

    get commitShortSha(): string {
        return this.commit.sha.substring(0, 6)
    }
}
</script>

<style scoped>
.gcc {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 10px 12px;
    font-family: var(--ss-font);
}
.gcc + .gcc {
    border-top: 1px solid var(--ss-line);
}
.gcc__main {
    display: grid;
    flex: 1;
    gap: 4px;
    min-width: 0;
}
.gcc__title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
    overflow-wrap: anywhere;
}
.gcc__more {
    display: grid;
    flex: none;
    place-items: center;
    width: 22px;
    height: 18px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: var(--ss-ink-2);
    color: var(--ss-icon);
    cursor: pointer;
}
.gcc__msg {
    margin: 0;
    color: var(--ss-text);
    font-size: 12px;
    white-space: pre-line;
    overflow-wrap: anywhere;
}
.gcc__meta {
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.gcc__meta b {
    margin-right: 4px;
    color: var(--ss-text);
    font-weight: 600;
}
.gcc__sha {
    flex: none;
    padding: 2px 8px;
    border-radius: var(--ss-r-sm);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    color: var(--ss-text);
    font: 11.5px var(--ss-mono);
    text-decoration: none;
}
.gcc__sha:hover {
    color: var(--ss-accent-text);
}
</style>
