<template>
    <div class="set-host">
        <ss-button
            v-if="showActivator"
            icon-only
            variant="ghost"
            :icon="icons.Settings2"
            :label="$t('Settings.InterfaceSettings')"
            @click="showSettings = true" />
        <ss-dialog
            v-model="showSettings"
            :title="$t('Settings.InterfaceSettings')"
            :width="960"
            persistent
            flush
            card-class="settings-menu-dialog">
            <div class="set" :class="{ 'set--mobile': isMobile }" @keydown.esc="showSettings = false">
                <nav class="set__nav" :aria-label="$t('Settings.InterfaceSettings')">
                    <button
                        v-for="tab of tabTitles"
                        :key="tab.name"
                        type="button"
                        class="set__tab"
                        :aria-current="activeTab === tab.name ? 'page' : null"
                        @click="activeTab = tab.name">
                        <ss-icon :icon="tab.icon" :size="16" />
                        <span class="set__tablabel">{{ tab.title }}</span>
                    </button>
                </nav>
                <div ref="settingsScroll" class="set__content settings-tabs">
                    <component :is="'settings-' + activeTab + '-tab'" @scrollToTop="scrollToTop" />
                </div>
            </div>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
/**
 * Interface settings (Mainsail TheSettingsMenu): tab list beside the content
 * on wide screens, a scrolling tab strip above it on phones, same tabs and
 * order (General first, the rest alphabetical, Timelapse only with the
 * component). `open(tab)` and the OPEN_SETTINGS event open it from elsewhere.
 */
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import {
    Box,
    Clapperboard,
    Code,
    FilePen,
    Flame,
    Grid3x3,
    LayoutDashboard,
    Menu,
    Palette,
    Printer,
    Settings,
    Settings2,
    SlidersHorizontal,
    SquareTerminal,
    ToggleLeft,
    Webcam,
} from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { EventBus, OPEN_SETTINGS } from '@/plugins/eventBus'
import SettingsGeneralTab from '@/components/settings/SettingsGeneralTab.vue'
import SettingsWebcamsTab from '@/components/settings/SettingsWebcamsTab.vue'
import SettingsMacrosTab from '@/components/settings/SettingsMacrosTab.vue'
import SettingsControlTab from '@/components/settings/SettingsControlTab.vue'
import SettingsConsoleTab from '@/components/settings/SettingsConsoleTab.vue'
import SettingsPresetsTab from '@/components/settings/SettingsPresetsTab.vue'
import SettingsRemotePrintersTab from '@/components/settings/SettingsRemotePrintersTab.vue'
import SettingsUiSettingsTab from '@/components/settings/SettingsUiSettingsTab.vue'
import SettingsDashboardTab from '@/components/settings/SettingsDashboardTab.vue'
import SettingsGCodeViewerTab from '@/components/settings/SettingsGCodeViewerTab.vue'
import SettingsEditorTab from '@/components/settings/SettingsEditorTab.vue'
import SettingsTimelapseTab from '@/components/settings/SettingsTimelapseTab.vue'
import SettingsNavigationTab from '@/components/settings/SettingsNavigationTab.vue'
import SettingsMiscellaneousTab from '@/components/settings/SettingsMiscellaneousTab.vue'
import SettingsHeightmapTab from '@/components/settings/SettingsHeightmapTab.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

interface SettingsTab {
    icon: SsIconSource
    name: string
    title: string
}

@Component({
    components: {
        SettingsUiSettingsTab,
        SettingsRemotePrintersTab,
        SettingsPresetsTab,
        SettingsConsoleTab,
        SettingsControlTab,
        SettingsMacrosTab,
        SettingsWebcamsTab,
        SettingsGeneralTab,
        SettingsDashboardTab,
        SettingsGCodeViewerTab,
        SettingsEditorTab,
        SettingsTimelapseTab,
        SettingsMiscellaneousTab,
        SettingsNavigationTab,
        SettingsHeightmapTab,
        SsButton,
        SsDialog,
        SsIcon,
    },
})
export default class TheSettingsMenu extends Mixins(BaseMixin) {
    /** The stageshow top bar has its own settings button and calls open(). */
    @Prop({ type: Boolean, default: true }) declare readonly showActivator: boolean

    icons = { Settings2 }

    showSettings = false
    activeTab = 'general'

    get tabTitles(): SettingsTab[] {
        const tabs: SettingsTab[] = [
            { icon: Settings, name: 'general', title: this.$t('Settings.GeneralTab.General').toString() },
            { icon: Palette, name: 'ui-settings', title: this.$t('Settings.UiSettingsTab.UiSettings').toString() },
            { icon: LayoutDashboard, name: 'dashboard', title: this.$t('Settings.DashboardTab.Dashboard').toString() },
            { icon: Webcam, name: 'webcams', title: this.$t('Settings.WebcamsTab.Webcams').toString() },
            { icon: Code, name: 'macros', title: this.$t('Settings.MacrosTab.Macros').toString() },
            { icon: SlidersHorizontal, name: 'control', title: this.$t('Settings.ControlTab.Control').toString() },
            { icon: SquareTerminal, name: 'console', title: this.$t('Settings.ConsoleTab.Console').toString() },
            { icon: Flame, name: 'presets', title: this.$t('Settings.PresetsTab.PreheatPresets').toString() },
            {
                icon: Printer,
                name: 'remote-printers',
                title: this.$t('Settings.RemotePrintersTab.RemotePrinters').toString(),
            },
            { icon: Box, name: 'g-code-viewer', title: this.$t('Settings.GCodeViewerTab.GCodeViewer').toString() },
            { icon: FilePen, name: 'editor', title: this.$t('Settings.EditorTab.Editor').toString() },
            {
                icon: ToggleLeft,
                name: 'miscellaneous',
                title: this.$t('Settings.MiscellaneousTab.Miscellaneous').toString(),
            },
            { icon: Menu, name: 'navigation', title: this.$t('Settings.NavigationTab.Navigation').toString() },
            { icon: Grid3x3, name: 'heightmap', title: this.$t('Settings.HeightmapTab.Heightmap').toString() },
        ]

        if (this.moonrakerComponents.includes('timelapse')) {
            tabs.push({
                icon: Clapperboard,
                name: 'timelapse',
                title: this.$t('Settings.TimelapseTab.Timelapse').toString(),
            })
        }

        return tabs.sort((a, b) => {
            if (a.name === 'general') return -1
            if (b.name === 'general') return 1

            const stringA = a.title.toLowerCase()
            const stringB = b.title.toLowerCase()
            if (stringA < stringB) return -1
            if (stringA > stringB) return 1
            return 0
        })
    }

    @Watch('activeTab')
    activeTabWatch(): void {
        this.scrollToTop()
    }

    /** Vuetify overlays opened from a tab (color pickers, tooltips) must sit above this kit dialog. */
    @Watch('showSettings')
    showSettingsWatch(newVal: boolean): void {
        document.body.classList.toggle('ss-settings-open', newVal)
    }

    mounted(): void {
        EventBus.$on(OPEN_SETTINGS, this.open)
    }

    beforeDestroy(): void {
        EventBus.$off(OPEN_SETTINGS, this.open)
        document.body.classList.remove('ss-settings-open')
    }

    open(tab: string | null = null): void {
        if (tab) this.activeTab = tab
        this.showSettings = true
    }

    scrollToTop(): void {
        const el = this.$refs.settingsScroll as HTMLElement | undefined
        el?.scrollTo({ top: 0 })
    }
}
</script>

<style scoped>
.set-host {
    display: contents;
}
.set {
    display: grid;
    grid-template-columns: 212px minmax(0, 1fr);
    height: min(600px, calc(var(--app-height, 100vh) - 140px));
    font-family: var(--ss-font);
}
.set__nav {
    display: grid;
    align-content: start;
    gap: 2px;
    padding: 8px;
    overflow-y: auto;
    border-right: 1px solid var(--ss-line-faint);
}
.set__tab {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 34px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-text);
    font: 500 13px var(--ss-font);
    text-align: left;
    cursor: pointer;
    transition:
        background-color 0.12s ease,
        color 0.12s ease;
}
.set__tab :deep(.ss-icon) {
    flex: none;
    color: var(--ss-icon);
}
@media (hover: hover) {
    .set__tab:hover {
        background: var(--ss-ink-1);
        color: var(--ss-text-strong);
    }
}
.set__tab[aria-current] {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.set__tab[aria-current] :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
.set__tab:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.set__tablabel {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.set__content {
    container-type: inline-size;
    min-width: 0;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 4px 20px 20px;
}
/* Phones: a scrolling tab strip above the content */
.set--mobile {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    height: var(--ss-sheet-body, calc(var(--app-height, 100vh) - 140px));
}
.set--mobile .set__nav {
    display: flex;
    gap: 4px;
    padding: 6px 12px 8px;
    overflow-x: auto;
    overflow-y: hidden;
    border-right: 0;
    border-bottom: 1px solid var(--ss-line-faint);
    scrollbar-width: none;
}
.set--mobile .set__tab {
    flex: none;
    min-height: 36px;
}
.set--mobile .set__content {
    padding: 4px 16px 24px;
}
</style>

<style>
/* Shared look of the settings tabs (classes the converted tabs use) */
.settings-tabs .set-card,
.settings-tabs .set-body {
    display: block;
}
.settings-tabs .set-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 12px 0 4px;
    color: var(--ss-text-strong);
    font: 600 14px var(--ss-font);
}
.settings-tabs .set-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 0 4px;
}
.settings-tabs .set-spacer {
    flex: 1;
}
.settings-tabs .set-sep {
    height: 1px;
    margin: 2px 0;
    background: var(--ss-line-faint);
}
.settings-tabs .set-note {
    display: flex;
    gap: 10px;
    margin: 8px 0;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.settings-tabs .set-note[data-tone='warning'] {
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
}
.settings-tabs .set-note[data-tone='danger'] {
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
}
.settings-tabs .set-note[data-tone='info'] {
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
}
.settings-tabs .set-empty {
    margin: 16px 0;
    color: var(--ss-text-faint);
    font-size: 13px;
    text-align: center;
}
.settings-tabs .set-off {
    opacity: 0.45;
}
.settings-tabs .set-num {
    flex: 0 1 150px;
}
.settings-tabs .set-unit {
    padding-right: 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.settings-tabs .set-row__control > .set-note {
    margin: 0;
}
.settings-tabs .v-select__selections input {
    width: 100px;
}
/* Vuetify overlays opened from a settings tab sit above the kit dialog */
body.ss-settings-open .v-overlay {
    z-index: 2000 !important;
}
body.ss-settings-open .v-dialog__content {
    z-index: 2001 !important;
}
body.ss-settings-open .v-menu__content,
body.ss-settings-open .v-tooltip__content {
    z-index: 2002 !important;
}
</style>
