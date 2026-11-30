<template>
    <ss-panel
        v-if="socketIsConnected"
        :icon="icons.Webcam"
        :title="$t('Panels.WebcamPanel.Headline')"
        :collapsible="$route.fullPath !== '/cam'"
        card-class="webcam-panel"
        :margin-bottom="currentPage !== 'page'">
        <template #buttons>
            <ss-menu v-if="showSwitch" :items="camItems" :label="$t('Panels.WebcamPanel.Headline')" :width="220">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        variant="ghost"
                        size="sm"
                        :icon="currentCamIcon"
                        :icon-right="icons.ChevronDown"
                        :active="open"
                        v-bind="attrs"
                        v-on="on">
                        <span class="wc__name">{{ currentCam.name ?? 'unknown' }}</span>
                    </ss-button>
                </template>
            </ss-menu>
        </template>
        <div v-if="webcams.length" class="wc">
            <webcam-wrapper :webcam="currentCam" :page="currentPage" />
        </div>
        <p v-else class="wc__empty">{{ $t('Panels.WebcamPanel.NoWebcam') }}</p>
    </ss-panel>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import { ChevronDown, LayoutGrid, Webcam } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import { mdiMenuDown, mdiViewGrid, mdiWebcam } from '@mdi/js'
import WebcamMixin from '@/components/mixins/webcam'

/**
 * Webcam panel frame (Mainsail WebcamPanel), also the Webcam page's content
 * (current-page="page"): camera switcher in the header; the streamers inside
 * are rebuilt in a later phase.
 */
@Component({ components: { SsButton, SsMenu, SsPanel } })
export default class WebcamPanel extends Mixins(BaseMixin, WebcamMixin) {
    @Prop({ default: 'dashboard' }) declare currentPage?: string

    icons = { ChevronDown, Webcam }
    mdiWebcam = mdiWebcam
    mdiMenuDown = mdiMenuDown
    mdiViewGrid = mdiViewGrid

    get webcams(): GuiWebcamStateWebcam[] {
        return this.$store.getters['gui/webcams/getWebcams']
    }

    get camItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('Panels.WebcamPanel.All').toString(),
                icon: LayoutGrid,
                selected: this.currentCamId === 'all',
                action: () => (this.currentCamId = 'all'),
            },
            ...this.webcams.map((webcam) => ({
                label: webcam.name,
                icon: this.convertWebcamIcon(webcam.icon),
                selected: this.currentCamId === webcam.name,
                action: () => (this.currentCamId = webcam.name),
            })),
        ]
    }

    get currentCamIcon(): string | null {
        return 'icon' in this.currentCam ? this.convertWebcamIcon(this.currentCam.icon) : null
    }

    get showSwitch() {
        return this.webcams.length > 1
    }

    // id changed to name with the refactoring of using moonraker webcam API
    get currentCamId(): string {
        if (this.webcams.length === 1) return this.webcams[0].name ?? 'all'

        const currentCamId = this.$store.state.gui.view.webcam.currentCam[this.currentPage ?? ''] ?? 'all'
        if (this.webcams.findIndex((webcam: GuiWebcamStateWebcam) => webcam.name === currentCamId) !== -1)
            return currentCamId
        else if (currentCamId !== undefined && this.webcams.length === 1) return this.webcams[0].name ?? ''
        else return 'all'
    }

    set currentCamId(newVal: string) {
        this.$store.dispatch('gui/setCurrentWebcam', { page: this.currentPage, value: newVal })
    }

    get currentCam(): GuiWebcamStateWebcam {
        const cam = this.webcams.find((cam: GuiWebcamStateWebcam) => cam.name === this.currentCamId)

        return (
            cam ??
            ({
                name: this.$t('Panels.WebcamPanel.All').toString(),
                service: 'grid',
                icon: mdiViewGrid,
            } as GuiWebcamStateWebcam)
        )
    }
}
</script>

<style scoped>
.wc {
    position: relative;
    overflow: hidden;
    border-radius: 0 0 var(--ss-r-card) var(--ss-r-card);
}
.wc__empty {
    margin: 0;
    padding: 18px;
    color: var(--ss-text-faint);
    font: 13px var(--ss-font);
    text-align: center;
}
.wc__name {
    max-width: 14ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
@media (max-width: 959px) {
    .wc__name {
        display: none;
    }
}
</style>
