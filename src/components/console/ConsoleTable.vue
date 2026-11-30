<template>
    <div class="consoleTable" :class="{ mini: isMini }" role="log" :aria-label="$t('Panels.MiniconsolePanel.Headline')">
        <p v-if="events.length === 0" class="consoleTable__empty">{{ $t('Console.Empty') }}</p>
        <template v-else>
            <console-table-entry
                v-for="event of events"
                :key="event.id"
                class="consoleTableRow"
                :event="event"
                @command-click="commandClick" />
        </template>
    </div>
</template>

<script lang="ts">
/**
 * The console log (Mainsail ConsoleTable), shared by the mini console panel
 * and the Console page. Same props and `command-click` event.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { ServerStateEvent } from '@/store/server/types'
import ConsoleTableEntry from '@/components/console/ConsoleTableEntry.vue'

@Component({ components: { ConsoleTableEntry } })
export default class ConsoleTable extends Vue {
    @Prop({ required: true }) declare readonly events: ServerStateEvent[]
    @Prop({ required: false, default: false }) declare readonly isMini: boolean

    commandClick(msg: string): void {
        this.$emit('command-click', msg)
    }
}
</script>

<style scoped>
.consoleTable {
    display: flex;
    flex-direction: column;
    padding: 4px 0;
    font-family: var(--ss-mono);
}
.consoleTable__empty {
    margin: 0;
    padding: 18px 16px;
    color: var(--ss-text-faint);
    font: 13px var(--ss-font);
    text-align: center;
}
</style>
