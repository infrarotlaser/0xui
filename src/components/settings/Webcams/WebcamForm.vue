<template>
    <v-form ref="webcamForm" v-model="valid" v-observe-visibility="visibilityChanged" @submit.prevent="submit">
        <div class="set-title">{{ title }}</div>
        <div class="set-body">
            <v-row>
                <v-col class="col-12 col-sm-6">
                    <v-row>
                        <v-col class="d-flex">
                            <ss-menu :items="iconMenuItems" :label="$t('Ss.Settings.Icon')" align="start">
                                <template #activator="{ on, attrs, open }">
                                    <ss-button
                                        class="wf__iconbtn"
                                        :icon="convertWebcamIcon(webcam.icon)"
                                        :icon-right="icons.ChevronDown"
                                        :label="$t('Ss.Settings.Icon')"
                                        :active="open"
                                        v-bind="attrs"
                                        v-on="on" />
                                </template>
                            </ss-menu>
                            <v-text-field
                                v-model="webcam.name"
                                :label="$t('Settings.WebcamsTab.Name')"
                                hide-details="auto"
                                outlined
                                :rules="[rules.required, rules.unique]"
                                class="_webcam-settings-name-field"
                                dense />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <v-text-field
                                v-model="webcam.stream_url"
                                :label="$t('Settings.WebcamsTab.UrlStream')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="rulesStreamUrl" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <v-text-field
                                v-model="webcam.snapshot_url"
                                :label="$t('Settings.WebcamsTab.UrlSnapshot')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="rulesSnapshotUrl" />
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="py-2">
                            <ss-select
                                v-model="webcam.service"
                                :items="serviceItems"
                                :label="$t('Settings.WebcamsTab.Service')"
                                class="set-ctl" />
                        </v-col>
                    </v-row>
                    <v-row v-if="hasTargetFps || hasRotate">
                        <v-col v-if="hasAspectRatio" class="py-2">
                            <v-text-field
                                v-model="webcam.aspect_ratio"
                                :label="$t('Settings.WebcamsTab.AspectRatio')"
                                hide-details="auto"
                                outlined
                                dense
                                :rules="[rules.required, rules.aspect]" />
                        </v-col>
                        <v-col v-if="hasTargetFps" class="py-2 col-6">
                            <v-text-field
                                v-model="webcam.target_fps"
                                outlined
                                dense
                                hide-details
                                :label="$t('Settings.WebcamsTab.TargetFPS')" />
                        </v-col>
                        <v-col v-if="hasRotate" class="py-2 col-6">
                            <ss-select
                                v-model="webcam.rotation"
                                :items="rotationItems"
                                :label="$t('Settings.WebcamsTab.Rotate')"
                                class="set-ctl" />
                        </v-col>
                    </v-row>
                    <v-row v-if="hasFpsCounter">
                        <v-col class="pt-1 pb-3">
                            <ss-checkbox v-model="hideFps">{{ $t('Settings.WebcamsTab.HideFps') }}</ss-checkbox>
                        </v-col>
                    </v-row>
                    <v-row v-if="hasAudioOption">
                        <v-col class="pt-1 pb-3">
                            <ss-checkbox v-model="enableAudio">{{ $t('Settings.WebcamsTab.EnableAudio') }}</ss-checkbox>
                        </v-col>
                    </v-row>
                    <v-row>
                        <v-col class="pt-1 pb-3">
                            <div class="v-label v-label--active text-subtitle-1">
                                {{ $t('Settings.WebcamsTab.FlipWebcam') }}
                            </div>
                        </v-col>
                    </v-row>
                    <v-row class="mt-0">
                        <v-col class="py-0">
                            <ss-checkbox v-model="webcam.flip_horizontal">
                                {{ $t('Settings.WebcamsTab.Horizontally') }}
                            </ss-checkbox>
                        </v-col>
                        <v-col class="py-0">
                            <ss-checkbox v-model="webcam.flip_vertical">
                                {{ $t('Settings.WebcamsTab.Vertically') }}
                            </ss-checkbox>
                        </v-col>
                    </v-row>
                    <template v-if="nozzleCrosshairAvialable">
                        <v-row>
                            <v-col class="pt-3 pb-3">
                                <div class="v-label v-label--active text-subtitle-1">
                                    {{ $t('Settings.WebcamsTab.NozzleCrosshair') }}:
                                </div>
                            </v-col>
                        </v-row>
                        <v-row class="mt-0">
                            <v-col class="py-0">
                                <ss-checkbox v-model="nozzleCrosshair">
                                    {{ $t('Settings.WebcamsTab.Enable') }}
                                </ss-checkbox>
                            </v-col>
                            <v-col v-if="nozzleCrosshair" class="py-0">
                                <span class="wf__color">
                                    <settings-color-field
                                        :value="nozzleCrosshairColor"
                                        :label="$t('Settings.WebcamsTab.Color')"
                                        @input="updateLogoColor" />
                                    <span>{{ $t('Settings.WebcamsTab.Color') }}</span>
                                </span>
                            </v-col>
                        </v-row>
                        <v-row v-if="nozzleCrosshair">
                            <v-col>
                                <div class="wf__size">
                                    <span>{{ $t('Settings.WebcamsTab.Size') }}</span>
                                    <ss-slider
                                        v-model="nozzleCrosshairSize"
                                        :max="1"
                                        :min="0.01"
                                        :step="0.01"
                                        :label="$t('Settings.WebcamsTab.Size')"
                                        class="wf__slider" />
                                    <span class="wf__val">{{ Math.round(nozzleCrosshairSize * 100) }} %</span>
                                </div>
                            </v-col>
                        </v-row>
                    </template>
                </v-col>
                <v-col class="col-12 col-sm-6 text-center" align-self="center">
                    <webcam-wrapper v-if="showPreviewWebcam" :webcam="previewWebcam" page="settings" />
                </v-col>
            </v-row>
        </div>
        <div class="set-actions d-flex justify-end">
            <ss-button variant="ghost" @click="closeForm">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" :disabled="!valid">{{ actionButtonText }}</ss-button>
        </div>
    </v-form>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsColorField from '@/components/settings/SettingsColorField.vue'
import { ChevronDown, Pencil, Trash2 } from 'lucide'

import WebcamMixin from '@/components/mixins/webcam'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'

@Component({
    components: {
        SettingsColorField,
        SettingsRow,
    },
})
export default class WebcamForm extends Mixins(BaseMixin, WebcamMixin) {
    icons = { ChevronDown, Pencil, Trash2 }

    @Prop({ type: Object, required: true }) private webcam!: GuiWebcamStateWebcam
    @Prop({ type: String, default: 'create' }) readonly type!: 'create' | 'edit'

    selectIcon = false
    valid = false
    oldWebcamName = ''

    showPreviewWebcam = false
    previewWebcam: GuiWebcamStateWebcam = {} as GuiWebcamStateWebcam
    previewDebounce: ReturnType<typeof setTimeout> | null = null

    rules = {
        required: (value: string) => value !== '' || this.$t('Settings.WebcamsTab.Required'),
        unique: (value: string) => !this.existsWebcamName(value) || this.$t('Settings.WebcamsTab.NameAlreadyExists'),
        aspect: (value: string) => {
            const match = value.toString().match(/^(\d+)\s*[:/]\s*(\d+)$/)
            if (!match) return this.$t('Settings.WebcamsTab.InvalidAspectRatio')

            const width = parseInt(match[1])
            const height = parseInt(match[2])

            if (width < 1 || height < 1) return this.$t('Settings.WebcamsTab.InvalidAspectRatio')

            return true
        },
    }

    get webcams() {
        return this.$store.state.gui.webcams?.webcams ?? []
    }

    get title() {
        if (this.type === 'create') return this.$t('Settings.WebcamsTab.CreateWebcam')

        return this.$t('Settings.WebcamsTab.EditWebcam')
    }

    get actionButtonText() {
        if (this.type === 'create') return this.$t('Settings.WebcamsTab.SaveWebcam')

        return this.$t('Settings.WebcamsTab.UpdateWebcam')
    }

    get rotationItems() {
        const options = [0, 90, 180, 270]
        const output: { value: number; text: string }[] = []

        options.forEach((value: number) => {
            output.push({ value, text: `${value}°` })
        })

        return output
    }

    get rulesStreamUrl() {
        const rules = []

        if (this.webcam.service !== 'mjpegstreamer-adaptive') {
            rules.push(this.rules.required)
        }

        return rules
    }

    get rulesSnapshotUrl() {
        const rules = []

        if (this.webcam.service === 'mjpegstreamer-adaptive') {
            rules.push(this.rules.required)
        }

        return rules
    }

    get serviceItems() {
        return [
            { value: 'mjpegstreamer', text: this.$t('Settings.WebcamsTab.Mjpegstreamer') },
            { value: 'mjpegstreamer-adaptive', text: this.$t('Settings.WebcamsTab.MjpegstreamerAdaptive') },
            { value: 'uv4l-mjpeg', text: this.$t('Settings.WebcamsTab.Uv4lMjpeg') },
            { value: 'html-video', text: this.$t('Settings.WebcamsTab.HtmlVideo') },
            { value: 'iframe', text: this.$t('Settings.WebcamsTab.HtmlIframe') },
            { value: 'webrtc-camerastreamer', text: this.$t('Settings.WebcamsTab.WebrtcCameraStreamer') },
            { value: 'webrtc-go2rtc', text: this.$t('Settings.WebcamsTab.WebrtcGo2rtc') },
            { value: 'webrtc-mediamtx', text: this.$t('Settings.WebcamsTab.WebrtcMediaMTX') },
            { value: 'hlsstream', text: this.$t('Settings.WebcamsTab.Hlsstream') },
            { value: 'jmuxer-stream', text: this.$t('Settings.WebcamsTab.JMuxerStream') },
            { value: 'webrtc-janus', text: this.$t('Settings.WebcamsTab.WebrtcJanus') },
        ]
    }

    get iconMenuItems() {
        return this.iconItems.map((icon: { value: string; text: string }) => ({
            label: String(icon.text),
            icon: this.convertWebcamIcon(icon.value),
            selected: this.webcam.icon === icon.value,
            action: () => (this.webcam.icon = icon.value),
        }))
    }

    get iconItems() {
        return [
            { value: 'mdiPrinter3d', text: this.$t('Settings.WebcamsTab.IconPrinter') },
            { value: 'mdiPrinter3dNozzle', text: this.$t('Settings.WebcamsTab.IconNozzle') },
            { value: 'mdiRadiatorDisabled', text: this.$t('Settings.WebcamsTab.IconBed') },
            { value: 'mdiWebcam', text: this.$t('Settings.WebcamsTab.IconCam') },
            { value: 'mdiAlbum', text: this.$t('Settings.WebcamsTab.IconFilament') },
            { value: 'mdiDoor', text: this.$t('Settings.WebcamsTab.IconDoor') },
            { value: 'mdiRaspberryPi', text: this.$t('Settings.WebcamsTab.IconMcu') },
            { value: 'mdiCampfire', text: this.$t('Settings.WebcamsTab.IconHot') },
        ]
    }

    get classIconButtonArrow() {
        const classes = ['_transition']

        if (this.selectIcon) classes.push('_rotate-180')

        return classes
    }

    get hasTargetFps() {
        return ['mjpegstreamer-adaptive', 'jmuxer-stream'].includes(this.webcam.service)
    }

    get hasRotate() {
        return [
            'hlsstream',
            'html-video',
            'iframe',
            'jmuxer-stream',
            'mjpegstreamer',
            'mjpegstreamer-adaptive',
            'uv4l-mjpeg',
            'webrtc-camerastreamer',
            'webrtc-go2rtc',
            'webrtc-janus',
            'webrtc-mediamtx',
        ].includes(this.webcam.service)
    }

    get hasFpsCounter() {
        return ['mjpegstreamer', 'mjpegstreamer-adaptive'].includes(this.webcam.service)
    }

    get hasAspectRatio() {
        return ['iframe'].includes(this.webcam.service)
    }

    get hasAudioOption() {
        return ['webrtc-go2rtc'].includes(this.webcam.service)
    }

    get hideFps() {
        return this.webcam.extra_data?.hideFps ?? false
    }

    set hideFps(newVal) {
        if (!('extra_data' in this.webcam)) {
            this.webcam.extra_data = {
                hideFps: newVal,
            }

            return
        }

        this.webcam.extra_data!.hideFps = newVal
    }

    get enableAudio() {
        return this.webcam.extra_data?.enableAudio ?? false
    }

    set enableAudio(newVal) {
        if (!('extra_data' in this.webcam)) {
            this.webcam.extra_data = {
                enableAudio: newVal,
            }

            return
        }

        this.webcam.extra_data!.enableAudio = newVal
    }

    get nozzleCrosshairAvialable() {
        return ['mjpegstreamer', 'mjpegstreamer-adaptive', 'webrtc-camerastreamer'].includes(this.webcam.service)
    }

    get nozzleCrosshair() {
        return this.webcam.extra_data?.nozzleCrosshair ?? false
    }

    set nozzleCrosshair(newVal) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshair = newVal

        this.webcam.extra_data = extraData
    }

    get nozzleCrosshairColor() {
        return this.webcam.extra_data?.nozzleCrosshairColor ?? '#ff0000'
    }

    set nozzleCrosshairColor(newVal: string) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshairColor = newVal

        this.webcam.extra_data = extraData
    }

    updateLogoColor(color: string | { hex: string }) {
        if (typeof color === 'object') {
            this.nozzleCrosshairColor = color.hex
            return
        }

        this.nozzleCrosshairColor = color
    }

    get nozzleCrosshairSize() {
        return this.webcam.extra_data?.nozzleCrosshairSize ?? 0.1
    }

    set nozzleCrosshairSize(newVal: number) {
        const extraData = { ...(this.webcam.extra_data ?? {}) }
        extraData.nozzleCrosshairSize = newVal

        this.webcam.extra_data = extraData
    }

    mounted() {
        this.oldWebcamName = this.webcam.name
        this.previewWebcam = this.cloneWebcam(this.webcam)
    }

    beforeDestroy() {
        if (this.previewDebounce) clearTimeout(this.previewDebounce)
    }

    cloneWebcam(webcam: GuiWebcamStateWebcam): GuiWebcamStateWebcam {
        return JSON.parse(JSON.stringify(webcam))
    }

    @Watch('webcam', { deep: true })
    onWebcamChanged() {
        if (this.previewDebounce) clearTimeout(this.previewDebounce)

        this.previewDebounce = setTimeout(() => {
            this.previewWebcam = this.cloneWebcam(this.webcam)
        }, 500)
    }

    existsWebcamName(name: string) {
        name = name.toLowerCase().trim()

        const count =
            this.webcams.find((webcam: GuiWebcamStateWebcam) => webcam.name.toLowerCase().trim() === name)?.length ?? 0

        // If we are creating a new webcam, we only want to check if the name already exists
        if (this.type === 'create') return count !== 0

        // If we are editing a webcam, we want to check if the name only exists once (the one we are editing)
        return count >= 1
    }

    visibilityChanged(newVal: boolean) {
        this.showPreviewWebcam = newVal
    }

    submit() {
        if (this.type === 'create') {
            this.save()
            return
        }

        this.update()
    }

    async save() {
        await this.$store.dispatch('gui/webcams/store', this.webcam)
        this.$emit('close')
    }

    async update() {
        await this.$store.dispatch('gui/webcams/update', { webcam: this.webcam, oldWebcamName: this.oldWebcamName })
        this.$emit('close')
    }

    closeForm() {
        this.$emit('close')
    }
}
</script>

<style scoped>
::v-deep ._transition svg {
    transition: transform 500ms;
}
::v-deep ._rotate-180 svg {
    transform: rotate(180deg);
}

.v-item-group {
    button:hover::before,
    button:focus::before {
        opacity: 0 !important;
    }
    ._menu-button {
        height: 40px;
        width: 62px;
        border: 1px solid rgba(255, 255, 255, 0.25) !important;
    }
    ._menu-button:hover {
        border-color: rgba(255, 255, 255, 1) !important;
    }
    ._menu-button:focus {
        border: 2px solid var(--color-primary) !important;
    }
}

._webcam-settings-name-field ::v-deep .v-text-field__details {
    margin-bottom: -12px !important;
}
.wf__color {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text);
    font-size: 13px;
}
.wf__size {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--ss-text);
    font-size: 13px;
}
.wf__slider {
    flex: 1;
}
.wf__val {
    min-width: 5ch;
    color: var(--ss-text-strong);
    font-variant-numeric: tabular-nums;
    text-align: right;
}
</style>
