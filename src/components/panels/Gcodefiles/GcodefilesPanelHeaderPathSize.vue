<template>
    <div class="gfps">
        <span class="gfps__path">
            <ss-icon :icon="icons.FolderOpen" :size="14" class="gfps__icon" />
            <path-navigation
                :path="currentPath"
                :base-directory-label="'/gcodes'"
                :on-segment-click="clickPathNavGoToDirectory" />
        </span>
        <ss-tooltip v-if="disk_usage !== null">
            <template #activator="{ on, attrs }">
                <span class="gfps__disk" tabindex="0" v-bind="attrs" v-on="on">
                    <span class="gfps__meter" aria-hidden="true">
                        <i :style="{ width: `${usedPercent}%` }" :data-low="usedPercent > 90 ? '' : null" />
                    </span>
                    {{ $t('Files.FreeDisk') }}: {{ formatFilesize(disk_usage.free) }}
                </span>
            </template>
            {{ $t('Files.Used') }}: {{ formatFilesize(disk_usage.used) }}
            <br />
            {{ $t('Files.Free') }}: {{ formatFilesize(disk_usage.free) }}
            <br />
            {{ $t('Files.Total') }}: {{ formatFilesize(disk_usage.total) }}
        </ss-tooltip>
    </div>
</template>

<script lang="ts">
/**
 * Current folder as a clickable path, and free disk space with a usage bar
 * (details on hover) - Mainsail GcodefilesPanelHeaderPathSize.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { FolderOpen } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { formatFilesize } from '@/plugins/helpers'
import PathNavigation from '@/components/ui/PathNavigation.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { PathNavigation, SsIcon, SsTooltip } })
export default class GcodefilesPanelHeaderPathSize extends Mixins(BaseMixin, GcodefilesMixin) {
    formatFilesize = formatFilesize
    icons = { FolderOpen }

    get directory() {
        return this.$store.getters['files/getDirectory']('gcodes' + this.currentPath)
    }

    get disk_usage(): { used: number; free: number; total: number } {
        return this.directory?.disk_usage ?? { used: 0, free: 0, total: 0 }
    }

    get usedPercent(): number {
        if (!this.disk_usage.total) return 0
        return Math.min(100, Math.round((this.disk_usage.used / this.disk_usage.total) * 100))
    }

    clickPathNavGoToDirectory(segment: { location: string }): void {
        this.currentPath = segment.location
    }
}
</script>

<style scoped>
.gfps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 16px;
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
}
.gfps__path {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow-wrap: anywhere;
}
.gfps__icon {
    flex: none;
    color: var(--ss-icon);
}
.gfps__path :deep(.navigation-segment) {
    color: var(--ss-accent-text);
    cursor: pointer;
}
.gfps__path :deep(.navigation-segment:hover) {
    text-decoration: underline;
}
.gfps__path :deep(.navigation-divider) {
    margin: 0 4px;
    color: var(--ss-text-faint);
}
.gfps__disk {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text-faint);
    font-variant-numeric: tabular-nums;
}
.gfps__meter {
    position: relative;
    width: 48px;
    height: 4px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-2);
}
.gfps__meter i {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--ss-accent);
}
.gfps__meter i[data-low] {
    background: var(--ss-warning);
}
</style>
