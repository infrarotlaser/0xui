<template>
    <ss-panel :title="$t('Timelapse.Status')" card-class="timelapse-status-panel" :margin-bottom="false">
        <div class="tls">
            <template v-if="framesCount">
                <div v-if="frameUrl" class="tls__frame">
                    <img
                        v-if="!frameFailed"
                        ref="timelapsePreview"
                        :src="frameUrl"
                        :alt="$t('Timelapse.Preview').toString()"
                        :style="webcamStyle"
                        @load="calcRatio"
                        @error="frameFailed = true" />
                    <ss-icon v-else :icon="icons.ImageOff" :size="28" />
                </div>
                <dl class="tls__stats">
                    <div class="tls__stat">
                        <dt>{{ $t('Timelapse.Frames') }}</dt>
                        <dd>{{ framesCount }}</dd>
                    </div>
                    <div class="tls__stat">
                        <dt>{{ $t('Timelapse.EstimatedLength') }}</dt>
                        <dd>{{ estimatedVideoLength }}</dd>
                    </div>
                </dl>
                <div v-if="!['printing', 'paused'].includes(printer_state)" class="tls__actions">
                    <ss-button
                        variant="primary"
                        :icon="icons.Clapperboard"
                        :disabled="disableRenderButton"
                        @click="boolDialogRendersettings = true">
                        {{ $t('Timelapse.Render') }}
                    </ss-button>
                    <ss-button
                        :icon="icons.FolderArchive"
                        :loading="loadings.includes('timelapse_saveframes')"
                        @click="saveFrames">
                        {{ $t('Timelapse.SaveFrames') }}
                    </ss-button>
                </div>
            </template>
            <p v-else class="tls__empty">{{ $t('Timelapse.NoActiveTimelapse') }}</p>

            <div v-if="['printing', 'paused'].includes(printer_state)" class="tls__switches">
                <div class="tls__row">
                    <span>{{ $t('Timelapse.Enabled') }}</span>
                    <ss-toggle v-model="enabled" :label="$t('Timelapse.Enabled').toString()" />
                </div>
                <div v-if="enabled" class="tls__row">
                    <span>{{ $t('Timelapse.Autorender') }}</span>
                    <ss-toggle v-model="autorender" :label="$t('Timelapse.Autorender').toString()" />
                </div>
            </div>
        </div>
        <timelapse-renderingsettings-dialog v-model="boolDialogRendersettings" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * Current timelapse (Mainsail TimelapseStatusPanel): the last frame (flipped
 * and rotated like the camera or Moonraker's snapshot settings), frame count
 * and estimated length, render and save frames when not printing, and the
 * enabled / autorender switches while printing.
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import { Clapperboard, FolderArchive, ImageOff } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import WebcamMixin from '@/components/mixins/webcam'
import TimelapseMixin from '@/components/mixins/timelapse'
import TimelapseRenderingsettingsDialog from '@/components/dialogs/TimelapseRenderingsettingsDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsButton, SsIcon, SsPanel, SsToggle, TimelapseRenderingsettingsDialog } })
export default class TimelapseStatusPanel extends Mixins(BaseMixin, TimelapseMixin, WebcamMixin) {
    @Ref('timelapsePreview') readonly timelapsePreview!: HTMLImageElement | undefined

    icons = { Clapperboard, FolderArchive, ImageOff }

    boolDialogRendersettings = false
    scale = 1
    frameFailed = false

    get frameUrl(): string | null {
        const frame = this.$store.state.server.timelapse?.lastFrame?.file ?? null
        return frame ? this.apiUrl + '/server/files/timelapse_frames/' + frame : null
    }

    get enabled(): boolean {
        return this.$store.state.server.timelapse?.settings?.enabled ?? false
    }

    set enabled(newVal: boolean) {
        this.$socket.emit(
            'machine.timelapse.post_settings',
            { enabled: newVal },
            { action: 'server/timelapse/initSettings' }
        )
    }

    get autorender(): boolean {
        return this.$store.state.server.timelapse?.settings?.autorender ?? false
    }

    set autorender(newVal: boolean) {
        this.$socket.emit(
            'machine.timelapse.post_settings',
            { autorender: newVal },
            { action: 'server/timelapse/initSettings' }
        )
    }

    get disableRenderButton(): boolean {
        return (this.$store.state.server.timelapse?.rendering.status ?? '') === 'running'
    }

    /** Upstream read `in` on config.orig.timelapse directly and threw without a [timelapse] section. */
    get existsSnapshoturlInMoonrakerConfig(): boolean {
        return 'snapshoturl' in (this.$store.state.server.config?.orig?.timelapse ?? {})
    }

    get moonrakerTimelapseConfig() {
        return this.$store.state.server.config?.config?.timelapse ?? {}
    }

    get camId(): string {
        return this.$store.state.server.timelapse?.settings?.camera ?? ''
    }

    get camSettings() {
        return this.$store.getters['gui/webcams/getWebcam'](this.camId)
    }

    get webcamStyle(): Record<string, string> {
        if (this.existsSnapshoturlInMoonrakerConfig) {
            return {
                transform: this.generateTransform(
                    this.moonrakerTimelapseConfig.flip_x ?? false,
                    this.moonrakerTimelapseConfig.flip_y ?? false,
                    0
                ),
            }
        }

        if (!this.camSettings) return {}

        return {
            transform: this.generateTransform(
                this.camSettings.flip_horizontal ?? false,
                this.camSettings.flip_vertical ?? false,
                this.camSettings.rotation ?? 0
            ),
        }
    }

    @Watch('frameUrl')
    onFrameUrl(): void {
        this.frameFailed = false
    }

    saveFrames(): void {
        this.$socket.emit('machine.timelapse.saveframes', {}, { loading: 'timelapse_saveframes' })
    }

    calcRatio(): void {
        const img = this.timelapsePreview
        if (!img) return
        this.scale = img.naturalHeight / img.naturalWidth
        if (this.scale > 1) this.scale = img.naturalWidth / img.naturalHeight
    }
}
</script>

<style scoped>
.tls {
    display: grid;
    gap: 14px;
    padding: 4px 16px 16px;
    font-family: var(--ss-font);
}
.tls__frame {
    display: grid;
    place-items: center;
    min-height: 120px;
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    color: var(--ss-icon-faint);
}
.tls__frame img {
    display: block;
    width: 100%;
}
.tls__stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin: 0;
}
.tls__stat {
    display: grid;
    gap: 2px;
}
.tls__stat dt {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.tls__stat dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.tls__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
.tls__empty {
    margin: 0;
    padding: 12px 0;
    color: var(--ss-text-faint);
    font-size: 13px;
    text-align: center;
}
.tls__switches {
    display: grid;
    border-top: 1px solid var(--ss-line-faint);
}
.tls__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    color: var(--ss-text-strong);
    font-size: 13px;
}
.tls__row + .tls__row {
    border-top: 1px solid var(--ss-line-faint);
}
</style>
