<template>
    <div>
        <div v-if="boolBorderTop" class="set-sep" />
        <settings-row :title="webcam.name" :icon="icon" :sub-title="subtitle">
            <template v-if="webcam.source === 'database'">
                <ss-button
                    size="sm"
                    class="minwidth-0 px-2"
                    :icon="icons.Lightbulb"
                    icon-only
                    variant="ghost"
                    :label="$t('Settings.WebcamsTab.Enable')"
                    :active="!!webcam.enabled"
                    :aria-pressed="String(!!webcam.enabled)"
                    :class="{ 'set-off': !webcam.enabled }"
                    @click="toogleStatus"></ss-button>
                <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="edit">
                    {{ $t('Settings.Edit') }}
                </ss-button>
                <ss-button
                    variant="danger"
                    size="sm"
                    class="ml-3 minwidth-0 px-2"
                    :icon="icons.Trash2"
                    icon-only
                    :label="$t('Buttons.Delete')"
                    @click="deleteWebcam"></ss-button>
            </template>
        </settings-row>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import { Lightbulb, Pencil, Trash2 } from 'lucide'

import WebcamMixin from '@/components/mixins/webcam'

@Component({
    components: {
        SettingsRow,
    },
})
export default class WebcamListEntry extends Mixins(BaseMixin, WebcamMixin) {
    icons = { Lightbulb, Pencil, Trash2 }

    @Prop({ type: Object, default: () => {} }) private webcam!: GuiWebcamStateWebcam
    @Prop({ type: Boolean, default: false }) private boolBorderTop!: boolean

    get icon() {
        return this.convertWebcamIcon(this.webcam.icon)
    }

    get subtitle() {
        if (this.webcam.service === 'mjpegstreamer-adaptive') return `URL: ${this.webcam.snapshot_url}`

        return `URL: ${this.webcam.stream_url}`
    }

    toogleStatus() {
        const webcam = { ...this.webcam }
        webcam.enabled = !webcam.enabled
        this.$store.dispatch('gui/webcams/update', { webcam: webcam, oldWebcamName: webcam.name })
    }

    edit() {
        this.$emit('edit-webcam', this.webcam)
    }

    deleteWebcam() {
        this.$store.dispatch('gui/webcams/delete', this.webcam.name)
    }
}
</script>

<style scoped></style>
