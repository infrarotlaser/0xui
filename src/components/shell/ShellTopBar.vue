<template>
    <header class="shell-top" :class="`shell-top--${variant}`">
        <ss-button
            v-if="canToggleNav"
            icon-only
            variant="ghost"
            :icon="icons.PanelLeft"
            :label="$t(navOpen ? 'Ss.Shell.HideNavigation' : 'Ss.Shell.ShowNavigation')"
            :active="variant === 'tablet' && navOpen"
            @click="$emit('toggle-nav')" />

        <div v-if="variant === 'mobile'" class="shell-top__brand">
            <router-link to="/" class="shell-top__logo" :aria-label="printerName">
                <zerox-logo :color="logoColor" class="shell-top__logo-img" />
            </router-link>
            <span class="shell-top__name">{{ printerName }}</span>
            <shell-printer-selector v-if="countPrinters" />
        </div>
        <div v-else class="shell-top__title">
            <h1>{{ pageTitle }}</h1>
            <span v-if="(variant === 'tablet' || !navOpen) && printerName" class="shell-top__sub">
                {{ printerName }}
            </span>
        </div>

        <div class="shell-top__actions">
            <ss-button
                v-if="showSaveConfigButton"
                class="shell-top__xs-hide"
                variant="primary"
                :icon="icons.Save"
                :icon-only="!wide"
                :label="$t('Ss.Shell.SaveConfig')"
                :disabled="printerIsPrinting"
                :loading="loadings.includes('topbarSaveConfig')"
                @click="saveConfig" />
            <ss-button
                v-if="boolShowUploadAndPrint"
                class="shell-top__xs-hide"
                :icon="icons.Upload"
                :icon-only="!wide"
                :label="$t('App.TopBar.UploadPrint')"
                :loading="loadings.includes('btnUploadAndStart')"
                @click="btnUploadAndStart" />
            <input
                ref="fileUploadAndStart"
                type="file"
                class="shell-top__file"
                :accept="gcodeInputFileAccept.join(', ')"
                @change="uploadAndStart" />
            <button
                v-if="klippyIsConnected"
                type="button"
                class="shell-top__estop"
                :class="{ 'shell-top__estop--icon': !wide }"
                :aria-label="$t('App.TopBar.EmergencyStop')"
                :title="$t('App.TopBar.EmergencyStop')"
                :aria-busy="loadings.includes('topbarEmergencyStop') ? 'true' : null"
                @click="btnEmergencyStop">
                <ss-icon :icon="icons.OctagonX" :size="18" />
                <span v-if="wide">{{ $t('App.TopBar.EmergencyStop') }}</span>
            </button>
            <shell-notifications />
            <ss-button
                v-if="variant !== 'mobile'"
                icon-only
                variant="ghost"
                :icon="icons.Expand"
                :label="$t('Ss.Glance.Open')"
                @click="btnOpenGlance" />
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Settings"
                :label="$t('Settings.InterfaceSettings')"
                @click="openSettings" />
            <shell-power-menu :glance-entry="variant === 'mobile'" />
        </div>

        <the-settings-menu ref="settings" :show-activator="false" />
        <ss-confirm-dialog
            v-model="showEmergencyStopDialog"
            :title="$t('EmergencyStopDialog.EmergencyStop')"
            :text="$t('EmergencyStopDialog.AreYouSure')"
            :action-label="$t('Buttons.Yes')"
            :cancel-label="$t('Buttons.No')"
            :action-icon="icons.OctagonX"
            danger
            @action="emergencyStop" />
        <shell-upload-progress :upload="uploadSnackbar" @cancel="cancelUpload" />
    </header>
</template>

<script lang="ts">
/**
 * The top bar (Mainsail TheTopbar): page title, or the printer name on
 * phones; Save config when a SAVE_CONFIG is pending; Upload & print with a
 * progress card; the emergency stop (asks first when confirmOnEmergencyStop
 * is set); notifications, glance mode, interface settings and the power menu.
 * Commands, loading keys and visibility rules match Mainsail.
 */
import { resolveLogoColor } from '@/components/ui/zeroxLogo'
import { Component, Mixins, Prop, Ref } from 'vue-property-decorator'
import { Expand, OctagonX, PanelLeft, Save, Settings, Upload } from 'lucide'
import axios, { AxiosProgressEvent, CancelTokenSource } from 'axios'
import BaseMixin from '@/components/mixins/base'
import routes from '@/routes'
import { validGcodeExtensions, defaultLogoColor } from '@/store/variables'
import ZeroxLogo from '@/components/ui/ZeroxLogo.vue'
import TheSettingsMenu from '@/components/TheSettingsMenu.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import ShellNotifications from '@/components/shell/ShellNotifications.vue'
import ShellPowerMenu from '@/components/shell/ShellPowerMenu.vue'
import ShellPrinterSelector from '@/components/shell/ShellPrinterSelector.vue'
import ShellUploadProgress, { UploadState } from '@/components/shell/ShellUploadProgress.vue'
import { openGlance } from '@/components/glance/glanceEntry'

/** Below Mainsail's `md` breakpoint the text buttons collapse to icons. */
const WIDE_MIN = 960

@Component({
    components: {
        ZeroxLogo,
        TheSettingsMenu,
        SsButton,
        SsIcon,
        SsConfirmDialog,
        ShellNotifications,
        ShellPowerMenu,
        ShellPrinterSelector,
        ShellUploadProgress,
    },
})
export default class ShellTopBar extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly variant: 'desktop' | 'tablet' | 'mobile'
    /** The full sidebar is showing, not the icon rail. */
    @Prop({ type: Boolean, default: false }) declare readonly navOpen: boolean
    @Ref() readonly fileUploadAndStart!: HTMLInputElement

    icons = { Expand, OctagonX, PanelLeft, Save, Settings, Upload }
    showEmergencyStopDialog = false
    uploadSnackbar: UploadState = { status: false, filename: '', percent: 0, speed: 0, total: 0 }
    cancelTokenSource: CancelTokenSource | null = null

    get wide(): boolean {
        return this.$vuetify.breakpoint.width >= WIDE_MIN
    }

    /** With the iconsOnly navigation style, desktop has no full sidebar to switch to. */
    get canToggleNav(): boolean {
        if (this.variant === 'desktop') return this.$store.state.gui.uiSettings.navigationStyle !== 'iconsOnly'
        return this.variant === 'tablet'
    }

    get pageTitle(): string {
        const route = routes.find((r) => r.name === this.$route.name)
        const title = route?.title ?? ''
        const key = `Router.${title}`
        return this.$te(key) ? (this.$t(key) as string) : title
    }

    get printerName(): string {
        if (this.$store.state.gui.general.printername.length) return this.$store.state.gui.general.printername
        return this.$store.state.printer.hostname ?? ''
    }

    get countPrinters(): number {
        return this.$store.getters['farm/countPrinters']
    }

    get logoColor(): string {
        return resolveLogoColor(this.$store.state.gui.uiSettings.logo, defaultLogoColor)
    }

    get gcodeInputFileAccept(): string[] {
        return this.isIOS ? [] : validGcodeExtensions
    }

    get saveConfigPending(): boolean {
        return this.$store.state.printer.configfile?.save_config_pending ?? false
    }

    get showSaveConfigButton(): boolean {
        if (!this.klipperReadyForGui) return false
        if (!(this.$store.state.gui.uiSettings.hideSaveConfigForBedMash ?? false)) return this.saveConfigPending

        const pending = Object.keys(this.$store.state.printer.configfile?.save_config_pending_items ?? {})
        return pending.filter((key) => !key.startsWith('bed_mesh ')).length > 0
    }

    get boolShowUploadAndPrint(): boolean {
        return (
            this.klippyIsConnected &&
            this.existGcodesRootDirectory &&
            ['standby', 'complete', 'cancelled'].includes(this.printer_state) &&
            !(this.$store.state.gui.uiSettings.boolHideUploadAndPrintButton ?? false)
        )
    }

    /** Fullscreen is requested inside this click: browsers allow it only from a user gesture. */
    btnOpenGlance(): void {
        openGlance(this.$router, this.$route.fullPath)
    }

    openSettings(): void {
        ;(this.$refs.settings as TheSettingsMenu).open()
    }

    btnEmergencyStop(): void {
        if (this.$store.state.gui.uiSettings.confirmOnEmergencyStop) {
            this.showEmergencyStopDialog = true
            return
        }
        this.emergencyStop()
    }

    emergencyStop(): void {
        this.showEmergencyStopDialog = false
        this.$socket.emit('printer.emergency_stop', {}, { loading: 'topbarEmergencyStop' })
    }

    saveConfig(): void {
        this.$store.dispatch('server/addEvent', { message: 'SAVE_CONFIG', type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: 'SAVE_CONFIG' }, { loading: 'topbarSaveConfig' })
    }

    btnUploadAndStart(): void {
        this.fileUploadAndStart?.click()
    }

    async uploadAndStart(): Promise<void> {
        if (!this.fileUploadAndStart?.files?.length) return

        await this.$store.dispatch('socket/addLoading', { name: 'btnUploadAndStart' })
        const successFiles = []
        for (const file of this.fileUploadAndStart.files) {
            successFiles.push(await this.doUploadAndStart(file))
        }
        await this.$store.dispatch('socket/removeLoading', { name: 'btnUploadAndStart' })

        for (const file of successFiles) {
            this.$toast.success(this.$t('App.TopBar.UploadOfFileSuccessful', { file }).toString())
        }

        this.fileUploadAndStart.value = ''
        if (this.$route.fullPath !== '/') await this.$router.push('/')
    }

    doUploadAndStart(file: File): Promise<unknown> {
        const formData = new FormData()
        formData.append('file', file, file.name)
        formData.append('print', 'true')

        this.uploadSnackbar = { status: true, filename: file.name, percent: 0, speed: 0, total: 0 }

        return new Promise((resolve) => {
            this.cancelTokenSource = axios.CancelToken.source()
            axios
                .post(this.apiUrl + '/server/files/upload', formData, {
                    cancelToken: this.cancelTokenSource.token,
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (e: AxiosProgressEvent) => {
                        this.uploadSnackbar.percent = (e.progress ?? 0) * 100
                        this.uploadSnackbar.speed = e.rate ?? 0
                        this.uploadSnackbar.total = e.total ?? 0
                    },
                })
                .then((result) => {
                    this.uploadSnackbar.status = false
                    resolve(result.data.result)
                })
                .catch(() => {
                    this.uploadSnackbar.status = false
                    this.$store.dispatch('socket/removeLoading', { name: 'btnUploadAndStart' })
                    this.$toast.error(this.$t('App.TopBar.CannotUploadTheFile').toString())
                })
        })
    }

    cancelUpload(): void {
        this.cancelTokenSource?.cancel()
        this.uploadSnackbar.status = false
    }
}
</script>

<style scoped>
.shell-top {
    position: sticky;
    top: env(safe-area-inset-top, 0px);
    z-index: 6;
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 60px;
    padding: 10px 0;
    background: var(--ss-canvas);
    font-family: var(--ss-font);
}
.shell-top--mobile {
    min-height: 52px;
    padding: 6px 0;
    box-shadow: 0 1px 0 var(--ss-line-faint);
}
.shell-top__title {
    display: grid;
    gap: 1px;
    min-width: 0;
}
.shell-top__title h1 {
    margin: 0;
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 20px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.015em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.shell-top__sub {
    color: var(--ss-text);
    font-size: 12px;
}
.shell-top__brand {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}
.shell-top__logo {
    display: grid;
    place-items: center;
    flex: none;
}
.shell-top__logo-img {
    width: auto;
    max-width: 28px;
    height: 22px;
}
.shell-top__name {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 16px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.shell-top__actions {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
    flex: none;
}
.shell-top__file {
    display: none;
}
.shell-top__estop {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: var(--ss-control);
    padding: 0 14px 0 11px;
    border: 0;
    border-radius: var(--ss-r-pill);
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
    font: 600 13px/1 var(--ss-font);
    white-space: nowrap;
    cursor: pointer;
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        background-color 0.15s ease;
}
.shell-top__estop:active {
    transform: scale(0.96);
}
@media (hover: hover) {
    .shell-top__estop:hover {
        background: rgba(239, 68, 68, 0.26);
    }
}
.shell-top__estop:focus-visible {
    outline: 2px solid var(--ss-danger);
    outline-offset: 2px;
}
.shell-top__estop--icon {
    width: var(--ss-control);
    padding: 0;
    justify-content: center;
}
/* Mainsail hides Save config and Upload & print on extra-small screens */
@media (max-width: 599px) {
    .shell-top__xs-hide {
        display: none;
    }
}
</style>
