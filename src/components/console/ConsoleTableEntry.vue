<template>
    <div class="cte" :class="entryStyle" :data-kind="kind">
        <time class="cte__time" :datetime="event.date.toISOString()">{{ entryFormatTime }}</time>
        <span class="cte__mark" aria-hidden="true">{{ marker }}</span>
        <span class="ss-sr">{{ kindLabel }}</span>
        <div v-if="!rawOutput" class="cte__msg" @click.capture="commandClick" v-html="event.formatMessage" />
        <div v-else class="cte__msg" @click.capture="commandClick" v-text="event.message" />
    </div>
</template>

<script lang="ts">
/**
 * One console line (Mainsail ConsoleTableEntry): time, a marker for the
 * kind of line, the message. Commands are accent with a ›, Klipper errors
 * (`!! `) red with a !, action/debug lines dimmed, responses plain. The
 * message HTML is Mainsail's own (already sanitized); command links inside
 * it still fill the input on click. `gui.console.entryStyle` (default or
 * compact) and `rawOutput` are honored.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ServerStateEvent } from '@/store/server/types'
import BaseMixin from '@/components/mixins/base'

type EntryKind = 'command' | 'error' | 'muted' | 'autocomplete' | 'response'

@Component
export default class ConsoleTableEntry extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly event: ServerStateEvent

    get entryStyle(): string {
        return this.$store.state.gui.console.entryStyle ?? 'default'
    }

    get entryFormatTime(): string {
        return this.formatTime(this.event.date.getTime(), true)
    }

    get kind(): EntryKind {
        if (['action', 'debug'].includes(this.event.type)) return 'muted'
        if (this.event.type === 'command') return 'command'
        if (this.event.type === 'autocomplete') return 'autocomplete'
        if (this.event.message.startsWith('!! ')) return 'error'
        return 'response'
    }

    get marker(): string {
        return { command: '›', error: '!', muted: '·', autocomplete: '⇥', response: '' }[this.kind]
    }

    get kindLabel(): string {
        if (this.kind === 'command') return this.$t('Ss.Console.Command').toString()
        if (this.kind === 'error') return this.$t('Ss.Console.Error').toString()
        return ''
    }

    get rawOutput(): boolean {
        return this.$store.state.gui.console.rawOutput ?? false
    }

    commandClick(event: Event): void {
        const eventTarget = event.target as Element
        if (eventTarget.localName === 'a' && eventTarget.className.indexOf('command') !== -1) {
            const command = eventTarget.innerHTML.replace(/<br>/g, '\n')
            this.$emit('command-click', command)
        }
    }
}
</script>

<style scoped>
.cte {
    display: grid;
    grid-template-columns: auto 12px minmax(0, 1fr);
    column-gap: 8px;
    align-items: baseline;
    padding: 6px 14px;
    color: var(--ss-text);
    font: 12.5px/1.55 var(--ss-mono);
    content-visibility: auto;
    contain-intrinsic-size: auto 30px;
}
.cte.default + .cte.default {
    box-shadow: inset 0 1px 0 var(--ss-line-faint);
}
.cte.compact {
    padding-top: 1px;
    padding-bottom: 1px;
}
.cte__time {
    color: var(--ss-text-faint);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.cte__mark {
    color: var(--ss-text-faint);
    font-weight: 700;
    text-align: center;
}
.cte__msg {
    min-width: 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}
.cte[data-kind='command'] .cte__mark,
.cte[data-kind='command'] .cte__msg {
    color: var(--ss-accent-text);
}
.cte[data-kind='error'] {
    background: color-mix(in srgb, var(--ss-danger) 8%, transparent);
}
.cte[data-kind='error'] .cte__mark,
.cte[data-kind='error'] .cte__msg {
    color: var(--ss-danger-text);
}
.cte[data-kind='muted'] .cte__msg {
    color: var(--ss-text-faint);
}
.cte[data-kind='autocomplete'] .cte__mark {
    color: var(--ss-accent-text);
}
.cte__msg :deep(a.command) {
    color: var(--ss-accent-text);
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
}
.cte__msg :deep(a.command:hover) {
    text-decoration: underline;
}
</style>
