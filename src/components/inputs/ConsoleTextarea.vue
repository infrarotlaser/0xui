<template>
    <div class="cta">
        <button
            v-if="isTouchDevice"
            type="button"
            class="cta__btn"
            :aria-label="$t('Ss.Console.Autocomplete')"
            :title="$t('Ss.Console.Autocomplete')"
            @click="onAutocomplete">
            <ss-icon :icon="icons.ChevronsRight" :size="17" />
        </button>
        <textarea
            ref="gcodeCommandField"
            v-model="gcode"
            class="cta__input gcode-command-field"
            :rows="rows"
            :placeholder="$t('Panels.MiniconsolePanel.SendCode')"
            :aria-label="$t('Panels.MiniconsolePanel.SendCode')"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            @keydown.enter.prevent.stop="doSend"
            @keydown.up="onKeyUp"
            @keydown.down="onKeyDown"
            @keydown.tab="onAutocomplete" />
        <button
            type="button"
            class="cta__btn cta__send"
            :disabled="gcode === ''"
            :aria-label="$t('Ss.Console.Send')"
            :title="$t('Ss.Console.Send')"
            @click="doSend">
            <ss-icon :icon="icons.SendHorizontal" :size="17" />
        </button>
    </div>
</template>

<script lang="ts">
/**
 * The G-code input (Mainsail ConsoleTextarea), shared by the mini console
 * and the Console page: Enter sends, Shift+Enter adds a line, Up/Down walk
 * the command history at the first/last line, Tab (or the » button on touch
 * devices) completes the command and lists the matches in the console.
 * `setGcode()` is kept for the parents.
 */
import { Component, Mixins, Ref } from 'vue-property-decorator'
import { ChevronsRight, SendHorizontal } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ConsoleMixin from '@/components/mixins/console'
import SsIcon from '@/components/ss/SsIcon.vue'
import { strLongestEqual } from '@/plugins/helpers'

@Component({ components: { SsIcon } })
export default class ConsoleTextarea extends Mixins(BaseMixin, ConsoleMixin) {
    @Ref() readonly gcodeCommandField!: HTMLTextAreaElement

    icons = { ChevronsRight, SendHorizontal }

    gcode = ''
    lastCommandNumber: number | null = null

    get rows(): number {
        return this.gcode?.split('\n').length ?? 1
    }

    getCurrentLine(): number {
        const textarea = this.gcodeCommandField
        const textBeforeCursor = textarea.value.substring(0, textarea.selectionStart)
        return textBeforeCursor.split('\n').length
    }

    setGcode(gcode: string): void {
        this.gcode = gcode
        this.$nextTick(() => this.gcodeCommandField.focus())
    }

    onKeyUp(event: KeyboardEvent): void {
        if (this.rows > 1 && this.getCurrentLine() > 1) return
        event.preventDefault()

        if (this.lastCommandNumber === null && this.lastCommands.length) {
            this.lastCommandNumber = this.lastCommands.length - 1
            this.gcode = this.lastCommands[this.lastCommandNumber]
        } else if (this.lastCommandNumber && this.lastCommandNumber > 0) {
            this.lastCommandNumber--
            this.gcode = this.lastCommands[this.lastCommandNumber]
        }
    }

    onKeyDown(event: KeyboardEvent): void {
        if (this.rows > this.getCurrentLine()) return
        event.preventDefault()

        if (this.lastCommandNumber === null) return
        if (this.lastCommandNumber < this.lastCommands.length - 1) {
            this.lastCommandNumber++
            this.gcode = this.lastCommands[this.lastCommandNumber]
        } else if (this.lastCommandNumber === this.lastCommands.length - 1) {
            this.lastCommandNumber = null
            this.gcode = ''
        }
    }

    doSend(cmd: KeyboardEvent | MouseEvent): void {
        if (cmd.shiftKey) {
            this.gcode += '\n'
            return
        }
        if (this.gcode === '') return

        this.$store.dispatch('printer/sendGcode', this.gcode)
        this.$store.dispatch('gui/gcodehistory/addToHistory', this.gcode)
        this.gcode = ''
        this.lastCommandNumber = null
    }

    onAutocomplete(e: Event): void {
        e.preventDefault()
        if (!this.gcode.length) return

        const currentPosition = this.gcodeCommandField.selectionStart
        const beforeCursor = this.gcode.substring(0, currentPosition)
        const lastNewlineIndex = beforeCursor.lastIndexOf('\n')
        const currentLineUpperCase = beforeCursor.substring(lastNewlineIndex + 1).toUpperCase()
        const commands = this.helplist.filter((element) => element.command.startsWith(currentLineUpperCase))
        if (commands.length === 0) return

        if (commands.length === 1) {
            this.updateGcode(commands[0].command, lastNewlineIndex, currentPosition)
            return
        }

        const longestCommon = commands.reduce((acc, val) => strLongestEqual(acc, val.command), commands[0].command)
        let output = ''
        commands.forEach(
            (command) => (output += `<a class="command font-weight-bold">${command.command}</a>: ${command.help}<br />`)
        )
        this.$store.dispatch('server/addEvent', { message: output, type: 'autocomplete' })
        this.updateGcode(longestCommon, lastNewlineIndex, currentPosition)
    }

    updateGcode(text: string, start: number, end: number): void {
        this.gcode = this.gcode.substring(0, start + 1) + text + this.gcode.substring(end)
    }
}
</script>

<style scoped>
.cta {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    min-height: var(--ss-control);
    padding: 3px;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    transition: box-shadow 0.15s ease;
}
.cta:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.cta__input {
    flex: 1;
    min-width: 0;
    min-height: calc(var(--ss-control) - 6px);
    max-height: 40vh;
    padding: 6px 9px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 13px/1.5 var(--ss-mono);
    resize: none;
}
.cta__input::placeholder {
    color: var(--ss-text-faint);
}
.cta__btn {
    display: grid;
    flex: none;
    place-items: center;
    width: calc(var(--ss-control) - 6px);
    height: calc(var(--ss-control) - 6px);
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
    transition:
        background-color 0.12s ease,
        color 0.12s ease;
}
.cta__btn:hover:not(:disabled) {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.cta__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.cta__send:not(:disabled) {
    background: var(--ss-accent);
    color: var(--ss-on-accent);
}
.cta__send:hover:not(:disabled) {
    background: var(--ss-accent-hover);
    color: var(--ss-on-accent);
}
.cta__send:disabled {
    cursor: default;
}
</style>
