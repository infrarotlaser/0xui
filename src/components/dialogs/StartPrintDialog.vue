<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Dialogs.StartPrint.Headline')"
        :width="420"
        flush
        card-class="start-print-dialog">
        <start-print-dialog-thumbnail :file="file" :current-path="currentPath" />
        <p class="spd__question">{{ question }}</p>
        <div v-if="afcExists || existsMmu || existsSpoolman" class="spd__ext">
            <start-print-dialog-afc v-if="afcExists" :file="file" />
            <start-print-dialog-mmu v-else-if="existsMmu" :file="file" />
            <start-print-dialog-spoolman v-else-if="existsSpoolman" :file="file" />
        </div>
        <start-print-dialog-timelapse v-if="existsTimelapse" />
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button
                variant="primary"
                :icon="icons.Printer"
                :disabled="printerIsPrinting || !klipperReadyForGui"
                @click="startPrint(file.filename)">
                {{ $t('Dialogs.StartPrint.Print') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Confirm starting a print (Mainsail StartPrintDialog): big thumbnail, the
 * question, AFC / MMU / Spoolman sections when present (their internals are
 * rebuilt later), the timelapse toggle. Requests metadata when opened.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Printer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { FileStateGcodefile } from '@/store/files/types'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsDialog } })
export default class StartPrintDialog extends Mixins(BaseMixin, AfcMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true, default: '' }) declare readonly currentPath: string
    @Prop({ required: true }) declare readonly file: FileStateGcodefile

    icons = { Printer }

    get existsMmu(): boolean {
        return this.$store.state.printer.mmu?.enabled && this.$store.state.printer.mmu?.gate !== -2
    }

    get existsSpoolman(): boolean {
        return this.moonrakerComponents.includes('spoolman')
    }

    get existsTimelapse(): boolean {
        return this.moonrakerComponents.includes('timelapse')
    }

    get active_spool(): ServerSpoolmanStateSpool | null {
        return this.$store.state.server.spoolman.active_spool ?? null
    }

    get question(): string {
        const filename = this.file?.filename ?? 'unknown'
        if (this.active_spool)
            return this.$t('Dialogs.StartPrint.DoYouWantToStartFilenameFilament', { filename }).toString()

        return this.$t('Dialogs.StartPrint.DoYouWantToStartFilename', { filename }).toString()
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal || !this.file || this.file.metadataPulled || this.file.metadataRequested) return

        const fullPath = ['gcodes']
        if (this.currentPath) fullPath.push(this.currentPath.replace(/^\/+/, ''))
        fullPath.push(this.file.filename)
        this.$store.dispatch('files/requestMetadata', [{ filename: fullPath.join('/') }])
    }

    startPrint(filename = ''): void {
        if (!filename.includes('/')) filename = `${this.currentPath}/${filename}`
        if (filename.startsWith('/')) filename = filename.substring(1)

        this.closeDialog()
        this.$socket.emit('printer.print.start', { filename }, { action: 'switchToDashboard' })
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.spd__question {
    margin: 0;
    padding: 14px 20px 16px;
    color: var(--ss-text);
    font: 13.5px/1.5 var(--ss-font);
    overflow-wrap: anywhere;
}
.spd__ext {
    border-top: 1px solid var(--ss-line-faint);
}
</style>
