<template>
    <div>
        <div class="set-card">
            <div class="set-body">
                <settings-row :title="$t('Settings.UiSettingsTab.Logo')">
                    <ss-button
                        v-if="logoColor.toLowerCase() !== defaultLogoColor.toLowerCase()"
                        variant="ghost"
                        size="sm"
                        class="minwidth-0"
                        :icon="icons.RotateCcw"
                        icon-only
                        :label="$t('Ss.Reset')"
                        @click="logoColor = defaultLogoColor"></ss-button>
                    <settings-color-field
                        :value="logoColor"
                        :label="$t('Settings.UiSettingsTab.Logo')"
                        @input="logoColor = $event" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.UiSettingsTab.Primary')">
                    <ss-button
                        v-if="primaryColor.toLowerCase() !== defaultPrimaryColor.toLowerCase()"
                        variant="ghost"
                        size="sm"
                        class="minwidth-0"
                        :icon="icons.RotateCcw"
                        icon-only
                        :label="$t('Ss.Reset')"
                        @click="primaryColor = defaultPrimaryColor"></ss-button>
                    <settings-color-field
                        :value="primaryColor"
                        :label="$t('Settings.UiSettingsTab.Primary')"
                        @input="primaryColor = $event" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Ss.Settings.Animations')"
                    :sub-title="$t('Ss.Settings.AnimationsDescription')">
                    <ss-select v-model="motion" :items="motionOptions" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.GcodeThumbnails')"
                    :sub-title="$t('Settings.UiSettingsTab.GcodeThumbnailsDescription')"
                    :dynamic-slot-width="true">
                    <ss-button
                        variant="primary"
                        size="sm"
                        href="https://docs.mainsail.xyz/overview/features/thumbnails"
                        target="_blank">
                        {{ $t('Settings.UiSettingsTab.Guide') }}
                    </ss-button>
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.BoolBigThumbnail')"
                    :sub-title="$t('Settings.UiSettingsTab.BoolBigThumbnailDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="boolBigThumbnail" />
                </settings-row>
                <template v-if="boolBigThumbnail">
                    <div class="set-sep" />
                    <settings-row
                        :title="$t('Settings.UiSettingsTab.PrintstatusThumbnailZoom')"
                        :sub-title="$t('Settings.UiSettingsTab.PrintstatusThumbnailZoomDescription')"
                        :dynamic-slot-width="true">
                        <ss-toggle v-model="printstatusThumbnailZoom" />
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.UiSettingsTab.BigThumbnailBackground')">
                        <ss-button
                            v-if="bigThumbnailBackground.toLowerCase() !== defaultBigThumbnailBackground.toLowerCase()"
                            variant="ghost"
                            size="sm"
                            class="minwidth-0"
                            :icon="icons.RotateCcw"
                            icon-only
                            :label="$t('Ss.Reset')"
                            @click="bigThumbnailBackground = defaultBigThumbnailBackground"></ss-button>
                        <settings-color-field
                            :value="bigThumbnailBackground"
                            :label="$t('Settings.UiSettingsTab.BigThumbnailBackground')"
                            @input="bigThumbnailBackground = $event" />
                    </settings-row>
                </template>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DisplayCANCEL_PRINT')"
                    :sub-title="$t('Settings.UiSettingsTab.DisplayCANCEL_PRINTDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="displayCancelPrint" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ProgressAsFavicon')"
                    :sub-title="$t('Settings.UiSettingsTab.ProgressAsFaviconDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="progressAsFavicon" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.LockSliders')"
                    :sub-title="$t('Settings.UiSettingsTab.LockSlidersDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="lockSliders" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    v-show="lockSliders"
                    :title="$t('Settings.UiSettingsTab.LockSlidersDelay')"
                    :sub-title="$t('Settings.UiSettingsTab.LockSlidersDelayDescription')"
                    :dynamic-slot-width="true">
                    <ss-text-field
                        v-model="lockSlidersDelay"
                        class="set-num"
                        type="number"
                        :min="0"
                        :step="0.5"
                        inputmode="decimal"
                        :error="lockSlidersDelay < 0 ? $t('Ss.Settings.MustBePositive') : ''">
                        <template #append><span class="set-unit">s</span></template>
                    </ss-text-field>
                </settings-row>
                <div v-show="lockSliders" class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ConfirmOnEmergencyStop')"
                    :sub-title="$t('Settings.UiSettingsTab.ConfirmOnEmergencyStopDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="confirmOnEmergencyStop" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ConfirmOnCoolDown')"
                    :sub-title="$t('Settings.UiSettingsTab.ConfirmOnCoolDownDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="confirmOnCoolDown" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ConfirmOnPowerDeviceChange')"
                    :sub-title="$t('Settings.UiSettingsTab.ConfirmOnPowerDeviceChangeDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="confirmOnPowerDeviceChange" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ConfirmOnCancelJob')"
                    :sub-title="$t('Settings.UiSettingsTab.ConfirmOnCancelJobDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="confirmOnCancelJob" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.NavigationStyle')"
                    :sub-title="$t('Settings.UiSettingsTab.NavigationStyleDescription')">
                    <ss-select v-model="navigationStyleSetting" :items="navigationStyles" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DefaultNavigationState')"
                    :sub-title="$t('Settings.UiSettingsTab.DefaultNavigationStateDescription')">
                    <ss-select
                        v-model="defaultNavigationStateSetting"
                        :items="defaultNavigationStateSettings"
                        class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.BoolHideUploadAndPrintButton')"
                    :sub-title="$t('Settings.UiSettingsTab.BoolHideUploadAndPrintButtonDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="boolHideUploadAndPrintButton" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.PowerDeviceName')"
                    :sub-title="$t('Settings.UiSettingsTab.PowerDeviceNameDescription')"
                    :dynamic-slot-width="true">
                    <ss-select v-model="powerDeviceName" :items="powerDeviceOptions" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.HideSaveConfigButtonForBedMesh')"
                    :sub-title="$t('Settings.UiSettingsTab.HideSaveConfigButtonForBedMeshDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="hideSaveConfigForBedMash" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DisableFanAnimation')"
                    :sub-title="$t('Settings.UiSettingsTab.DisableFanAnimationDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="disableFanAnimation" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ManualProbeDialog')"
                    :sub-title="$t('Settings.UiSettingsTab.ManualProbeDialogDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="boolManualProbeDialog" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.BedScrewsDialog')"
                    :sub-title="$t('Settings.UiSettingsTab.BedScrewsDialogDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="boolBedScrewsDialog" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.ScrewsTiltAdjustDialog')"
                    :sub-title="$t('Settings.UiSettingsTab.ScrewsTiltAdjustDialogDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="boolScrewsTiltAdjustDialog" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.TempchartHeight')"
                    :sub-title="$t('Settings.UiSettingsTab.TempchartHeightDescription')">
                    <settings-slider
                        :value="tempchartHeight"
                        :min="100"
                        :max="500"
                        :step="1"
                        :label="$t('Settings.UiSettingsTab.TempchartHeight')"
                        @change="tempchartHeight = $event">
                        <template #default="{ value }">{{ value }} px</template>
                    </settings-slider>
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.HideUpdateWarnings')"
                    :sub-title="$t('Settings.UiSettingsTab.HideUpdateWarningsDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="hideUpdateWarnings" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DashboardFilesLimit')"
                    :sub-title="$t('Settings.UiSettingsTab.DashboardFilesLimitDescription')">
                    <settings-slider
                        :value="dashboardFilesLimit"
                        :min="0"
                        :max="10"
                        :step="1"
                        :label="$t('Settings.UiSettingsTab.DashboardFilesLimit')"
                        @change="dashboardFilesLimit = $event">
                        <template #default="{ value }">
                            {{ $t('Settings.UiSettingsTab.DashboardFilesLimitLabel', { count: value }) }}
                        </template>
                    </settings-slider>
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DashboardFilesFilter')"
                    :sub-title="$t('Settings.UiSettingsTab.DashboardFilesFilterDescription')">
                    <ss-select v-model="dashboardFilesFilter" :items="dashboardFilesFilters" multiple class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.DashboardHistoryLimit')"
                    :sub-title="$t('Settings.UiSettingsTab.DashboardHistoryLimitDescription')">
                    <settings-slider
                        :value="dashboardHistoryLimit"
                        :min="0"
                        :max="10"
                        :step="1"
                        :label="$t('Settings.UiSettingsTab.DashboardHistoryLimit')"
                        @change="dashboardHistoryLimit = $event">
                        <template #default="{ value }">
                            {{ $t('Settings.UiSettingsTab.DashboardHistoryLimitLabel', { count: value }) }}
                        </template>
                    </settings-slider>
                </settings-row>
                <div class="set-sep" />
                <settings-row
                    :title="$t('Settings.UiSettingsTab.HideOtherInstances')"
                    :sub-title="$t('Settings.UiSettingsTab.HideOtherInstancesDescription')"
                    :dynamic-slot-width="true">
                    <ss-toggle v-model="hideOtherInstances" />
                </settings-row>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { resolveLogoColor } from '@/components/ui/zeroxLogo'
import Component from 'vue-class-component'
import { Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsColorField from '@/components/settings/SettingsColorField.vue'
import SettingsSlider from '@/components/settings/SettingsSlider.vue'
import { defaultLogoColor, defaultPrimaryColor, defaultBigThumbnailBackground, themes } from '@/store/variables'
import { Debounce } from 'vue-debounce-decorator'
import { RotateCcw, Timer } from 'lucide'

import { ServerPowerStateDevice } from '@/store/server/power/types'
import ThemeMixin from '@/components/mixins/theme'
import { clearColorObject, ColorPickerValue } from '@/plugins/helpers'
import { getMotionPreference, MotionPreference, setMotionPreference } from '@/plugins/stageshow'

@Component({
    components: { SettingsColorField, SettingsRow, SettingsSlider },
})
export default class SettingsUiSettingsTab extends Mixins(BaseMixin, ThemeMixin) {
    icons = { RotateCcw, Timer }

    defaultBigThumbnailBackground = defaultBigThumbnailBackground
    motionPreference: MotionPreference = getMotionPreference()

    /** Per device (localStorage), not in the printer's database. */
    get motion(): MotionPreference {
        return this.motionPreference
    }

    set motion(newVal: MotionPreference) {
        this.motionPreference = newVal
        setMotionPreference(newVal)
    }

    get motionOptions() {
        return [
            { text: this.$t('Ss.Settings.AnimationsSystem'), value: 'system' },
            { text: this.$t('Ss.Settings.AnimationsFull'), value: 'full' },
            { text: this.$t('Ss.Settings.AnimationsReduced'), value: 'reduce' },
        ]
    }

    get mode() {
        return this.$store.state.gui.uiSettings.mode
    }

    set mode(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.mode', value: newVal })
    }

    get themeName() {
        return this.$store.getters['gui/theme']
    }

    set themeName(newVal: string) {
        const newTheme = themes.find((theme) => theme.name === newVal)
        if (this.logoColor === this.defaultLogoColor) {
            this.logoColor = newTheme?.colorLogo ?? defaultLogoColor
        }
        if (this.primaryColor === this.defaultPrimaryColor) {
            this.primaryColor = newTheme?.colorPrimary ?? defaultPrimaryColor
        }

        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.theme', value: newVal })
    }

    get modes() {
        return [
            {
                text: this.$t('Settings.UiSettingsTab.ThemeDark'),
                value: 'dark',
            },
            {
                text: this.$t('Settings.UiSettingsTab.ThemeLight'),
                value: 'light',
            },
        ]
    }

    get themes() {
        return themes.map((theme) => {
            return {
                text: theme.displayName,
                value: theme.name,
            }
        })
    }

    get logoColor() {
        return resolveLogoColor(this.$store.state.gui.uiSettings.logo, defaultLogoColor)
    }

    set logoColor(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.logo', value: newVal })
    }

    get defaultLogoColor() {
        return this.theme?.colorLogo ?? defaultLogoColor
    }

    get defaultPrimaryColor() {
        return this.theme?.colorPrimary ?? defaultPrimaryColor
    }

    get primaryColor() {
        return this.$store.state.gui.uiSettings.primary
    }

    set primaryColor(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.primary', value: newVal })
    }

    get boolBigThumbnail() {
        return this.$store.state.gui.uiSettings.boolBigThumbnail
    }

    set boolBigThumbnail(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.boolBigThumbnail', value: newVal })
    }

    get bigThumbnailBackground() {
        return this.$store.state.gui.uiSettings.bigThumbnailBackground
    }

    set bigThumbnailBackground(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.bigThumbnailBackground', value: newVal })
    }

    get displayCancelPrint() {
        return this.$store.state.gui.uiSettings.displayCancelPrint
    }

    set displayCancelPrint(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.displayCancelPrint', value: newVal })
    }

    get progressAsFavicon() {
        return this.$store.state.gui.uiSettings.progressAsFavicon
    }

    set progressAsFavicon(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.progressAsFavicon', value: newVal })
    }

    get confirmOnEmergencyStop() {
        return this.$store.state.gui.uiSettings.confirmOnEmergencyStop
    }

    set confirmOnEmergencyStop(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.confirmOnEmergencyStop', value: newVal })
    }

    get confirmOnCoolDown() {
        return this.$store.state.gui.uiSettings.confirmOnCoolDown
    }

    set confirmOnCoolDown(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.confirmOnCoolDown', value: newVal })
    }

    get confirmOnPowerDeviceChange() {
        return this.$store.state.gui.uiSettings.confirmOnPowerDeviceChange
    }

    set confirmOnPowerDeviceChange(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.confirmOnPowerDeviceChange', value: newVal })
    }

    get confirmOnCancelJob() {
        return this.$store.state.gui.uiSettings.confirmOnCancelJob
    }

    set confirmOnCancelJob(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.confirmOnCancelJob', value: newVal })
    }

    get lockSliders() {
        return this.$store.state.gui.uiSettings.lockSlidersOnTouchDevices
    }

    set lockSliders(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.lockSlidersOnTouchDevices', value: newVal })
    }

    get lockSlidersDelay() {
        return this.$store.state.gui.uiSettings.lockSlidersDelay
    }

    set lockSlidersDelay(newVal) {
        const value = Number(newVal)
        if (!Number.isFinite(value) || value < 0) return

        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.lockSlidersDelay', value })
    }

    get boolWideNavDrawer() {
        return this.$store.state.gui.uiSettings.boolWideNavDrawer ?? false
    }

    get navigationStyleSetting() {
        return this.$store.state.gui.uiSettings.navigationStyle
    }

    set navigationStyleSetting(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.navigationStyle', value: newVal })
    }

    get navigationStyles() {
        return [
            {
                text: this.$t('Settings.UiSettingsTab.NavigationStyleIconsOnly'),
                value: 'iconsOnly',
            },
            {
                text: this.$t('Settings.UiSettingsTab.NavigationStyleIconsAndText'),
                value: 'iconsAndText',
            },
        ]
    }

    get defaultNavigationStateSetting() {
        return this.$store.state.gui.uiSettings.defaultNavigationStateSetting
    }

    set defaultNavigationStateSetting(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.defaultNavigationStateSetting', value: newVal })
    }

    get defaultNavigationStateSettings() {
        return [
            {
                text: this.$t('Settings.UiSettingsTab.DefaultNavigationStateAlwaysOpen'),
                value: 'alwaysOpen',
            },
            {
                text: this.$t('Settings.UiSettingsTab.DefaultNavigationStateAlwaysClosed'),
                value: 'alwaysClosed',
            },
            {
                text: this.$t('Settings.UiSettingsTab.DefaultNavigationStateLastState'),
                value: 'lastState',
            },
        ]
    }

    get boolHideUploadAndPrintButton() {
        return this.$store.state.gui.uiSettings.boolHideUploadAndPrintButton ?? false
    }

    set boolHideUploadAndPrintButton(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.boolHideUploadAndPrintButton', value: newVal })
    }

    get powerDevices() {
        return this.$store.getters['server/power/getDevices'] ?? []
    }

    get autoPowerDevice() {
        return (
            this.powerDevices.find((device: ServerPowerStateDevice) => device.device.toLowerCase() === 'printer')
                ?.device ?? '--'
        )
    }

    get powerDeviceName() {
        return this.$store.state.gui.uiSettings.powerDeviceName ?? null
    }

    set powerDeviceName(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.powerDeviceName', value: newVal })
    }

    get powerDeviceOptions() {
        const items: { text: string; value: string | null }[] = [
            { text: `Auto (${this.autoPowerDevice})`, value: null },
        ]

        this.powerDevices.forEach((device: ServerPowerStateDevice) => {
            items.push({
                text: `${device.device} (${device.type})`,
                value: device.device.toString(),
            })
        })

        return items
    }

    get hideSaveConfigForBedMash() {
        return this.$store.state.gui.uiSettings.hideSaveConfigForBedMash ?? false
    }

    set hideSaveConfigForBedMash(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.hideSaveConfigForBedMash', value: newVal })
    }

    get disableFanAnimation() {
        return this.$store.state.gui.uiSettings.disableFanAnimation ?? false
    }

    set disableFanAnimation(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.disableFanAnimation', value: newVal })
    }

    get boolManualProbeDialog() {
        return this.$store.state.gui.uiSettings.boolManualProbeDialog ?? true
    }

    set boolManualProbeDialog(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.boolManualProbeDialog', value: newVal })
    }

    get boolBedScrewsDialog() {
        return this.$store.state.gui.uiSettings.boolBedScrewsDialog ?? true
    }

    set boolBedScrewsDialog(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.boolBedScrewsDialog', value: newVal })
    }

    get boolScrewsTiltAdjustDialog() {
        return this.$store.state.gui.uiSettings.boolScrewsTiltAdjustDialog ?? true
    }

    set boolScrewsTiltAdjustDialog(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.boolScrewsTiltAdjustDialog', value: newVal })
    }

    get printstatusThumbnailZoom() {
        return this.$store.state.gui.uiSettings.printstatusThumbnailZoom ?? true
    }

    set printstatusThumbnailZoom(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.printstatusThumbnailZoom', value: newVal })
    }

    get tempchartHeight() {
        return this.$store.state.gui.uiSettings.tempchartHeight ?? 250
    }

    set tempchartHeight(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.tempchartHeight', value: newVal })
    }

    get hideUpdateWarnings() {
        return this.$store.state.gui.uiSettings.hideUpdateWarnings ?? false
    }

    set hideUpdateWarnings(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.hideUpdateWarnings', value: newVal })
    }

    get dashboardFilesLimit() {
        return this.$store.state.gui.uiSettings.dashboardFilesLimit ?? 5
    }

    set dashboardFilesLimit(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.dashboardFilesLimit', value: newVal })
    }

    get dashboardFilesFilter() {
        return this.$store.state.gui.uiSettings.dashboardFilesFilter ?? []
    }

    set dashboardFilesFilter(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.dashboardFilesFilter', value: newVal })
    }

    get dashboardFilesFilters() {
        return [
            {
                text: this.$t('Settings.UiSettingsTab.DashboardFilesFilterNew'),
                value: 'new',
            },
            {
                text: this.$t('Settings.UiSettingsTab.DashboardFilesFilterFailed'),
                value: 'failed',
            },
            {
                text: this.$t('Settings.UiSettingsTab.DashboardFilesFilterCompleted'),
                value: 'completed',
            },
        ]
    }

    get dashboardHistoryLimit() {
        return this.$store.state.gui.uiSettings.dashboardHistoryLimit ?? 5
    }

    set dashboardHistoryLimit(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.dashboardHistoryLimit', value: newVal })
    }

    get hideOtherInstances() {
        return this.$store.state.gui.uiSettings.hideOtherInstances ?? false
    }

    set hideOtherInstances(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.hideOtherInstances', value: newVal })
    }

    @Debounce(500)
    updateLogoColor(newVal: ColorPickerValue) {
        this.logoColor = clearColorObject(newVal)
    }

    @Debounce(500)
    updatePrimaryColor(newVal: ColorPickerValue) {
        this.primaryColor = clearColorObject(newVal)
    }

    @Debounce(500)
    updateBigThumbnailBackground(newVal: ColorPickerValue) {
        this.bigThumbnailBackground = clearColorObject(newVal)
    }

    @Watch('theme')
    onThemeChanged(newVal: string) {
        const theme = themes.find((theme) => theme.name === newVal)

        // stop here when no theme was found with this name
        if (!theme) return

        // update logo color to theme logo color if the theme has a colorLogo
        if (theme.colorLogo) this.logoColor = theme.colorLogo
    }
}
</script>
