<template>
    <ss-dialog
        :value="!!showDialog"
        :title="$t('ScrewsTiltAdjust.Headline').toString()"
        :width="440"
        persistent
        card-class="manual_probe-dialog"
        @input="!$event && clearScrewsTiltAdjust()">
        <template #icon><ss-icon :icon="icons.RotateCw" :size="18" class="sta__icon" /></template>
        <p v-if="error" class="sta__error" role="alert">{{ $t('ScrewsTiltAdjust.ErrorText') }}</p>
        <ul v-if="Object.keys(results).length" class="sta__list">
            <the-screws-tilt-adjust-dialog-entry
                v-for="(result, name) of results"
                :key="`result-${name}`"
                :name="name.toString()"
                :result="result" />
        </ul>
        <template #actions>
            <ss-button variant="ghost" @click="retryScrewsTiltAdjust">{{ $t('ScrewsTiltAdjust.Retry') }}</ss-button>
            <ss-button variant="primary" @click="clearScrewsTiltAdjust">{{ $t('ScrewsTiltAdjust.Accept') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * SCREWS_TILT_CALCULATE results (Mainsail TheScrewsTiltAdjustDialog): one row
 * per screw with the turn to make (or "base"), shown unless disabled or the
 * command ran with MAX_DEVIATION. Retry repeats the last
 * SCREWS_TILT_CALCULATE command; Accept or closing clears the results.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { RotateCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import TheScrewsTiltAdjustDialogEntry from '@/components/dialogs/TheScrewsTiltAdjustDialogEntry.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import { ServerStateEvent } from '@/store/server/types'

@Component({ components: { SsButton, SsDialog, SsIcon, TheScrewsTiltAdjustDialogEntry } })
export default class TheScrewsTiltAdjustDialog extends Mixins(BaseMixin, ControlMixin) {
    icons = { RotateCw }

    get error(): boolean {
        return this.$store.state.printer.screws_tilt_adjust?.error ?? false
    }

    get max_deviation(): number | null {
        return this.$store.state.printer.screws_tilt_adjust?.max_deviation ?? null
    }

    get results(): Record<string, unknown> {
        return this.$store.state.printer.screws_tilt_adjust?.results ?? {}
    }

    get showDialog(): boolean {
        // the user disabled it in the UI settings
        if (!this.boolScrewsTiltAdjustDialog) return false
        // SCREWS_TILT_CALCULATE ran with MAX_DEVIATION
        if (this.max_deviation !== null) return false
        return this.error || Object.keys(this.results).length > 0
    }

    get boolScrewsTiltAdjustDialog(): boolean {
        return this.$store.state.gui.uiSettings.boolScrewsTiltAdjustDialog ?? true
    }

    clearScrewsTiltAdjust(): void {
        this.$store.dispatch('printer/clearScrewsTiltAdjust')
    }

    async retryScrewsTiltAdjust(): Promise<void> {
        const entries = [...(this.$store.state.server.events ?? [])]
        const lastCommand = entries
            .reverse()
            .find(
                (entry: ServerStateEvent) =>
                    entry.type === 'command' && entry.message.startsWith('SCREWS_TILT_CALCULATE')
            )
        await this.$store.dispatch('printer/clearScrewsTiltAdjust')
        this.doSend(lastCommand?.message ?? 'SCREWS_TILT_CALCULATE')
    }
}
</script>

<style scoped>
.sta__icon {
    color: var(--ss-icon);
}
.sta__error {
    margin: 0 0 12px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
    font-size: 12.5px;
}
.sta__list {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
}
</style>
