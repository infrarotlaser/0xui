<template>
    <nav class="shell-tabs" :aria-label="$t('Ss.Shell.MainNavigation')">
        <component
            :is="point.type === 'link' ? 'a' : 'router-link'"
            v-for="(point, i) in primary"
            :key="`${point.type}-${point.to || point.href}-${i}`"
            class="shell-tabs__tab"
            :to="point.type === 'link' ? null : point.to"
            :href="point.type === 'link' ? point.href : null"
            :target="point.target || null"
            :rel="point.target === '_blank' ? 'noopener' : null"
            :aria-current="isActive(point) ? 'page' : null"
            :data-active="isActive(point) ? '' : null">
            <ss-icon :icon="iconFor(point)" :size="22" />
            <span class="shell-tabs__label">{{ point.title }}</span>
        </component>

        <ss-popover v-if="overflow.length" sheet="always" :label="$t('Ss.Shell.More')">
            <template #activator="{ on, attrs }">
                <button
                    type="button"
                    class="shell-tabs__tab"
                    :data-active="overflowActive ? '' : null"
                    :aria-current="overflowActive ? 'page' : null"
                    v-bind="attrs"
                    v-on="on">
                    <ss-icon :icon="icons.Ellipsis" :size="22" />
                    <span class="shell-tabs__label">{{ $t('Ss.Shell.More') }}</span>
                </button>
            </template>
            <template #default="{ close }">
                <div class="shell-tabs__more" @click="onMoreClick($event, close)">
                    <component
                        :is="point.type === 'link' ? 'a' : 'router-link'"
                        v-for="(point, i) in overflow"
                        :key="`o-${point.type}-${point.to || point.href}-${i}`"
                        class="shell-tabs__row"
                        :to="point.type === 'link' ? null : point.to"
                        :href="point.type === 'link' ? point.href : null"
                        :target="point.target || null"
                        :rel="point.target === '_blank' ? 'noopener' : null"
                        :data-active="isActive(point) ? '' : null">
                        <ss-icon :icon="iconFor(point)" :size="20" />
                        <span>{{ point.title }}</span>
                    </component>
                    <div class="shell-tabs__about">
                        <about-dialog />
                    </div>
                </div>
            </template>
        </ss-popover>
    </nav>
</template>

<script lang="ts">
/**
 * The phone navigation: a bottom tab bar in the navigation order the user
 * set. With more than five destinations the fifth tab becomes "More",
 * which opens a sheet with the rest.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Ellipsis } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import NavigationMixin, { NaviPoint } from '@/components/mixins/navigation'
import AboutDialog from '@/components/dialogs/AboutDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import { naviIcon } from '@/components/shell/navIcons'

const MAX_TABS = 5

@Component({ components: { AboutDialog, SsIcon, SsPopover } })
export default class ShellTabBar extends Mixins(BaseMixin, NavigationMixin) {
    icons = { Ellipsis }

    get primary(): NaviPoint[] {
        const all = this.visibleNaviPoints
        return all.length <= MAX_TABS ? all : all.slice(0, MAX_TABS - 1)
    }

    get overflow(): NaviPoint[] {
        const all = this.visibleNaviPoints
        return all.length <= MAX_TABS ? [] : all.slice(MAX_TABS - 1)
    }

    get overflowActive(): boolean {
        return this.overflow.some((p) => this.isActive(p))
    }

    iconFor(point: NaviPoint): SsIconSource {
        return naviIcon(point)
    }

    onMoreClick(e: MouseEvent, close: () => void): void {
        if ((e.target as HTMLElement).closest('.shell-tabs__row')) close()
    }

    isActive(point: NaviPoint): boolean {
        if (point.target === '_blank' || !point.to) return false
        return this.$route.path === point.to
    }
}
</script>

<style scoped>
.shell-tabs {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 7;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    padding: 6px max(8px, env(safe-area-inset-right, 0px)) calc(6px + env(safe-area-inset-bottom, 0px))
        max(8px, env(safe-area-inset-left, 0px));
    background: var(--ss-chrome);
    box-shadow: inset 0 1px 0 var(--ss-line);
    font-family: var(--ss-font);
}
.shell-tabs__tab {
    display: grid;
    justify-items: center;
    gap: 3px;
    min-width: 0;
    padding: 4px 0;
    border: 0;
    background: none;
    color: var(--ss-text-faint);
    font: 500 10px/1.2 var(--ss-font);
    text-decoration: none;
    cursor: pointer;
    transition: color 0.15s ease;
}
.shell-tabs__tab :deep(.ss-icon) {
    transition: transform var(--ss-d-bouncy) var(--ss-e-bouncy);
}
.shell-tabs__tab:active :deep(.ss-icon) {
    transform: scale(0.88);
}
.shell-tabs__tab[data-active] {
    color: var(--ss-accent-text);
}
.shell-tabs__tab:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
    border-radius: var(--ss-r-md);
}
.shell-tabs__label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.shell-tabs__more {
    display: grid;
    padding: 4px 8px 12px;
}
.shell-tabs__row {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 48px;
    padding: 0 12px;
    border-radius: var(--ss-r-md);
    color: var(--ss-text-strong);
    font-size: 15px;
    text-decoration: none;
}
.shell-tabs__row :deep(.ss-icon) {
    color: var(--ss-icon);
}
.shell-tabs__row[data-active] {
    background: var(--ss-ink-2);
}
.shell-tabs__row[data-active] :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
.shell-tabs__about {
    display: flex;
    justify-content: center;
    padding-top: 10px;
}
</style>
