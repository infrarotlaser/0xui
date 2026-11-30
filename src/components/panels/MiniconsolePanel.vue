<template>
    <ss-panel
        v-if="socketIsConnected && klipperState !== 'disconnected'"
        :icon="icons.SquareTerminal"
        :title="$t('Panels.MiniconsolePanel.Headline')"
        collapsible
        card-class="miniconsole-panel"
        hide-buttons-on-collapse>
        <template #buttons>
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Trash2"
                :label="$t('Ss.Console.Clear')"
                @click="clearConsole" />
            <miniconsole-command-help @onCommand="commandClick($event)" />
            <ss-menu :items="setupItems" :label="$t('Panels.MiniconsolePanel.SetupConsole')">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.Settings"
                        :label="$t('Panels.MiniconsolePanel.SetupConsole')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
        </template>

        <div class="mc" :class="{ 'mc--shell': consoleDirection === 'shell' }">
            <div class="mc__input">
                <console-textarea ref="gcodeCommandField" />
            </div>
            <div ref="miniConsoleScroll" class="mc__log" :style="{ height: `${consoleHeight}px` }">
                <console-table ref="console" :events="events" :is-mini="true" @command-click="commandClick" />
            </div>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * The dashboard console (Mainsail MiniconsolePanel): the last 250 lines,
 * newest first ("table") or last ("shell", with autoscroll), the G-code
 * input above or below accordingly, clear, the command list, and a setup
 * menu for autoscroll, hiding temperature and timelapse lines, the custom
 * filters and raw output. Height follows gui.console.height.
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import { Settings, SquareTerminal, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ConsoleMixin from '@/components/mixins/console'
import ConsoleTable from '@/components/console/ConsoleTable.vue'
import ConsoleTextarea from '@/components/inputs/ConsoleTextarea.vue'
import MiniconsoleCommandHelp from '@/components/console/MiniconsoleCommandHelp.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { GuiConsoleStateFilter } from '@/store/gui/console/types'
import { ServerStateEvent } from '@/store/server/types'

@Component({ components: { ConsoleTable, ConsoleTextarea, MiniconsoleCommandHelp, SsButton, SsMenu, SsPanel } })
export default class MiniconsolePanel extends Mixins(BaseMixin, ConsoleMixin) {
    @Ref() readonly miniConsoleScroll?: HTMLElement
    @Ref() readonly gcodeCommandField!: ConsoleTextarea

    icons = { Settings, SquareTerminal, Trash2 }

    autoscrollTimer: number | null = null

    get consoleHeight(): number {
        return this.$store.state.gui.console.height ?? 300
    }

    get events(): ServerStateEvent[] {
        return this.$store.getters['server/getConsoleEvents'](this.consoleDirection === 'table', 250)
    }

    get setupItems(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        if (this.consoleDirection === 'shell')
            items.push({
                label: this.$t('Panels.MiniconsolePanel.Autoscroll').toString(),
                selected: this.autoscroll,
                keepOpen: true,
                action: () => (this.autoscroll = !this.autoscroll),
            })
        items.push({
            label: this.$t('Panels.MiniconsolePanel.HideTemperatures').toString(),
            selected: this.hideWaitTemperatures,
            keepOpen: true,
            action: () => (this.hideWaitTemperatures = !this.hideWaitTemperatures),
        })
        if (this.moonrakerComponents.includes('timelapse'))
            items.push({
                label: this.$t('Panels.MiniconsolePanel.HideTimelapse').toString(),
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
        this.$nextTick(() => this.scrollTo(100))
    }

    scrollToTop(): void {
        this.$nextTick(() => this.scrollTo(0))
    }

    /** `position` in percent of the scrollable height, like upstream's overlay scrollbars call. */
    scrollTo(position: number): void {
        const el = this.miniConsoleScroll
        if (!el) return
        el.scrollTop = ((el.scrollHeight - el.clientHeight) * position) / 100
    }
}
</script>

<style scoped>
.mc {
    display: flex;
    flex-direction: column;
}
.mc__input {
    order: 1;
    padding: 2px 14px 12px;
}
.mc__log {
    order: 2;
    overflow-y: auto;
    border-top: 1px solid var(--ss-line-faint);
    overscroll-behavior: contain;
}
.mc--shell .mc__input {
    order: 2;
    padding: 12px 14px 14px;
}
.mc--shell .mc__log {
    order: 1;
    border-top: 0;
    border-bottom: 1px solid var(--ss-line-faint);
}
</style>
