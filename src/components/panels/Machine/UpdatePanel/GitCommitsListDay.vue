<template>
    <section class="gcd">
        <h3 class="gcd__date">{{ $t('Machine.UpdatePanel.CommitsOnDate', { date: groupedCommitsDate }) }}</h3>
        <ul class="gcd__list">
            <git-commits-list-day-commit
                v-for="commit of groupedCommits.commits"
                :key="commit.sha"
                :commit="commit"
                :repo="repo" />
        </ul>
    </section>
</template>

<script lang="ts">
/**
 * One day of the commit timeline (Mainsail GitCommitsListDay).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import {
    ServerUpdateManagerStateGitRepo,
    ServerUpdateManagerStateGitRepoGroupedCommits,
} from '@/store/server/updateManager/types'
import GitCommitsListDayCommit from '@/components/panels/Machine/UpdatePanel/GitCommitsListDayCommit.vue'

@Component({ components: { GitCommitsListDayCommit } })
export default class GitCommitsListDay extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly groupedCommits: ServerUpdateManagerStateGitRepoGroupedCommits
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo

    get groupedCommitsDate(): string {
        return new Date(this.groupedCommits.date).toLocaleDateString(this.browserLocale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        })
    }
}
</script>

<style scoped>
.gcd {
    position: relative;
    padding: 0 0 16px 22px;
    font-family: var(--ss-font);
}
/* The timeline: a line with a ring per day */
.gcd::before {
    content: '';
    position: absolute;
    top: 6px;
    bottom: 0;
    left: 5px;
    width: 2px;
    background: var(--ss-line);
}
.gcd::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 0;
    width: 8px;
    height: 8px;
    border: 2px solid var(--ss-icon);
    border-radius: 50%;
    background: var(--ss-surface);
}
.gcd__date {
    margin: 0 0 8px;
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 500;
}
.gcd__list {
    margin: 0;
    padding: 0;
    overflow: hidden;
    border-radius: var(--ss-r-md);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    list-style: none;
}
</style>
