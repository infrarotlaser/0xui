<template>
    <div>
        <progress-toast
            :open="boolShowDialogRunning"
            :title="`${$t('Timelapse.TimelapseRendering')}…`"
            :icon="icons.Clapperboard"
            :percent="progress > 0 ? progress : null"
            busy
            :stack="1" />
        <progress-toast
            :open="boolShowDialogSuccess"
            :title="$t('Timelapse.TimelapseRenderingSuccessful').toString()"
            :subtitle="filename"
            :icon="icons.CircleCheck"
            cancellable
            :cancel-label="$t('Buttons.Close').toString()"
            :stack="1"
            @cancel="boolShowDialogSuccess = false" />
    </div>
</template>

<script lang="ts">
/**
 * Timelapse rendering progress and the "rendered" note (Mainsail
 * TheTimelapseRenderingSnackbar). The success note closes after 5 s and
 * resets the store like upstream's snackbar timeout. Unlike upstream the bar
 * shows the real progress once Moonraker reports one.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { CircleCheck, Clapperboard } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ProgressToast from '@/components/gcodeviewer/ProgressToast.vue'

const SUCCESS_TIMEOUT_MS = 5000

@Component({ components: { ProgressToast } })
export default class TheTimelapseRenderingSnackbar extends Mixins(BaseMixin) {
    icons = { CircleCheck, Clapperboard }

    successTimer: ReturnType<typeof setTimeout> | null = null

    get boolShowDialogRunning(): boolean {
        return this.status === 'running'
    }

    get boolShowDialogSuccess(): boolean {
        return this.status === 'success'
    }

    set boolShowDialogSuccess(newVal: boolean) {
        if (!newVal) this.$store.dispatch('server/timelapse/resetSnackbar')
    }

    get status(): string {
        return this.$store.state.server.timelapse.rendering.status ?? ''
    }

    get progress(): number {
        return Number(this.$store.state.server.timelapse.rendering.progress ?? 0) || 0
    }

    get filename(): string {
        return this.$store.state.server.timelapse.rendering.filename ?? ''
    }

    @Watch('boolShowDialogSuccess', { immediate: true })
    onSuccess(newVal: boolean): void {
        if (this.successTimer) clearTimeout(this.successTimer)
        this.successTimer = null
        if (newVal) this.successTimer = setTimeout(() => (this.boolShowDialogSuccess = false), SUCCESS_TIMEOUT_MS)
    }

    beforeDestroy(): void {
        if (this.successTimer) clearTimeout(this.successTimer)
    }
}
</script>
