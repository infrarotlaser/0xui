<template>
    <ss-tooltip :disabled="!big" :max-width="274">
        <template #activator="{ on, attrs }">
            <span class="ss-thumb" :style="{ width: `${size}px`, height: `${size}px` }" v-bind="attrs" v-on="on">
                <img
                    v-if="small && !failed"
                    :src="small"
                    :alt="alt"
                    :width="size"
                    :height="size"
                    @error="failed = true" />
                <ss-icon v-else :icon="icon" :size="Math.round(size * 0.56)" />
            </span>
        </template>
        <img :src="big" :alt="alt" width="250" class="ss-thumb__big" :style="{ background: background || null }" />
    </ss-tooltip>
</template>

<script lang="ts">
/**
 * A G-code file's small thumbnail (or a file icon when it has none or fails to
 * load); hovering shows the big thumbnail.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { File } from 'lucide'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsIcon, SsTooltip } })
export default class SsFileThumb extends Vue {
    @Prop({ type: String, default: null }) declare readonly small: string | null
    @Prop({ type: String, default: null }) declare readonly big: string | null
    @Prop({ type: String, default: '' }) declare readonly alt: string
    @Prop({ type: Number, default: 32 }) declare readonly size: number
    /** Background behind the big thumbnail (Mainsail's bigThumbnailBackground). */
    @Prop({ type: String, default: null }) declare readonly background: string | null
    @Prop({ type: [Array, String], default: () => File }) declare readonly icon: SsIconSource

    failed = false

    @Watch('small')
    onSmallChanged(): void {
        this.failed = false
    }
}
</script>

<style scoped>
.ss-thumb {
    display: grid;
    flex: none;
    place-items: center;
    overflow: hidden;
    border-radius: var(--ss-r-sm);
    background: var(--ss-well);
    color: var(--ss-icon);
}
.ss-thumb img {
    width: 100%;
    height: 100%;
    object-fit: contain;
}
.ss-thumb__big {
    display: block;
    max-width: 100%;
    height: auto;
    border-radius: var(--ss-r-sm);
}
</style>
