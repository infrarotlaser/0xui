<template>
    <ss-dialog :value="show" :title="title" :width="800" persistent hide-close :card-class="cardClass">
        <template #icon>
            <ss-spinner v-if="!complete" :size="16" />
            <ss-icon v-else :icon="icon" :size="18" class="tud__icon" />
        </template>
        <div ref="updaterLogScroll" class="tud__log" aria-live="polite">
            <p v-if="!sortedMessages.length" class="tud__empty">{{ $t('App.UpdateDialog.Empty') }}</p>
            <div v-for="(item, index) in sortedMessages" :key="`${item.date}-${index}`" class="tud__line">
                <time class="tud__time">{{ formatTime(item.date) }}</time>
                <template v-if="item.message">
                    <!-- eslint-disable-next-line vue/no-v-html -->
                    <span v-if="renderHtml" class="tud__msg" v-html="item.message" />
                    <span v-else class="tud__msg">{{ item.message }}</span>
                </template>
            </div>
        </div>
        <template #actions>
            <ss-button variant="primary" :disabled="!complete" @click="$emit('close')">
                {{ $t('Buttons.Close') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The progress log of an update (Mainsail TheUpdateDialog): shown while it runs
 * and until closed, the lines oldest first and scrolled to the newest. The
 * update manager (TheUpdateManagerDialog) and firmware updates
 * (TheFirmwareDialog) each feed it; `renderHtml` is only for Moonraker's own
 * update messages, anything else is shown as plain text.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

export interface UpdateDialogMessage {
    date: Date
    message: string
}

@Component({ components: { SsButton, SsDialog, SsIcon, SsSpinner } })
export default class TheUpdateDialog extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, required: true }) declare readonly show: boolean
    @Prop({ type: Boolean, required: true }) declare readonly complete: boolean
    @Prop({ type: Array, required: true }) declare readonly messages: UpdateDialogMessage[]
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: Boolean, default: false }) declare readonly renderHtml: boolean
    @Prop({ type: [Array, String], default: () => RefreshCw }) declare readonly icon: SsIconSource
    @Prop({ type: String, default: 'the-update-dialog' }) declare readonly cardClass: string

    /** Oldest first, like upstream's table (its "descending" sort ran ascending). */
    get sortedMessages(): UpdateDialogMessage[] {
        return [...this.messages].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    }

    // also when it (re)appears: a firmware update restarts Klipper, which can rebuild the dialog
    @Watch('show', { immediate: true })
    @Watch('messages')
    scrollToEnd(): void {
        setTimeout(() => {
            const el = this.$refs.updaterLogScroll as HTMLElement | undefined
            if (el) el.scrollTop = el.scrollHeight
        }, 50)
    }

    formatTime(date: Date): string {
        const d = new Date(date)
        const pad = (n: number) => (n < 10 ? '0' + n : String(n))
        return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    }
}
</script>

<style scoped>
.tud__icon {
    color: var(--ss-icon);
}
.tud__log {
    height: 350px;
    max-height: 50vh;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 8px 10px;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    font: 12px/1.55 var(--ss-mono);
}
.tud__empty {
    margin: 0;
    color: var(--ss-text-faint);
}
.tud__line {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
    padding: 2px 0;
}
.tud__time {
    color: var(--ss-text-faint);
    white-space: nowrap;
}
.tud__msg {
    color: var(--ss-text-strong);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}
</style>
