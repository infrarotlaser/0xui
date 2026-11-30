<template>
    <ss-dialog
        :value="value"
        :title="$t('Ss.Files.Columns')"
        :width="380"
        card-class="gcode-files-columns-dialog"
        @input="$emit('input', $event)">
        <p class="gfc__hint">{{ $t('Ss.Files.ColumnsHint') }}</p>
        <draggable
            v-model="configurableHeaders"
            tag="ul"
            handle=".gfc__handle"
            class="gfc"
            ghost-class="gfc__ghost"
            group="gcodeFilesColumnOrder"
            :force-fallback="true">
            <li v-for="header of configurableHeaders" :key="header.value" class="gfc__row">
                <span class="gfc__handle" :aria-label="$t('Ss.Status.DragToReorder')">
                    <ss-icon :icon="icons.GripVertical" :size="16" />
                </span>
                <ss-checkbox :value="header.visible" @input="changeMetadataVisible(header.value, $event)">
                    {{ header.text }}
                </ss-checkbox>
            </li>
        </draggable>
        <template #actions>
            <ss-button variant="primary" @click="$emit('input', false)">{{ $t('Buttons.Close') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Column setup of the file list (the column part of Mainsail's
 * GcodefilesPanelHeaderSettings): drag to reorder
 * (view.gcodefiles.orderMetadataColumns), check to show
 * (gui/setGcodefilesMetadata). Hidden and printed files moved to the panel
 * menu.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { GripVertical } from 'lucide'
import draggable from 'vuedraggable'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { draggable, SsButton, SsCheckbox, SsDialog, SsIcon } })
export default class GcodefilesPanelHeaderSettings extends Mixins(BaseMixin, GcodefilesMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean

    icons = { GripVertical }

    changeMetadataVisible(name: string, value: boolean): void {
        this.$store.dispatch('gui/setGcodefilesMetadata', { name, value })
    }
}
</script>

<style scoped>
.gfc__hint {
    margin: 0 0 10px;
    color: var(--ss-text-faint);
    font: 12px/1.5 var(--ss-font);
}
.gfc {
    display: grid;
    gap: 2px;
    max-height: min(60vh, 480px);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
}
.gfc__row {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 8px 0 2px;
    border-radius: var(--ss-r-md);
    background: var(--ss-surface);
}
.gfc__handle {
    display: grid;
    place-items: center;
    width: 24px;
    color: var(--ss-icon-faint);
    cursor: grab;
    touch-action: none;
}
.gfc__ghost {
    opacity: 0.4;
}
</style>
