<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.LogfilesPanel.Rollover')"
        :width="400"
        persistent
        card-class="machine_rollover_logfiles-dialog">
        <div class="lr">
            <p class="lr__text">{{ $t('Machine.LogfilesPanel.RolloverDescription') }}</p>
            <ss-checkbox
                v-for="log in rolloverLogfiles"
                :key="log"
                :value="selectedRolloverLogs.includes(log)"
                @input="toggle(log, $event)">
                {{ capitalize(log) }}
            </ss-checkbox>
        </div>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :disabled="selectedRolloverLogs.length === 0" @click="btnRolloverLogs">
                {{ $t('Machine.LogfilesPanel.Accept') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Roll logs over (Mainsail LogfilesPanelRolloverDialog): one
 * server.logs.rollover per chosen application; the dialog closes once the
 * first request is under way. Accept waits for a selection (upstream let you
 * press it with none and did nothing).
 */
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { rolloverLogfiles } from '@/store/variables'
import { capitalize } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsCheckbox, SsDialog } })
export default class LogfilesPanelRolloverDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    rolloverLogfiles = rolloverLogfiles
    capitalize = capitalize
    selectedRolloverLogs: string[] = []

    get loadingRolloverLogs(): boolean {
        return this.loadings.some((log: string) => log?.startsWith('rolloverLog_'))
    }

    @Watch('loadingRolloverLogs')
    loadingRolloverLogsChanged(newVal: boolean): void {
        if (newVal) this.closeDialog()
    }

    toggle(log: string, value: boolean): void {
        this.selectedRolloverLogs = value
            ? [...this.selectedRolloverLogs.filter((l) => l !== log), log]
            : this.selectedRolloverLogs.filter((l) => l !== log)
    }

    btnRolloverLogs(): void {
        if (this.selectedRolloverLogs.length === 0) return

        this.selectedRolloverLogs.forEach((name) => {
            this.$socket.emit(
                'server.logs.rollover',
                { application: name },
                { loading: 'rolloverLog_' + name, action: 'files/rolloverLog' }
            )
        })
        this.selectedRolloverLogs = []
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.lr {
    display: grid;
    gap: 10px;
}
.lr__text {
    margin: 0 0 4px;
    color: var(--ss-text);
    font: 13px/1.5 var(--ss-font);
}
</style>
