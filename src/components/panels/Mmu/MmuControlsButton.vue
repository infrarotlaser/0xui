<template>
    <div ref="wrap" class="mmu-ctl-btn">
        <ss-button
            block
            :size="size === 'large' ? 'md' : 'sm'"
            :class="{ 'mmu-ctl-btn--large': size === 'large' }"
            :icon="icon"
            :icon-only="iconOnly"
            :label="text"
            :disabled="disabled"
            :loading="btnLoading"
            @click="sendCommand" />
    </div>
</template>

<script lang="ts">
/**
 * One MMU control (Mainsail MmuControlsButton): sends its command with a
 * loading state; too narrow for its label, it shows the icon with the label
 * as tooltip.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import SsButton from '@/components/ss/SsButton.vue'
import type { SsIconSource } from '@/components/ss/SsIcon.vue'

/** Below this width (px) a button shows only its icon. */
const LABEL_MIN_WIDTH = 104

@Component({ components: { SsButton } })
export default class MmuControlsButton extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly disabled!: boolean
    @Prop({ required: true }) readonly icon!: SsIconSource
    @Prop({ required: true }) readonly text!: string
    @Prop({ required: true }) readonly command!: string
    @Prop({ default: 'small' }) readonly size!: 'small' | 'large'

    iconOnly = false
    resizeObserver: ResizeObserver | null = null

    get btnLoading() {
        return this.loadings.includes(this.command.toLowerCase())
    }

    mounted() {
        const el = this.$refs.wrap as HTMLElement
        this.resizeObserver = new ResizeObserver(() => {
            this.iconOnly = el.clientWidth > 0 && el.clientWidth <= LABEL_MIN_WIDTH
        })
        this.resizeObserver.observe(el)
    }

    beforeDestroy() {
        this.resizeObserver?.disconnect()
    }

    sendCommand() {
        this.doSend(this.command, this.command.toLowerCase())
    }
}
</script>

<style scoped>
.mmu-ctl-btn {
    min-width: 0;
}
.mmu-ctl-btn :deep(.ss-btn--icon) {
    width: 100%;
}
.mmu-ctl-btn--large {
    height: 40px;
}
</style>
