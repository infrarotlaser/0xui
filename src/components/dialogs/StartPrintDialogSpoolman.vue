<template>
    <div class="sps">
        <spoolman-panel-active-spool
            v-if="activeSpoolId !== null"
            :small="true"
            @change-spool="showChangeSpoolDialog = true" />
        <p v-for="alert in alerts" :key="alert.text" class="sps__note" data-tone="warning">
            <ss-icon :icon="icons.TriangleAlert" :size="15" class="sps__icon" />
            <span>{{ alert.text }}</span>
        </p>
        <div class="sps__action">
            <ss-button
                size="sm"
                :variant="activeSpoolId === null ? 'primary' : 'default'"
                @click="showChangeSpoolDialog = true">
                {{ buttonText }}
            </ss-button>
        </div>
        <spoolman-change-spool-dialog v-model="showChangeSpoolDialog" />
    </div>
</template>

<script lang="ts">
/**
 * Spoolman in the start print dialog (Mainsail StartPrintDialogSpoolman):
 * the active spool, warnings when none is selected, the material differs
 * from the file's or the spool may run short, and a button to pick a spool.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SpoolmanChangeSpoolDialog from '@/components/dialogs/SpoolmanChangeSpoolDialog.vue'
import SpoolmanPanelActiveSpool from '@/components/panels/Spoolman/SpoolmanPanelActiveSpool.vue'
import { FileStateGcodefile } from '@/store/files/types'
import { convertStringToArray } from '@/plugins/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SpoolmanChangeSpoolDialog, SpoolmanPanelActiveSpool, SsButton, SsIcon } })
export default class StartPrintDialogSpoolman extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly file: FileStateGcodefile

    icons = { TriangleAlert }

    showChangeSpoolDialog = false

    get activeSpoolId() {
        let spoolId = this.$store.state.server.spoolman?.active_spool_id ?? null
        if (spoolId === 0) spoolId = null

        return spoolId
    }

    get activeSpool() {
        return this.$store.state.server.spoolman?.active_spool ?? null
    }

    get buttonText() {
        if (this.activeSpoolId === null) return this.$t('Panels.SpoolmanPanel.SelectSpool') as string

        return this.$t('Panels.SpoolmanPanel.ChangeSpool') as string
    }

    get alerts() {
        const alerts = []

        if (this.activeSpoolId === null) {
            alerts.push({ text: this.$t('Panels.SpoolmanPanel.NoSpoolSelected') })

            // No need to check for filament type mismatch if no spool is selected
            return alerts
        }

        const gcodeFilamentType = convertStringToArray(this.file.filament_type ?? '')[0] ?? ''
        if (
            gcodeFilamentType !== '' &&
            this.activeSpool?.filament?.material?.toLowerCase() !== gcodeFilamentType.toLowerCase()
        ) {
            alerts.push({
                text: this.$t('Panels.SpoolmanPanel.FilamentTypeMismatch', {
                    fileType: gcodeFilamentType,
                    spoolType: this.activeSpool?.filament?.material,
                }),
            })
        }

        const fileWeight = Math.round(this.file.filament_weight_total ?? 0)
        const spoolWeight = Math.round(this.activeSpool?.remaining_weight ?? 0)
        if (spoolWeight < fileWeight) {
            alerts.push({
                text: this.$t('Panels.SpoolmanPanel.TooLessFilament', {
                    fileWeight,
                    spoolWeight,
                }),
            })
        }

        return alerts
    }
}
</script>

<style scoped>
.sps {
    display: grid;
    gap: 10px;
    padding-bottom: 14px;
    font-family: var(--ss-font);
}
.sps__note {
    display: flex;
    gap: 8px;
    margin: 0 20px;
    padding: 9px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.sps__icon {
    flex: none;
    margin-top: 2px;
}
.sps__action {
    display: flex;
    justify-content: center;
    padding: 0 20px;
}
.sps > :first-child:not(.sas) {
    margin-top: 14px;
}
</style>
