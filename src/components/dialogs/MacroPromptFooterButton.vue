<template>
    <button type="button" class="mpb mpb--footer" :class="toneClass" :style="toneStyle" @click="clickButton">
        {{ text }}
    </button>
</template>

<script lang="ts">
/**
 * A macro prompt footer button (Mainsail MacroPromptFooterButton): same
 * "text|command|color" format. Upstream didn't trim the color (so
 * "Ok|OK| primary" lost it) and only took theme names; now it matches the
 * body buttons.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerStateEventPrompt } from '@/store/server/types'
import { macroColor, MacroColor } from '@/components/inputs/macroColors'

@Component
export default class MacroPromptFooterButton extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly event: ServerStateEventPrompt

    get splits(): string[] {
        return this.event.message.split('|')
    }

    get text(): string {
        return this.splits[0]
    }

    get command(): string {
        return this.splits[1] ?? this.text
    }

    get tone(): MacroColor {
        return macroColor(this.splits[2])
    }

    get toneClass(): Record<string, boolean> {
        return { 'mpb--tinted': !!this.tone.css && !this.tone.custom, 'mpb--solid': this.tone.custom }
    }

    get toneStyle(): Record<string, string> | null {
        if (!this.tone.css) return null
        const style: Record<string, string> = { '--mpb-c': this.tone.css }
        if (this.tone.onColor) style['--mpb-on'] = this.tone.onColor
        return style
    }

    clickButton(): void {
        this.$store.dispatch('server/addEvent', { message: this.command, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: this.command })
    }
}
</script>

<style scoped src="@/components/dialogs/macroPrompt.css"></style>
