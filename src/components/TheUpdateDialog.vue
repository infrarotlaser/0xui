<template>
    <ss-dialog
        :value="application !== ''"
        :title="title"
        :width="800"
        persistent
        hide-close
        card-class="the-update-dialog">
        <template #icon>
            <ss-spinner v-if="!complete" :size="16" />
            <ss-icon v-else :icon="icons.RefreshCw" :size="18" class="tud__icon" />
        </template>
        <div ref="updaterLogScroll" class="tud__log" aria-live="polite">
            <p v-if="!sortedMessages.length" class="tud__empty">{{ $t('App.UpdateDialog.Empty') }}</p>
            <div v-for="(item, index) in sortedMessages" :key="`${item.date}-${index}`" class="tud__line">
                <time class="tud__time">{{ formatTime(item.date) }}</time>
                <!-- eslint-disable-next-line vue/no-v-html -->
                <span v-if="item.message" class="tud__msg" v-html="item.message" />
            </div>
        </div>
        <template #actions>
            <ss-button variant="primary" :disabled="!complete" @click="close">{{ $t('Buttons.Close') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Update manager progress (Mainsail TheUpdateDialog): shown while an update
 * or recovery runs and until closed, with the live log oldest first and
 * scrolled to the newest line. Close reloads the page after a Mainsail /
 * client / full update, otherwise resets the response and refreshes the
 * update status.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateMessages } from '@/store/server/updateManager/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsSpinner } })
export default class TheUpdateDialog extends Mixins(BaseMixin) {
    icons = { RefreshCw }

    get application(): string {
        return this.$store.state.server.updateManager.updateResponse.application ?? ''
    }

    get messages(): ServerUpdateManagerStateMessages[] {
        return this.$store.state.server.updateManager.updateResponse.messages ?? []
    }

    /** Oldest first, like upstream's table (its "descending" sort ran ascending). */
    get sortedMessages(): ServerUpdateManagerStateMessages[] {
        return [...this.messages].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    }

    get complete(): boolean {
        return this.$store.state.server.updateManager.updateResponse.complete ?? true
    }

    get title(): string {
        const app = this.application
        if (app.substr(0, 8) === 'recover_' && !this.complete)
            return this.$t('App.UpdateDialog.Recovering', { software: app.substr(8) }).toString()
        if (app.substr(0, 8) === 'recover_')
            return this.$t('App.UpdateDialog.RecoveringDone', { software: app.substr(8) }).toString()
        if (!this.complete) return this.$t('App.UpdateDialog.Updating', { software: app }).toString()
        return this.$t('App.UpdateDialog.UpdatingDone', { software: app }).toString()
    }

    @Watch('messages')
    messagesChanged(): void {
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

    close(): void {
        if (
            this.application !== null &&
            this.complete &&
            ['client', 'mainsail', '0xui', 'full'].includes(this.application.toLowerCase())
        ) {
            window.location.reload()
            return
        }

        this.$store.commit('server/updateManager/resetUpdateResponse')
        this.$socket.emit(
            'machine.update.status',
            { refresh: false },
            { action: 'server/updateManager/onUpdateStatus' }
        )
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
