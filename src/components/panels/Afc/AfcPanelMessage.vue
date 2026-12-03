<template>
    <div v-if="message" class="afc-note" :data-tone="tone" role="alert">
        <ss-icon :icon="icon" :size="16" class="afc-note__icon" />
        <p class="afc-note__text afc-msg">{{ message }}</p>
        <ss-button
            variant="ghost"
            size="sm"
            icon-only
            :icon="icons.X"
            :label="$t('Buttons.Close')"
            class="afc-note__action"
            @click="clearMessage" />
    </div>
</template>

<script lang="ts">
/** AFC's current message (Mainsail AfcPanelMessage), toned by its type; closing it sends AFC_CLEAR_MESSAGE. */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { messageTone } from '@/components/panels/Afc/afcHelpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

const POSSIBLE_TYPES = ['info', 'warning', 'success', 'error']
const ICONS: Record<string, SsIconSource> = {
    danger: CircleAlert,
    warning: TriangleAlert,
    success: CircleCheck,
    info: Info,
}

@Component({ components: { SsButton, SsIcon } })
export default class AfcPanelMessage extends Mixins(BaseMixin, AfcMixin) {
    icons = { X }

    get type(): string {
        const type = this.afc.message?.type ?? 'error'

        if (!POSSIBLE_TYPES.includes(type)) {
            window.console.warn(`AfcPanelMessage: Invalid message type "${type}" detected. Defaulting to "error".`)
            return 'error'
        }

        return type
    }

    get tone(): string {
        return messageTone(this.type)
    }

    get icon(): SsIconSource {
        return ICONS[this.tone]
    }

    get message(): string {
        return this.afc.message?.message ?? ''
    }

    clearMessage(): void {
        const gcode = `AFC_CLEAR_MESSAGE`

        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped src="@/components/panels/Afc/note.css"></style>
<style scoped>
.afc-msg {
    white-space: break-spaces;
    font-family: var(--ss-mono);
    font-size: 12px;
}
</style>
