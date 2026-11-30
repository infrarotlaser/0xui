<template>
    <ss-dialog
        :value="showDialog"
        :title="headline"
        :width="400"
        persistent
        card-class="macro_prompt-dialog"
        @input="!$event && closePrompt()">
        <template #icon><ss-icon :icon="icons.MessageSquare" :size="18" class="mp__icon" /></template>
        <div class="mp">
            <template v-for="(event, index) in activePromptContent">
                <macro-prompt-text v-if="event.type === 'text'" :key="'prompt_' + index" :event="event" />
                <macro-prompt-button-group
                    v-if="event.type === 'button_group'"
                    :key="'prompt_' + index"
                    :group-index="index"
                    :children="event.children ?? []" />
                <macro-prompt-button-group
                    v-if="event.type === 'button'"
                    :key="'prompt_' + index"
                    :group-index="index"
                    :children="[event]" />
            </template>
        </div>
        <template v-if="footerButtons.length" #actions>
            <macro-prompt-footer-button
                v-for="(button, index) in footerButtons"
                :key="'prompt_footer_' + index"
                :event="button" />
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Klipper macro prompts (Mainsail TheMacroPrompt): `// action:prompt_*`
 * lines between prompt_begin and prompt_show build a dialog of text,
 * buttons, button groups and footer buttons; prompt_end closes it. Closing
 * it here sends `RESPOND type="command" msg="action:prompt_end"`. The event
 * parsing is upstream's, unchanged.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { MessageSquare } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerStateEvent, ServerStateEventPrompt } from '@/store/server/types'
import MacroPromptFooterButton from '@/components/dialogs/MacroPromptFooterButton.vue'
import MacroPromptText from '@/components/dialogs/MacroPromptText.vue'
import MacroPromptButtonGroup from '@/components/dialogs/MacroPromptButtonGroup.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { MacroPromptButtonGroup, MacroPromptFooterButton, MacroPromptText, SsDialog, SsIcon } })
export default class TheMacroPrompt extends Mixins(BaseMixin) {
    icons = { MessageSquare }

    internalCloseCommand: number | null = null
    checkpointEvent: ServerStateEvent | null = null
    currentPrompt: ServerStateEventPrompt[] = []
    // extracts the type and message of a prompt action
    promptMessageExp = /^\/\/ action:prompt_(?<type>[^\s]+) *(?<msg>.*)$/

    get events(): ServerStateEvent[] {
        return this.$store.state.server.events
    }

    get macroPromptEvents(): ServerStateEventPrompt[] {
        const events: ServerStateEvent[] = this.events
        const promptEvents: ServerStateEventPrompt[] = []

        // newest to oldest, until the events already processed
        for (let i = events.length - 1; i >= 0; i--) {
            const event = events[i]
            if (event === this.checkpointEvent) break

            if (event.type !== 'action' || !event.message?.startsWith('// action:prompt_')) continue

            const match = event.message.match(this.promptMessageExp)
            const type = match?.groups?.type ?? ''

            // an end action clears the prompt
            if (type === 'end') {
                this.currentPrompt = []
                break
            }

            const message = (match?.groups?.msg || '').trim()
            promptEvents.unshift({ date: event.date, type, message })

            // a begin action starts a new prompt
            if (type === 'begin') {
                this.currentPrompt = []
                break
            }
        }

        // nothing before the checkpoint ever needs to be read again
        this.checkpointEvent = events[events.length - 1]

        if (promptEvents.length > 0) this.currentPrompt = [...this.currentPrompt, ...promptEvents]

        return this.currentPrompt
    }

    get lastPromptBeginPos(): number {
        if (this.lastPromptShowPos === -1) return -1

        return this.macroPromptEvents.findLastIndex(
            (event: ServerStateEventPrompt) => event.type === 'begin',
            this.lastPromptShowPos
        )
    }

    get lastPromptShowPos(): number {
        return this.macroPromptEvents.findLastIndex((event: ServerStateEventPrompt) => event.type === 'show')
    }

    get lastPromptClosePos(): number {
        return this.macroPromptEvents.findLastIndex((event: ServerStateEventPrompt) => event.type === 'end')
    }

    get showDialog(): boolean {
        if (this.lastPromptBeginPos === -1) return false

        const lastBeginEvent = this.macroPromptEvents[this.lastPromptBeginPos] ?? null
        if (
            this.internalCloseCommand !== null &&
            this.internalCloseCommand == (lastBeginEvent?.date?.getTime() ?? null)
        )
            return false

        return this.lastPromptBeginPos > this.lastPromptClosePos && this.activePromptContent.length > 0
    }

    get activePrompt(): ServerStateEventPrompt[] {
        if (this.lastPromptShowPos === -1) return []

        return this.macroPromptEvents.slice(this.lastPromptBeginPos, this.lastPromptShowPos)
    }

    get activePromptContent(): ServerStateEventPrompt[] {
        const allowedTypes = ['button', 'text', 'button_group_start', 'button_group_end']
        const output = this.activePrompt.filter((event: ServerStateEventPrompt) => allowedTypes.includes(event.type))

        while (
            output.findIndex((event: ServerStateEventPrompt) => event.type === 'button_group_start') !== -1 &&
            output.findIndex((event: ServerStateEventPrompt) => event.type === 'button_group_end') !== -1
        ) {
            const start = output.findIndex((event: ServerStateEventPrompt) => event.type === 'button_group_start')
            const end = output.findIndex((event: ServerStateEventPrompt) => event.type === 'button_group_end')
            const buttons = output.slice(start + 1, end)

            output[start] = {
                date: buttons[0]?.date ?? output[start].date,
                type: 'button_group',
                message: '',
                children: buttons.filter((event: ServerStateEventPrompt) => event.type === 'button'),
            }
            output.splice(start + 1, buttons.length + 1)
        }

        return output
    }

    get headline(): string {
        if (!this.showDialog || this.lastPromptBeginPos === -1) return ''

        return this.macroPromptEvents[this.lastPromptBeginPos]?.message ?? ''
    }

    get footerButtons(): ServerStateEventPrompt[] {
        if (!this.showDialog || this.lastPromptBeginPos === -1) return []

        return this.activePrompt.filter((event: ServerStateEventPrompt) => event.type === 'footer_button')
    }

    closePrompt(): void {
        // close at once, Klipper could be busy
        this.internalCloseCommand = this.macroPromptEvents[this.lastPromptBeginPos]?.date?.getTime() ?? null

        const gcode = `RESPOND type="command" msg="action:prompt_end"`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.mp {
    display: grid;
    gap: 12px;
    font-family: var(--ss-font);
}
.mp__icon {
    color: var(--ss-icon);
}
</style>
