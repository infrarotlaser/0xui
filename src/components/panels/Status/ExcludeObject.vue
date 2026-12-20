<template>
    <div v-if="['printing', 'paused'].includes(printer_state) && printing_objects.length" class="xo">
        <ss-icon :icon="icons.Crosshair" :size="15" class="xo__icon" />
        <span class="xo__name" :title="current_object">{{ current_object !== null ? current_object : '--' }}</span>
        <ss-button
            v-if="current_object !== null"
            variant="ghost"
            size="sm"
            icon-only
            :icon="icons.SquareX"
            :label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')"
            @click="openCancelObjectDialog(current_object)" />

        <ss-confirm-dialog
            v-model="boolShowExcludeObjectDialog"
            :title="$t('Panels.StatusPanel.ExcludeObject.ExcludeObjectHeadline')"
            :text="$t('Panels.StatusPanel.ExcludeObject.ExcludeObjectText', { name: excludeObjectDialogName })"
            :action-label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')"
            :action-icon="icons.SquareX"
            @action="cancelObject" />
        <status-panel-exclude-object-dialog
            :show-dialog="showDialog"
            @update:showDialog="$emit('update:showDialog', $event)"
            @exclude="openCancelObjectDialog" />
    </div>
</template>

<script lang="ts">
/**
 * The object being printed, with a button to exclude it, and the exclude
 * object dialog (Mainsail StatusPanelExcludeObject). Excluding asks first and
 * sends `EXCLUDE_OBJECT NAME=…`.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Crosshair, SquareX } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import StatusPanelExcludeObjectDialog from '@/components/panels/Status/ExcludeObjectDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsButton, SsConfirmDialog, SsIcon, StatusPanelExcludeObjectDialog } })
export default class StatusPanelExcludeObject extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly showDialog: boolean

    icons = { Crosshair, SquareX }

    boolShowExcludeObjectDialog = false
    excludeObjectDialogName = ''

    get printing_objects(): { name: string }[] {
        return this.$store.state.printer.exclude_object?.objects ?? []
    }

    get current_object(): string | null {
        return this.$store.state.printer.exclude_object?.current_object ?? null
    }

    openCancelObjectDialog(objectName: string): void {
        this.excludeObjectDialogName = objectName
        this.boolShowExcludeObjectDialog = true
    }

    cancelObject(): void {
        this.$socket.emit('printer.gcode.script', { script: 'EXCLUDE_OBJECT NAME=' + this.excludeObjectDialogName })
    }
}
</script>

<style scoped>
.xo {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
}
.xo__icon {
    flex: none;
    color: var(--ss-icon);
}
.xo__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-family: var(--ss-mono);
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
