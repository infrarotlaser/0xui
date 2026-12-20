<template>
    <div
        class="shell-upload"
        :data-open="upload.status ? '' : null"
        :inert="upload.status ? null : ''"
        role="status"
        aria-live="polite">
        <div class="shell-upload__card">
            <div class="shell-upload__row">
                <ss-icon :icon="icons.Upload" :size="16" />
                <span class="shell-upload__name">{{ $t('App.TopBar.Uploading') }} {{ upload.filename }}</span>
                <ss-button
                    icon-only
                    size="sm"
                    variant="ghost"
                    :icon="icons.X"
                    :label="$t('Ss.Shell.CancelUpload')"
                    @click="$emit('cancel')" />
            </div>
            <ss-meter :value="upload.percent / 100" :label="upload.filename" />
            <div class="shell-upload__stats">
                {{ Math.round(upload.percent) }} % @ {{ formatFilesize(Math.round(upload.speed)) }}/s
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/** The Upload & print progress card (Mainsail showed this as a snackbar): file, percent, speed and cancel. */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { Upload, X } from 'lucide'
import { formatFilesize } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'

export interface UploadState {
    status: boolean
    filename: string
    percent: number
    speed: number
    total: number
}

@Component({ components: { SsButton, SsIcon, SsMeter } })
export default class ShellUploadProgress extends Vue {
    @Prop({ type: Object, required: true }) declare readonly upload: UploadState

    icons = { Upload, X }
    formatFilesize = formatFilesize
}
</script>

<style scoped>
.shell-upload {
    position: fixed;
    right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    z-index: 250;
    width: min(340px, calc(100vw - 32px));
    pointer-events: none;
}
.shell-upload__card {
    display: grid;
    /* a long file name ellipsizes instead of widening the card */
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    padding: 12px 10px 12px 14px;
    border-radius: var(--ss-r-win);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-satellite);
    font-family: var(--ss-font);
    opacity: 0;
    transform: translateY(12px) scale(0.97);
    transition:
        opacity 0.2s ease,
        transform var(--ss-d-bouncy) var(--ss-e-bouncy);
}
.shell-upload[data-open] {
    pointer-events: auto;
}
.shell-upload[data-open] .shell-upload__card {
    opacity: 1;
    transform: none;
}
.shell-upload__row {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 500;
}
.shell-upload__row :deep(.ss-icon) {
    color: var(--ss-icon);
}
.shell-upload__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.shell-upload__stats {
    color: var(--ss-text);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
}
@media (max-width: 767px) {
    .shell-upload {
        bottom: calc(80px + env(safe-area-inset-bottom, 0px));
    }
}
</style>
