<template>
    <div class="tfu" :class="{ 'tfu--visible': visible }" @drop="onDrop">
        <div class="tfu__zone">
            <ss-icon :icon="icons.Download" :size="56" class="tfu__icon" />
            <div class="tfu__text">{{ $t('FullscreenUpload.DropFilesToUploadFiles') }}</div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * Drop files anywhere to upload (Mainsail TheFullscreenUpload): G-code files
 * go to the gcodes root (or the open Files folder), other files to config
 * (or the open config folder on /config). The zone now stays put while the
 * pointer moves over the page (upstream hid it on every child dragleave and
 * flickered).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Download } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { validGcodeExtensions } from '@/store/variables'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class TheFullscreenUpload extends Mixins(BaseMixin) {
    icons = { Download }

    visible = false
    /** dragenter/dragleave pairs: the zone hides only when the drag leaves the window. */
    dragDepth = 0

    get currentRoute(): string {
        return this.$route.path ?? ''
    }

    get currentPathGcodes(): string {
        return this.$store.state.gui.view.gcodefiles.currentPath ?? ''
    }

    get currentPathConfig(): string {
        return this.$store.state.gui.view.configfiles.currentPath ?? ''
    }

    mounted(): void {
        window.addEventListener('dragenter', this.onDragEnterWindow)
        window.addEventListener('dragover', this.onDragOverWindow)
        window.addEventListener('dragleave', this.onDragLeaveWindow)
    }

    beforeDestroy(): void {
        window.removeEventListener('dragenter', this.onDragEnterWindow)
        window.removeEventListener('dragover', this.onDragOverWindow)
        window.removeEventListener('dragleave', this.onDragLeaveWindow)
    }

    hasFiles(e: DragEvent): boolean {
        return [...(e.dataTransfer?.types ?? [])].includes('Files')
    }

    onDragEnterWindow(e: DragEvent): void {
        if (!this.hasFiles(e)) return
        e.preventDefault()
        this.dragDepth++
        this.visible = true
    }

    onDragOverWindow(e: DragEvent): void {
        if (!this.hasFiles(e)) return
        e.preventDefault()
        this.visible = true
    }

    onDragLeaveWindow(e: DragEvent): void {
        e.preventDefault()
        this.dragDepth = Math.max(0, this.dragDepth - 1)
        if (this.dragDepth === 0) this.visible = false
    }

    async onDrop(e: DragEvent): Promise<void> {
        e.preventDefault()
        this.dragDepth = 0
        this.visible = false

        if (!e.dataTransfer?.files?.length) return
        const files = [...e.dataTransfer.files]
        await this.$store.dispatch('socket/addLoading', { name: 'gcodeUpload' })
        await this.$store.dispatch('files/uploadSetCurrentNumber', 0)
        await this.$store.dispatch('files/uploadSetMaxNumber', files.length)

        for (const file of files) {
            const extension = file.name.slice(file.name.lastIndexOf('.'))
            const isGcode = validGcodeExtensions.includes(extension)
            let path = ''
            if (this.currentRoute === '/files' && isGcode) path = this.currentPathGcodes
            else if (this.currentRoute === '/config' && !isGcode) path = this.currentPathConfig
            const root = isGcode ? 'gcodes' : 'config'

            await this.$store.dispatch('files/uploadIncrementCurrentNumber')
            const result = await this.$store.dispatch('files/uploadFile', { file, path, root })
            if (result !== false)
                this.$toast.success(this.$t('Files.SuccessfullyUploaded', { filename: result }).toString())
        }

        await this.$store.dispatch('socket/removeLoading', { name: 'gcodeUpload' })
    }
}
</script>

<style scoped>
.tfu {
    position: fixed;
    inset: 0;
    z-index: 99999;
    display: grid;
    padding: 16px;
    background: rgba(8, 8, 10, 0.72);
    visibility: hidden;
    opacity: 0;
    transition:
        visibility 0.2s,
        opacity 0.2s ease;
    backdrop-filter: blur(2px);
}
.tfu--visible {
    visibility: visible;
    opacity: 1;
}
.tfu__zone {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 16px;
    border-radius: var(--ss-r-win, 20px);
    box-shadow: inset 0 0 0 2px var(--ss-accent);
    background: rgba(59, 130, 246, 0.06);
    transform: scale(0.98);
    transition: transform var(--ss-d-smooth) var(--ss-e-smooth);
    pointer-events: none;
}
.tfu--visible .tfu__zone {
    transform: scale(1);
}
.tfu__icon {
    color: var(--ss-accent-text);
}
.tfu__text {
    color: var(--ss-text-strong);
    font: 600 clamp(22px, 4vw, 34px) var(--ss-font);
    letter-spacing: -0.01em;
    text-align: center;
}
</style>
