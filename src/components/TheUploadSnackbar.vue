<template>
    <transition name="tus">
        <div v-if="show" class="tus" role="status" aria-live="polite">
            <div class="tus__head">
                <ss-icon :icon="icons.Upload" :size="16" class="tus__icon" />
                <span class="tus__title">
                    <span v-if="maxNumber > 1" class="tus__count">({{ currentNumber }}/{{ maxNumber }})</span>
                    {{ $t('Editor.Uploading') }} {{ filename }}
                </span>
                <ss-button
                    variant="ghost"
                    size="sm"
                    icon-only
                    :icon="icons.X"
                    :label="$t('Ss.Shell.CancelUpload')"
                    class="tus__cancel"
                    @click="cancelUpload" />
            </div>
            <ss-meter :value="percent / 100" :label="`${percent} %`" />
            <span class="tus__meta">{{ percent }} % @ {{ speed }}/s</span>
        </div>
    </transition>
</template>

<script lang="ts">
/**
 * Upload progress toast (Mainsail TheUploadSnackbar): file n of m, percent and
 * speed, cancel (aborts the request and clears the upload loadings). Sits
 * above the tab bar on phones.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { Upload, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { formatFilesize } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'

@Component({ components: { SsButton, SsIcon, SsMeter } })
export default class TheUploadSnackbar extends Mixins(BaseMixin) {
    icons = { Upload, X }

    get show(): boolean {
        return this.$store.state.files.upload.show ?? false
    }

    get cancelTokenSource() {
        return this.$store.state.files.upload.cancelTokenSource
    }

    get filename(): string {
        return this.$store.state.files.upload.filename ?? ''
    }

    get currentNumber(): number {
        return this.$store.state.files.upload.currentNumber ?? 0
    }

    get maxNumber(): number {
        return this.$store.state.files.upload.maxNumber ?? 0
    }

    get speed(): string {
        return formatFilesize(Math.round(this.$store.state.files.upload.speed ?? 0))
    }

    get percent(): number {
        return Math.round(this.$store.state.files.upload.percent ?? 0)
    }

    @Watch('show')
    showChanged(newVal: boolean): void {
        const body = document.getElementsByTagName('body')[0]
        if (newVal) body.classList.add('fullscreenUpload--active')
        else body.classList.remove('fullscreenUpload--active')
    }

    cancelUpload(): void {
        this.cancelTokenSource?.cancel()
        this.$store.dispatch('files/uploadSetShow', false)
        this.$store.dispatch('socket/removeLoading', { name: 'gcodeUpload' })
        this.$store.dispatch('socket/removeLoading', { name: 'configFileUpload' })
    }
}
</script>

<style scoped>
.tus {
    position: fixed;
    right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    z-index: 290;
    display: grid;
    /* a long file name ellipsizes instead of widening the card */
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    width: min(360px, calc(100vw - 32px));
    padding: 12px 12px 12px 14px;
    border-radius: var(--ss-r-lg);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-float);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
}
.tus__head {
    display: flex;
    align-items: center;
    gap: 8px;
}
.tus__icon {
    flex: none;
    color: var(--ss-accent-text);
}
.tus__title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.tus__count {
    color: var(--ss-text-faint);
    font-weight: 500;
}
.tus__cancel :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.tus__meta {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
}
.tus-enter-active,
.tus-leave-active {
    transition:
        opacity 0.2s ease,
        transform var(--ss-d-smooth) var(--ss-e-smooth);
}
.tus-enter,
.tus-leave-to {
    opacity: 0;
    transform: translateY(12px);
}
@media (max-width: 767px) {
    .tus {
        bottom: calc(76px + env(safe-area-inset-bottom, 0px));
    }
}
</style>
