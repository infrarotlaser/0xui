<template>
    <div v-if="klipperState !== 'ready' && socketIsConnected" class="klippy">
        <!-- Klipper connected but not ready: startup, shutdown, error -->
        <section v-if="klippyIsConnected" class="klippy__card" :data-tone="tone" role="status" aria-live="polite">
            <header class="klippy__head">
                <ss-icon :icon="stateIcon" :size="20" />
                <span>{{ serviceReportsKlipper }}</span>
            </header>
            <template v-if="klippy_message !== null">
                <pre class="klippy__msg">{{ klippy_message.trim() }}</pre>
                <div class="klippy__actions">
                    <ss-button :icon="icons.RotateCw" :loading="loadings.includes('restart')" @click="restart">
                        {{ $t('Panels.KlippyStatePanel.Restart') }}
                    </ss-button>
                    <ss-button
                        :icon="icons.RotateCw"
                        :variant="klipperState === 'shutdown' ? 'primary' : 'default'"
                        :loading="loadings.includes('firmwareRestart')"
                        @click="firmwareRestart">
                        {{ $t('Panels.KlippyStatePanel.FirmwareRestart') }}
                    </ss-button>
                    <span class="klippy__spacer" />
                    <ss-button
                        variant="ghost"
                        :icon="icons.Download"
                        :href="`${apiUrl}/server/files/klippy.log`"
                        @click="downloadLog">
                        {{ $t('Panels.KlippyStatePanel.KlipperLog') }}
                    </ss-button>
                    <ss-button
                        variant="ghost"
                        :icon="icons.Download"
                        :href="`${apiUrl}/server/files/moonraker.log`"
                        @click="downloadLog">
                        {{ $t('Panels.KlippyStatePanel.MoonrakerLog') }}
                    </ss-button>
                </div>
            </template>
            <div v-else class="klippy__loading"><ss-spinner :size="22" /></div>
        </section>

        <!-- Printer power device is off -->
        <section v-else-if="isPrinterPowerOff" class="klippy__card">
            <header class="klippy__head">
                <ss-icon :icon="icons.Power" :size="20" />
                <span>{{ $t('Panels.KlippyStatePanel.PrinterSwitchedOff') }}</span>
            </header>
            <p class="klippy__text">{{ $t('Panels.KlippyStatePanel.PrinterSwitchedOffDescription') }}</p>
            <div class="klippy__actions">
                <ss-button variant="primary" :icon="icons.Power" @click="powerOn">
                    {{ $t('Panels.KlippyStatePanel.PowerOn') }}
                </ss-button>
            </div>
        </section>

        <!-- Moonraker cannot reach Klipper -->
        <section v-else-if="klipperState === 'disconnected'" class="klippy__card">
            <header class="klippy__head">
                <ss-icon :icon="icons.Unplug" :size="20" />
                <span>{{ serviceReportsMoonraker }}</span>
            </header>
            <connection-status :moonraker="true" :klipper="false" />
            <p class="klippy__text klippy__text--center">
                {{ $t('Panels.KlippyStatePanel.MoonrakerCannotConnect') }}
                <br />
                {{ $t('Panels.KlippyStatePanel.CheckKlippyAndUdsAddress') }}
            </p>
        </section>
    </div>
</template>

<script lang="ts">
/**
 * Klipper is not ready (Mainsail KlippyStatePanel): the state with Klipper's
 * own message, restart and firmware restart, the two log files; or the
 * printer's power device is off; or Moonraker cannot reach Klipper.
 * Same RPCs and loading keys as Mainsail.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Download, MessageSquare, Power, Rocket, RotateCw, TriangleAlert, Unplug } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ConnectionStatus from '@/components/ui/ConnectionStatus.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

@Component({ components: { ConnectionStatus, SsButton, SsIcon, SsSpinner } })
export default class KlippyStatePanel extends Mixins(BaseMixin) {
    icons = { Download, Power, RotateCw, Unplug }

    get klippy_message(): string | null {
        return this.$store.state.server.klippy_message ?? null
    }

    get tone(): string {
        return { startup: 'accent', shutdown: 'warning', error: 'danger' }[this.klipperState] ?? ''
    }

    get stateIcon(): SsIconSource {
        if (this.klipperState === 'startup') return Rocket
        if (['shutdown', 'error'].includes(this.klipperState)) return TriangleAlert
        return MessageSquare
    }

    get serviceReportsKlipper(): string {
        return `${this.$t('Panels.KlippyStatePanel.ServiceReports', { service: 'Klipper' })}: ${this.klipperState.toUpperCase()}`
    }

    get serviceReportsMoonraker(): string {
        return `${this.$t('Panels.KlippyStatePanel.ServiceReports', { service: 'Moonraker' })}: ${this.klipperState.toUpperCase()}`
    }

    restart(): void {
        this.$socket.emit('printer.restart', {}, { loading: 'restart' })
    }

    firmwareRestart(): void {
        this.$socket.emit('printer.firmware_restart', {}, { loading: 'firmwareRestart' })
    }

    downloadLog(event: MouseEvent): void {
        event.preventDefault()
        const href = (event.currentTarget as HTMLElement | null)?.closest('a')?.href ?? ''
        if (href) window.open(href)
    }

    powerOn(): void {
        this.$socket.emit(
            'machine.device_power.post_device',
            { device: this.printerPowerDevice, action: 'on' },
            { action: 'server/power/responseToggle' }
        )
    }
}
</script>

<style scoped>
.klippy__card {
    --tone: var(--ss-text-strong);
    display: grid;
    gap: 12px;
    padding: 16px 18px;
    border-radius: var(--ss-r-card);
    background: var(--ss-surface);
    box-shadow:
        inset 0 0 0 1px var(--ss-line-faint),
        inset 3px 0 0 var(--tone);
    font-family: var(--ss-font);
}
.klippy__card[data-tone='accent'] {
    --tone: var(--ss-accent-text);
}
.klippy__card[data-tone='warning'] {
    --tone: var(--ss-warning-text);
}
.klippy__card[data-tone='danger'] {
    --tone: var(--ss-danger-text);
}
.klippy__head {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--tone);
    font-size: 14px;
    font-weight: 600;
}
.klippy__msg {
    margin: 0;
    padding: 12px 14px;
    overflow-x: auto;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    color: var(--ss-text-strong);
    font: 12.5px/1.55 var(--ss-mono);
    white-space: pre-wrap;
}
.klippy__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.klippy__spacer {
    flex: 1;
}
.klippy__text {
    margin: 0;
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.5;
}
.klippy__text--center {
    text-align: center;
}
.klippy__loading {
    display: grid;
    place-items: center;
    padding: 8px;
    color: var(--tone);
}
</style>
