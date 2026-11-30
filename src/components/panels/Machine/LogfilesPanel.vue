<template>
    <ss-panel :title="$t('Machine.LogfilesPanel.Logfiles')" card-class="machine-logfiles-panel" :collapsible="true">
        <template #buttons>
            <ss-button
                size="sm"
                variant="ghost"
                :icon="icons.FileClock"
                :loading="rollingOver"
                :disabled="['printing', 'paused'].includes(printer_state)"
                @click="showRolloverDialog = true">
                {{ $t('Machine.LogfilesPanel.Rollover') }}
            </ss-button>
        </template>
        <div class="lp">
            <logfiles-panel-generic-log v-for="logfile in logfiles" :key="logfile" :name="logfile" />
        </div>
        <logfiles-panel-rollover-dialog v-model="showRolloverDialog" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * Log files (Mainsail LogfilesPanel): download klippy.log, moonraker.log
 * and the generic logs that exist, and roll logs over (not while printing).
 * The rollover spinner follows the real rolloverLog_* loading keys
 * (upstream watched a key nothing set).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { FileClock } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { genericLogfiles } from '@/store/variables'
import { FileStateFile } from '@/store/files/types'
import LogfilesPanelGenericLog from '@/components/panels/Machine/LogfilesPanel/LogfilesPanelGenericLog.vue'
import LogfilesPanelRolloverDialog from '@/components/panels/Machine/LogfilesPanel/LogfilesPanelRolloverDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { LogfilesPanelGenericLog, LogfilesPanelRolloverDialog, SsButton, SsPanel } })
export default class LogfilesPanel extends Mixins(BaseMixin) {
    icons = { FileClock }

    showRolloverDialog = false

    get filesInLogRoot(): FileStateFile[] {
        return this.$store.getters['files/getDirectory']('logs')?.childrens ?? []
    }

    get logfiles(): string[] {
        const logfiles = ['klippy', 'moonraker']
        genericLogfiles.forEach((logfile: string) => {
            if (this.filesInLogRoot.some((file) => file.filename === `${logfile}.log`)) logfiles.push(logfile)
        })
        return logfiles
    }

    get rollingOver(): boolean {
        return this.loadings.some((key: string) => key?.startsWith('rolloverLog_'))
    }
}
</script>

<style scoped>
.lp {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 8px;
    padding: 0 16px 16px;
}
</style>
