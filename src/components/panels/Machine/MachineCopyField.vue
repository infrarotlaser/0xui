<template>
    <div class="mcf">
        <span class="mcf__label">{{ label }}</span>
        <div class="mcf__box">
            <code class="mcf__value">{{ value }}</code>
            <ss-button
                size="sm"
                variant="ghost"
                icon-only
                :icon="copied ? icons.Check : icons.Copy"
                :label="copied ? $t('App.TextfieldWithCopy.Copied') : $t('Ss.Machine.Copy', { label })"
                @click="copy" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A read-only value with a copy button (replaces TextfieldWithCopy in the
 * devices dialog): device paths, CAN UUIDs, libcamera ids.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Check, Copy } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { copyToClipboard } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class MachineCopyField extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly label: string
    @Prop({ type: String, required: true }) declare readonly value: string

    icons = { Check, Copy }

    copied = false
    timer: number | null = null

    beforeDestroy(): void {
        if (this.timer) window.clearTimeout(this.timer)
    }

    copy(): void {
        copyToClipboard(this.value)
        this.copied = true
        if (this.timer) window.clearTimeout(this.timer)
        this.timer = window.setTimeout(() => (this.copied = false), 2000)
    }
}
</script>

<style scoped>
.mcf {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    min-width: 0;
    font-family: var(--ss-font);
}
.mcf__label {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.mcf__box {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 36px;
    padding: 0 4px 0 10px;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.mcf__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--ss-text-strong);
    font: 12px var(--ss-mono);
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
