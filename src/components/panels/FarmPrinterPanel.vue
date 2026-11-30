<template>
    <ss-panel
        ref="panel"
        :title="printer_name"
        card-class="farmprinter-panel"
        class="fpp"
        :class="{ 'fpp--offline': isOffline }"
        :tone="isCurrentPrinter ? 'accent' : ''"
        :loading="printer.socket.isConnecting"
        :margin-bottom="false">
        <template v-if="isCurrentPrinter" #buttons-title>
            <ss-badge tone="accent" dot>{{ $t('Ss.Farm.Current') }}</ss-badge>
        </template>
        <template #buttons>
            <ss-menu v-if="showWebcamSwitch" :items="webcamItems" :label="$t('Ss.Farm.Webcam')" :width="220">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        variant="ghost"
                        size="sm"
                        :icon="currentCamName === 'off' ? icons.VideoOff : icons.Webcam"
                        :icon-right="icons.ChevronDown"
                        :active="open"
                        :label="$t('Ss.Farm.Webcam')"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
        </template>

        <div class="fpp__media" :style="{ height: `${imageHeight}px` }">
            <img v-if="!currentWebcam && printer_image" ref="imageDiv" :src="printer_image" alt="" class="fpp__image" />
            <div v-else ref="imageDiv" class="fpp__placeholder" />
            <div
                v-if="
                    printer.socket.isConnected &&
                    currentCamName !== 'off' &&
                    currentWebcam &&
                    'service' in currentWebcam
                "
                class="webcamContainer">
                <webcam-wrapper :webcam="currentWebcam" :printer-url="printerUrl" :show-fps="false" />
            </div>
            <div class="fpp__caption">
                <span class="fpp__logo">
                    <img v-if="printer_logo" :src="printer_logo" alt="Logo" />
                    <mainsail-logo v-else :color="printerLogoColor" />
                </span>
                <span class="fpp__state">
                    <strong>{{ printer_status }}</strong>
                    <span v-if="printer_current_filename !== ''" class="fpp__file">
                        <ss-icon :icon="icons.File" :size="13" />
                        {{ printer_current_filename }}
                    </span>
                </span>
            </div>
        </div>

        <dl v-if="printer_preview.length" class="fpp__stats">
            <div v-for="object in printer_preview" :key="object.name" class="fpp__stat">
                <dt>{{ object.name }}</dt>
                <dd>{{ object.value }}</dd>
            </div>
        </dl>

        <div class="fpp__foot">
            <ss-button
                :variant="printer.socket.isConnected ? 'primary' : 'default'"
                block
                :icon="printer.socket.isConnected ? icons.ArrowRightLeft : icons.RefreshCw"
                @click="clickPrinter">
                {{
                    printer.socket.isConnected
                        ? $t('Panels.FarmPrinterPanel.SwitchToPrinter')
                        : $t('Panels.FarmPrinterPanel.ReconnectToPrinter')
                }}
            </ss-button>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * One printer on the Farm page (Mainsail FarmPrinterPanel): its image or
 * webcam with logo, status and current file, the preview values (ETA etc.),
 * and switch to / reconnect. Upstream only showed the switch button on
 * hover, which touch screens can't reach; here it is always there.
 */
import { Component, Mixins, Prop, Ref } from 'vue-property-decorator'
import { ArrowRightLeft, ChevronDown, File, RefreshCw, VideoOff, Webcam } from 'lucide'
import { Debounce } from 'vue-debounce-decorator'
import Vue from 'vue'
import BaseMixin from '@/components/mixins/base'
import WebcamMixin from '@/components/mixins/webcam'
import { FarmPrinterState } from '@/store/farm/printer/types'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import MainsailLogo from '@/components/ui/MainsailLogo.vue'
import WebcamWrapper from '@/components/webcams/WebcamWrapper.vue'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: {
        SsBadge,
        SsButton,
        SsIcon,
        SsMenu,
        SsPanel,
        'webcam-wrapper': WebcamWrapper,
        'mainsail-logo': MainsailLogo,
    },
})
export default class FarmPrinterPanel extends Mixins(BaseMixin, WebcamMixin) {
    @Prop({ type: Object, required: true }) declare readonly printer: FarmPrinterState
    @Ref() readonly panel!: Vue

    icons = { ArrowRightLeft, ChevronDown, File, RefreshCw, VideoOff, Webcam }

    imageHeight = 200
    resizeObserver: ResizeObserver | null = null

    get ns(): string {
        return 'farm/' + this.printer._namespace
    }

    get printerUrl(): string {
        const protocol = window.location.href.split('/')[0]
        let url = protocol + '//' + this.printer.socket.hostname
        if (80 !== this.printer.socket.webPort) url += ':' + this.printer.socket.webPort
        return url
    }

    get isCurrentPrinter(): boolean {
        return this.$store.getters[this.ns + '/isCurrentPrinter']
    }

    get isOffline(): boolean {
        return !this.printer.socket.isConnected && !this.printer.socket.isConnecting
    }

    get currentCamName(): string {
        return this.$store.getters[this.ns + '/getSetting']('currentCamName', 'off')
    }

    set currentCamName(newVal: string) {
        this.$store.dispatch(this.ns + '/setSettings', { currentCamName: newVal })
    }

    get printer_name(): string {
        return this.$store.getters[this.ns + '/getPrinterName']
    }

    get printer_status(): string {
        return this.$store.getters[this.ns + '/getStatus']
    }

    get printer_current_filename(): string {
        return this.$store.getters[this.ns + '/getCurrentFilename']
    }

    /** The printer's own image (Mainsail fell back to the sidebar background, which the redesign hides). */
    get printer_image(): string | null {
        return this.$store.getters[this.ns + '/getImage'] ?? null
    }

    get printer_logo(): string | null {
        return this.$store.getters[this.ns + '/getLogo']
    }

    get printerLogoColor(): string {
        return this.$store.getters[this.ns + '/getLogoColor']
    }

    get printer_preview(): { name: string; value: string }[] {
        return this.$store.getters[this.ns + '/getPrinterPreview'] ?? []
    }

    get printer_webcams(): GuiWebcamStateWebcam[] {
        return this.$store.getters[this.ns + '/getPrinterWebcams'] ?? []
    }

    get showWebcamSwitch(): boolean {
        if (this.printer_webcams.length == 0) return false
        return this.printer.socket.isConnected
    }

    get currentWebcam(): GuiWebcamStateWebcam | null {
        return this.printer_webcams.find((webcam) => webcam.name === this.currentCamName) ?? null
    }

    get webcamItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('Panels.FarmPrinterPanel.WebcamOff').toString(),
                icon: VideoOff,
                selected: this.currentCamName === 'off',
                action: () => (this.currentCamName = 'off'),
            },
            ...this.printer_webcams.map((webcam) => ({
                label: webcam.name,
                icon: this.convertWebcamIcon(webcam.icon),
                selected: this.currentCamName === webcam.name,
                action: () => (this.currentCamName = webcam.name),
            })),
        ]
    }

    mounted(): void {
        this.calcImageHeight()
        this.resizeObserver = new ResizeObserver(() => this.handleResize())
        this.resizeObserver.observe(this.panel.$el)
    }

    beforeDestroy(): void {
        this.resizeObserver?.disconnect()
    }

    clickPrinter(): void {
        // A connected printer is switched to, an offline one reconnected
        if (this.printer.socket.isConnected) {
            this.$store.dispatch('changePrinter', { printer: this.printer._namespace })
            return
        }

        this.$store.dispatch(this.ns + '/reconnect')
    }

    /** 3:2 like upstream's image. */
    calcImageHeight(): void {
        const width = (this.panel?.$el as HTMLElement | undefined)?.clientWidth ?? 0
        this.imageHeight = width ? Math.round((width / 3) * 2) : 200
    }

    @Debounce(200)
    handleResize(): void {
        this.$nextTick(() => this.calcImageHeight())
    }
}
</script>

<style scoped>
.fpp {
    overflow: hidden;
}
.fpp--offline {
    opacity: 0.6;
    filter: grayscale(70%);
}
.fpp__media {
    position: relative;
    overflow: hidden;
    margin-top: 8px;
    background: var(--ss-well);
}
.fpp__image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.fpp__placeholder {
    position: absolute;
    inset: 0;
    background: radial-gradient(120% 90% at 50% 15%, var(--ss-raised-2), transparent 70%), var(--ss-well);
}
.webcamContainer,
.webcamContainer :deep(.vue-load-image),
.webcamContainer > :deep(div),
.webcamContainer :deep(img) {
    position: absolute !important;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
}
.webcamContainer :deep(img) {
    height: 100%;
}
.webcamContainer :deep(.webcamFpsOutput) {
    display: none;
}
.fpp__caption {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    background: rgba(17, 17, 19, 0.62);
    color: #fff;
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
}
.fpp__logo {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
}
.fpp__logo img,
.fpp__logo :deep(svg) {
    width: 100%;
    height: auto;
}
.fpp__state {
    display: grid;
    gap: 2px;
    min-width: 0;
}
.fpp__state strong {
    font-size: 15px;
    font-weight: 600;
}
.fpp__file {
    display: flex;
    align-items: center;
    gap: 4px;
    overflow: hidden;
    color: rgba(255, 255, 255, 0.72);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.fpp__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin: 0;
    padding: 12px 16px 0;
}
.fpp__stat {
    display: grid;
    flex: 1 1 60px;
    gap: 2px;
    text-align: center;
}
.fpp__stat dt {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.fpp__stat dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 13.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.fpp__foot {
    padding: 12px 16px 16px;
}
</style>
