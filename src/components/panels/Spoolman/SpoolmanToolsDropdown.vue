<template>
    <span>
        <ss-popover :width="260" align="end" :label="$t('Panels.SpoolmanPanel.ChangeSpool')">
            <template #activator="{ on, attrs, open }">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.ArrowUpDown"
                    :label="$t('Panels.SpoolmanPanel.ChangeSpool')"
                    :active="open"
                    v-bind="attrs"
                    v-on="on" />
            </template>
            <template #default="{ close }">
                <div class="std" role="menu">
                    <button type="button" role="menuitem" class="std__item" @click="choose(null, close)">
                        <ss-icon :icon="icons.ArrowUpDown" :size="16" class="std__icon" />
                        <span class="std__label">{{ $t('Panels.SpoolmanPanel.ActiveSpool') }}</span>
                    </button>
                    <div class="std__sep" role="separator" />
                    <spoolman-tools-dropdown-item
                        v-for="tool in tools"
                        :key="tool"
                        :object-name="tool"
                        @select="choose($event, close)" />
                </div>
            </template>
        </ss-popover>
        <spoolman-change-spool-dialog v-model="showChangeSpoolDialog" :tool="dialogTool" />
    </span>
</template>

<script lang="ts">
/**
 * The spool picker for printers whose tool macros carry a spool id (Mainsail
 * SpoolmanToolsDropdown): the active spool, then each tool with its spool.
 * Choosing one opens the spool list for it.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ArrowUpDown } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SpoolmanChangeSpoolDialog from '@/components/dialogs/SpoolmanChangeSpoolDialog.vue'
import SpoolmanToolsDropdownItem from '@/components/panels/Spoolman/SpoolmanToolsDropdownItem.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'

@Component({ components: { SpoolmanChangeSpoolDialog, SpoolmanToolsDropdownItem, SsButton, SsIcon, SsPopover } })
export default class SpoolmanToolsDropdown extends Mixins(BaseMixin) {
    @Prop({ required: false, default: () => [] }) declare readonly tools: string[]

    icons = { ArrowUpDown }

    showChangeSpoolDialog = false
    /** The tool the dialog picks a spool for; null for the active spool. */
    dialogTool: string | null = null

    choose(tool: string | null, close: () => void): void {
        this.dialogTool = tool
        close()
        this.showChangeSpoolDialog = true
    }
}
</script>

<style scoped>
.std {
    display: grid;
    padding: 6px;
    font-family: var(--ss-font);
}
.std__sep {
    height: 1px;
    margin: 4px 6px;
    background: var(--ss-line-faint);
}
.std__item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 36px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-text-strong);
    font: 500 13px var(--ss-font);
    text-align: left;
    cursor: pointer;
}
@media (hover: hover) {
    .std__item:hover {
        background: var(--ss-ink-2);
    }
}
.std__item:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.std__icon {
    color: var(--ss-icon);
}
@media (pointer: coarse) {
    .std__item {
        min-height: 44px;
    }
}
</style>
