<template>
    <ss-dialog
        :value="showDialog"
        :title="titleText"
        :width="420"
        persistent
        hide-close
        card-class="the-connection-dialog">
        <template #icon><ss-icon :icon="icons.Plug" :size="18" class="tcd__icon" /></template>
        <div v-if="connectingFailed" class="tcd">
            <connection-status :moonraker="false" />
            <p class="tcd__text">{{ $t('ConnectionDialog.CannotConnectTo', { host: formatHostname }) }}</p>
            <p v-if="connectionFailedMessage" class="tcd__error">
                {{ $t('ConnectionDialog.ErrorMessage', { message: connectionFailedMessage }) }}
            </p>
            <div v-if="counter > 2" class="tcd__hint">
                <p>{{ $t('ConnectionDialog.CheckMoonrakerLog') }}</p>
                <code>~/printer_data/logs/moonraker.log</code>
            </div>
        </div>
        <div v-else class="tcd__bar" role="progressbar" :aria-label="titleText" />
        <template v-if="connectingFailed" #actions>
            <ss-button
                v-if="helpButtonUrl"
                variant="ghost"
                :icon="icons.CircleHelp"
                :href="helpButtonUrl"
                target="_blank">
                {{ $t('ConnectionDialog.Help') }}
            </ss-button>
            <ss-button variant="primary" :icon="icons.RotateCw" @click="reconnect">
                {{ $t('ConnectionDialog.TryAgain') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Connecting / initializing / connection failed (Mainsail TheConnectingDialog):
 * shown by App.vue until the socket is connected and the GUI is ready. On a
 * failure: the error, a help link per error, the log hint after three tries,
 * and Try again (socket reconnect).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleHelp, Plug, RotateCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ConnectionStatus from '@/components/ui/ConnectionStatus.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { ConnectionStatus, SsButton, SsDialog, SsIcon } })
export default class TheConnectingDialog extends Mixins(BaseMixin) {
    icons = { CircleHelp, Plug, RotateCw }

    counter = 0

    get hostname(): string {
        return this.$store.state.socket.hostname
    }

    get port(): string {
        return this.$store.state.socket.port
    }

    get path(): string {
        return this.$store.state.socket.path
    }

    get formatHostname(): string {
        return parseInt(this.port) !== 80 && this.port !== ''
            ? this.hostname + ':' + this.port + this.path
            : this.hostname + this.path
    }

    get isConnecting(): boolean {
        return this.$store.state.socket.isConnecting
    }

    get connectingFailed(): boolean {
        return this.$store.state.socket.connectingFailed
    }

    get showDialog(): boolean {
        return true
    }

    get titleText(): string {
        if (this.connectingFailed) return this.$t('ConnectionDialog.Failed', { host: this.formatHostname }).toString()
        if (this.isConnecting) return this.$t('ConnectionDialog.Connecting', { host: this.formatHostname }).toString()
        if (!this.guiIsReady) return this.$t('ConnectionDialog.Initializing').toString()
        return this.formatHostname
    }

    get connectionFailedMessage(): string | null {
        return this.$store.state.socket.connectionFailedMessage ?? null
    }

    get helpButtonUrl(): string | null {
        if (!this.$store.state.socket.connectionFailedMessage) return null
        return `https://docs.mainsail.xyz/faq/mainsail_errors/connection-${this.connectionFailedMessage?.toLowerCase()}`
    }

    reconnect(): void {
        this.counter++
        this.$socket.reconnect()
    }
}
</script>

<style scoped>
.tcd {
    display: grid;
    gap: 10px;
}
.tcd__icon {
    color: var(--ss-icon);
}
.tcd__text {
    margin: 0;
    color: var(--ss-text-strong);
    text-align: center;
}
.tcd__error {
    margin: 0;
    color: var(--ss-danger-text);
    font-size: 12.5px;
    text-align: center;
}
.tcd__hint {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    font-size: 12.5px;
}
.tcd__hint p {
    margin: 0;
}
.tcd__hint code {
    color: var(--ss-text-strong);
    font: 12px var(--ss-mono);
}
.tcd__bar {
    position: relative;
    height: 3px;
    margin: 6px 0;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-2);
}
.tcd__bar::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    border-radius: 2px;
    background: var(--ss-accent);
    animation: tcd-load 1.2s cubic-bezier(0.45, 0, 0.2, 1) infinite;
}
@keyframes tcd-load {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(250%);
    }
}
@media (prefers-reduced-motion: reduce) {
    .tcd__bar::after {
        width: 100%;
        animation: none;
        opacity: 0.6;
    }
}
</style>
