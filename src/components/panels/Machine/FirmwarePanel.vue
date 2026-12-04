<template>
    <ss-panel
        v-if="isSupported || isRegistered"
        :title="$t('Ss.Firmware.Title')"
        card-class="machine-firmware-panel"
        :collapsible="true">
        <template #buttons>
            <ss-button
                size="sm"
                variant="ghost"
                :icon="icons.RefreshCw"
                :loading="isRefreshing"
                :disabled="refreshDisabled"
                @click="refresh">
                {{ $t('Ss.Firmware.Refresh') }}
            </ss-button>
        </template>
        <div class="fw">
            <p v-if="!isSupported" class="fw__alert" data-tone="info">
                <ss-icon :icon="icons.Info" :size="16" />
                <span>{{ $t('Ss.Firmware.NotRunning') }}</span>
            </p>
            <p v-else-if="isLoading" class="fw__loading">
                <ss-spinner :size="14" />
                {{ $t('Ss.Firmware.Loading') }}
            </p>
            <template v-else>
                <div v-if="hasAlerts" class="fw__alerts">
                    <p v-if="statusError" class="fw__alert" data-tone="danger">
                        <ss-icon :icon="icons.CircleX" :size="16" />
                        <span>{{ $t('Ss.Firmware.StatusError', { message: statusError }) }}</span>
                    </p>
                    <p v-if="!isApiSupported" class="fw__alert" data-tone="warning">
                        <ss-icon :icon="icons.TriangleAlert" :size="16" />
                        <span>{{ $t('Ss.Firmware.UnsupportedApi', { version: apiVersion }) }}</span>
                    </p>
                    <p v-if="blocker" class="fw__alert" data-tone="warning">
                        <ss-icon :icon="icons.TriangleAlert" :size="16" />
                        <span>
                            {{ blocker.message }}
                            <template v-if="blocker.reason === 'restart_pending'">
                                <br />
                                {{ $t('Ss.Firmware.RestartPendingHint') }}
                            </template>
                        </span>
                    </p>
                    <p v-if="lastRunFailed" class="fw__alert" data-tone="danger">
                        <ss-icon :icon="icons.CircleX" :size="16" />
                        <span>{{ lastMessage }}</span>
                    </p>
                </div>
                <div class="fw__list">
                    <firmware-panel-entry-host v-if="host" :host="host" />
                    <firmware-panel-entry
                        v-for="mcu in mcus"
                        :key="mcu.name"
                        :mcu="mcu"
                        :target-version="host ? (host.software_version ?? null) : null"
                        :disabled="updateDisabled" />
                    <firmware-panel-entry-all
                        v-if="updatableMcus.length"
                        :mcus="updatableMcus"
                        :disabled="updateDisabled" />
                </div>
            </template>
        </div>
    </ss-panel>
    <firmware-setup v-else-if="showSetup" />
</template>

<script lang="ts">
/**
 * Firmware updates for the printer's MCUs, from the aldis agent
 * (github.com/mjonuschat/aldis) over Moonraker's agent API. Ported from the
 * firmware updates pull request mjonuschat opened for Mainsail. Shown when the
 * agent is connected or registered as a Moonraker service; without it, how to
 * install it (FirmwareSetup) until hidden. Buttons follow the agent's `actions`; the
 * agent's own printing blocker decides, the printer state only covers the gap
 * until its next status.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleX, Info, RefreshCw, TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import FirmwarePanelEntry from '@/components/panels/Machine/FirmwarePanel/FirmwareEntry.vue'
import FirmwarePanelEntryAll from '@/components/panels/Machine/FirmwarePanel/FirmwareEntryAll.vue'
import FirmwarePanelEntryHost from '@/components/panels/Machine/FirmwarePanel/FirmwareEntryHost.vue'
import FirmwareSetup from '@/components/panels/Machine/FirmwarePanel/FirmwareSetup.vue'
import { AldisBlocker, AldisHost, AldisMcu } from '@/store/server/firmware/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

@Component({
    components: {
        FirmwarePanelEntry,
        FirmwarePanelEntryAll,
        FirmwarePanelEntryHost,
        FirmwareSetup,
        SsButton,
        SsIcon,
        SsPanel,
        SsSpinner,
    },
})
export default class FirmwarePanel extends Mixins(BaseMixin) {
    icons = { CircleX, Info, RefreshCw, TriangleAlert }

    get isSupported(): boolean {
        return this.$store.getters['server/firmware/isSupported']
    }

    get isRegistered(): boolean {
        return this.$store.getters['server/firmware/isRegistered']
    }

    /** Without aldis: how to install it, once Moonraker has said it can talk to agents. */
    get showSetup(): boolean {
        return this.$store.state.server.agentsLoaded && !(this.$store.state.gui.uiSettings.hideFirmwareSetup ?? false)
    }

    get isLoading(): boolean {
        return this.$store.getters['server/firmware/isLoading']
    }

    get isRefreshing(): boolean {
        return this.$store.getters['server/firmware/isRefreshing']
    }

    get isApiSupported(): boolean {
        return this.$store.getters['server/firmware/isApiSupported']
    }

    get apiVersion(): number | null {
        return this.$store.state.server.firmware?.status?.api_version ?? null
    }

    get statusError(): string | null {
        return this.$store.getters['server/firmware/getStatusError']
    }

    get blocker(): AldisBlocker | null {
        return this.$store.getters['server/firmware/getBlocker']
    }

    get host(): AldisHost | null {
        return this.$store.getters['server/firmware/getHost']
    }

    get mcus(): AldisMcu[] {
        return this.$store.getters['server/firmware/getMcus']
    }

    get updatableMcus(): string[] {
        return this.$store.getters['server/firmware/getUpdatableMcus']
    }

    get busy(): boolean {
        return this.$store.state.server.firmware?.busy ?? false
    }

    get lastRunFailed(): boolean {
        return this.$store.state.server.firmware?.lastResult?.outcome === 'failed'
    }

    get lastMessage(): string | null {
        return this.$store.state.server.firmware?.lastMessage ?? null
    }

    get hasAlerts(): boolean {
        return !!this.statusError || !this.isApiSupported || this.blocker !== null || this.lastRunFailed
    }

    get updateDisabled(): boolean {
        return (
            this.isLoading ||
            this.blocker !== null ||
            !this.isApiSupported ||
            this.isRefreshing ||
            this.busy ||
            ['printing', 'paused'].includes(this.printer_state)
        )
    }

    get refreshDisabled(): boolean {
        return this.isRefreshing || this.busy
    }

    refresh(): void {
        if (!this.isSupported) {
            this.$store.dispatch('server/refreshAgents')
            return
        }

        this.$store.dispatch('server/firmware/refresh')
    }
}
</script>

<style scoped>
.fw {
    display: grid;
    padding: 0 16px 10px;
    font-family: var(--ss-font);
}
.fw__list {
    display: grid;
}
.fw__list > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
.fw__alerts {
    display: grid;
    gap: 6px;
    margin-bottom: 4px;
}
.fw__alert {
    display: flex;
    gap: 8px;
    margin: 0 0 6px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    font: 13px/1.5 var(--ss-font);
}
.fw__alerts .fw__alert {
    margin: 0;
}
.fw__alert :deep(.ss-icon) {
    flex: none;
    margin-top: 2px;
}
.fw__alert[data-tone='info'] {
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
}
.fw__alert[data-tone='warning'] {
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
}
.fw__alert[data-tone='danger'] {
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
}
.fw__loading {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 12px 0;
    color: var(--ss-text);
    font-size: 13px;
}
</style>
