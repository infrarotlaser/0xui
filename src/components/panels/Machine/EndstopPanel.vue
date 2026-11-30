<template>
    <ss-panel :title="$t('Machine.EndstopPanel.Endstops')" card-class="machine-endstop-panel" :collapsible="true">
        <template #buttons>
            <ss-button
                size="sm"
                variant="ghost"
                :icon="icons.RefreshCw"
                :loading="loadings.includes('queryEndstops')"
                @click="syncEndstops">
                {{ $t('Ss.Machine.QueryEndstops') }}
            </ss-button>
        </template>
        <div class="ep">
            <endstop-panel-item v-for="item in items" :key="item.name" :item="item" />
            <p v-if="items.length === 0" class="ep__info">{{ $t('Machine.EndstopPanel.EndstopInfo') }}</p>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Endstops (Mainsail EndstopPanel): the last queried state of every endstop,
 * plus the probe's last query when endstops are known. Refresh sends
 * printer.query_endstops.status and QUERY_PROBE when available.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import type { EndstopItem } from '@/store/printer/types'
import EndstopPanelItem from '@/components/panels/Machine/EndstopPanelItem.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { EndstopPanelItem, SsButton, SsPanel } })
export default class EndstopPanel extends Mixins(BaseMixin) {
    icons = { RefreshCw }

    get items(): EndstopItem[] {
        let output: EndstopItem[] = []
        const endstops = this.$store.state.printer.endstops ?? {}

        Object.keys(endstops).forEach((key) => {
            output.push({ type: 'endstop', name: key, value: endstops[key] })
        })

        // Probe values only show next to endstop values
        if (output.length === 0) return []

        output = output.sort((a, b) => a.name.localeCompare(b.name))

        if ('probe' in this.$store.state.printer && 'last_query' in this.$store.state.printer.probe) {
            output.push({
                type: 'probe',
                name: this.$store.state.printer.probe.name ?? 'probe',
                value: this.$store.state.printer.probe.last_query ? 'TRIGGERED' : 'open',
            })
        }

        return output
    }

    get existsQueryProbe(): boolean {
        const commands = this.$store.state.printer.gcode?.commands ?? null
        if (commands) return 'QUERY_PROBE' in commands

        // Older Klipper versions
        return 'probe' in this.$store.state.printer
    }

    syncEndstops(): void {
        this.$socket.emit(
            'printer.query_endstops.status',
            {},
            { action: 'printer/getEndstopStatus', loading: 'queryEndstops' }
        )

        if (this.existsQueryProbe) {
            this.$store.dispatch('server/addEvent', { message: 'QUERY_PROBE', type: 'command' })
            this.$socket.emit('printer.gcode.script', { script: 'QUERY_PROBE' })
        }
    }
}
</script>

<style scoped>
.ep {
    display: grid;
    padding: 0 16px 12px;
}
.ep > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
.ep__info {
    margin: 0;
    padding: 6px 0 4px;
    color: var(--ss-text-faint);
    font: 13px/1.5 var(--ss-font);
}
</style>
