<template>
    <div v-if="bigThumbnailUrl" class="spd-thumb" :style="bigThumbnailStyle">
        <img :src="bigThumbnailUrl" :alt="file.filename" :style="{ maxWidth: `${maxThumbnailWidth}px` }" />
    </div>
</template>

<script lang="ts">
/**
 * The start print dialog's big thumbnail (Mainsail StartPrintDialogThumbnail),
 * on the bigThumbnailBackground color when one is set.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import { defaultBigThumbnailBackground, thumbnailBigMin } from '@/store/variables'
import { escapePath } from '@/plugins/helpers'

@Component
export default class StartPrintDialogThumbnail extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly file: FileStateGcodefile
    @Prop({ required: true, default: '' }) declare readonly currentPath: string

    get bigThumbnailBackground(): string {
        return this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
    }

    get bigThumbnailStyle(): Record<string, string> {
        if (defaultBigThumbnailBackground.toLowerCase() === this.bigThumbnailBackground.toLowerCase()) return {}

        return { backgroundColor: this.bigThumbnailBackground }
    }

    get bigThumbnail() {
        return (this.file.thumbnails ?? []).find((thumbnail) => thumbnail.width >= thumbnailBigMin)
    }

    get currentPathWithoutSlash(): string {
        // Status/History items carry the full relative path in `filename`
        const lastSlashPos = this.file.filename.lastIndexOf('/')
        if (lastSlashPos > 0) return this.file.filename.slice(0, lastSlashPos)

        // Gcodefiles items are basename-only; currentPath supplies the folder
        if (this.currentPath.startsWith('/')) return this.currentPath.substring(1)

        return this.currentPath
    }

    get fileTimestamp(): number {
        return typeof this.file.modified?.getTime === 'function' ? this.file.modified.getTime() : 0
    }

    get bigThumbnailUrl(): string | null {
        if (this.bigThumbnail === undefined || !('relative_path' in this.bigThumbnail)) return null
        const baseArray = [this.apiUrl, 'server/files/gcodes']
        if (this.currentPathWithoutSlash) baseArray.push(escapePath(this.currentPathWithoutSlash))
        baseArray.push(escapePath(this.bigThumbnail.relative_path))

        return `${baseArray.join('/')}?timestamp=${this.fileTimestamp}`
    }

    get maxThumbnailWidth(): number {
        return this.bigThumbnail?.width ?? 400
    }
}
</script>

<style scoped>
.spd-thumb {
    display: grid;
    place-items: center;
    min-height: 200px;
    padding: 12px;
    background: var(--ss-well);
}
.spd-thumb img {
    display: block;
    width: 100%;
    max-height: 320px;
    object-fit: contain;
}
</style>
