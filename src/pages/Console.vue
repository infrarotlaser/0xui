<template>
    <ss-panel :title="$t('Router.Console')" card-class="console-page" :menu-items="menuItems" class="cp">
        <template #buttons>
            <label class="cp__toggle">
                <span>{{ $t('Console.HideTemperatures') }}</span>
                <ss-toggle v-model="hideWaitTemperatures" :label="$t('Console.HideTemperatures')" />
            </label>
            <ss-button size="sm" variant="ghost" :icon="icons.Trash2" @click="clearConsole">
                {{ $t('Ss.Console.Clear') }}
            </ss-button>
        </template>

        <miniconsole-command-help ref="help" hide-activator @onCommand="commandClick($event)" />

        <div class="cp__body" :class="{ 'cp__body--shell': consoleDirection === 'shell' }">
            <div class="cp__input">
                <console-textarea ref="gcodeCommandField" />
            </div>
            <div ref="consoleScroll" class="cp__log" role="log" aria-live="polite">
                <console-table ref="console" :is-mini="false" :events="events" @command-click="commandClick" />
            </div>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * The Console page (Mainsail PageConsole): the full log, newest first
 * ("table", input on top) or last ("shell", input below, autoscroll), clear,
 * the command list, and the console setup: hide temperatures (visible in the
 * header, like the prototype), autoscroll, hide timelapse commands, custom
 * filters and raw output. Same gui setting keys as upstream.
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import { CircleHelp, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ConsoleMixin from '@/components/mixins/console'
import ConsoleTable from '@/components/console/ConsoleTable.vue'
import ConsoleTextarea from '@/components/inputs/ConsoleTextarea.vue'
import MiniconsoleCommandHelp from '@/components/console/MiniconsoleCommandHelp.vue'
import SsButton from '@/components/ss/SsButton.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import { GuiConsoleStateFilter } from '@/store/gui/console/types'
import { ServerStateEvent } from '@/store/server/types'

@Component({ components: { ConsoleTable, ConsoleTextarea, MiniconsoleCommandHelp, SsButton, SsPanel, SsToggle } })
export default class PageConsole extends Mixins(BaseMixin, ConsoleMixin) {
    @Ref() readonly consoleScroll?: HTMLElement
    @Ref() readonly gcodeCommandField!: ConsoleTextarea

    icons = { CircleHelp, Trash2 }

    autoscrollTimer: number | null = null

    get events(): ServerStateEvent[] {
        return this.$store.getters['server/getConsoleEvents'](this.consoleDirection === 'table')
    }

    get menuItems(): SsMenuItem[] {
        const items: SsMenuItem[] = [
            {
                label: this.$t('Console.CommandList').toString(),
                icon: CircleHelp,
                action: () => (this.$refs.help as MiniconsoleCommandHelp).open(),
            },
            { divider: true },
            { header: true, label: this.$t('Console.SetupConsole').toString() },
        ]
        if (this.consoleDirection === 'shell')
            items.push({
                label: this.$t('Panels.MiniconsolePanel.Autoscroll').toString(),
                selected: this.autoscroll,
                keepOpen: true,
                action: () => (this.autoscroll = !this.autoscroll),
            })
        if (this.moonrakerComponents.includes('timelapse'))
            items.push({
                label: this.$t('Console.HideTimelapse').toString(),
                selected: this.hideTlCommands,
                keepOpen: true,
                action: () => (this.hideTlCommands = !this.hideTlCommands),
            })
        const filters = Object.entries(this.customFilters as { [key: string]: GuiConsoleStateFilter })
        filters.forEach(([id, filter]) =>
            items.push({
                label: filter.name,
                selected: filter.bool,
                keepOpen: true,
                // Upstream's v-model flipped the store object in place before dispatching
                action: () => this.toggleFilter(id, { ...filter, bool: !filter.bool }),
            })
        )
        items.push({
            label: this.$t('Panels.MiniconsolePanel.RawOutput').toString(),
            selected: this.rawOutput,
            keepOpen: true,
            action: () => (this.rawOutput = !this.rawOutput),
        })
        return items
    }

    @Watch('events')
    eventsChanged(): void {
        if (this.consoleDirection !== 'shell' || !this.autoscroll || this.autoscrollTimer !== null) return

        this.autoscrollTimer = window.setTimeout(() => {
            this.autoscrollTimer = null
            this.scrollToBottom()
        }, 50)
    }

    @Watch('autoscroll')
    autoscrollChanged(newVal: boolean): void {
        if (newVal) this.scrollToBottom()
    }

    mounted(): void {
        if (this.consoleDirection === 'shell') this.scrollToBottom()
    }

    beforeDestroy(): void {
        if (this.autoscrollTimer !== null) window.clearTimeout(this.autoscrollTimer)
    }

    commandClick(msg: string): void {
        this.gcodeCommandField.setGcode(msg)
    }

    scrollToBottom(): void {
        this.$nextTick(() => {
            const el = this.consoleScroll
            if (el) el.scrollTop = el.scrollHeight
        })
    }
}
</script>

<style scoped>
.cp {
    display: flex;
    flex-direction: column;
    min-height: 260px;
    height: calc(var(--app-height, 100vh) - 120px);
    margin-bottom: 0 !important;
}
.cp :deep(.ss-panel__collapse),
.cp :deep(.ss-panel__inner) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
}
.cp__toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-right: 4px;
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
    cursor: pointer;
}
.cp__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    padding: 4px 16px 16px;
}
.cp__body--shell {
    flex-direction: column-reverse;
}
.cp__log {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
@media (max-width: 599px) {
    .cp__toggle span {
        display: none;
    }
}
</style>
