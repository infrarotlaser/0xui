<template>
    <div class="tlp">
        <timelapse-status-panel class="tlp__status" />
        <timelapse-files-panel class="tlp__files" />
    </div>
</template>

<script lang="ts">
/**
 * Timelapse page (Mainsail PageTimelapse): files beside the current
 * timelapse on wide screens; on narrow ones the status comes first, like
 * upstream's column order.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TimelapseFilesPanel from '@/components/panels/Timelapse/TimelapseFilesPanel.vue'
import TimelapseStatusPanel from '@/components/panels/Timelapse/TimelapseStatusPanel.vue'

@Component({ components: { TimelapseStatusPanel, TimelapseFilesPanel } })
export default class PageTimelapse extends Mixins(BaseMixin) {}
</script>

<style scoped>
.tlp {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
@media (min-width: 960px) {
    .tlp {
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    }
    .tlp__files {
        grid-row: 1;
        grid-column: 1;
    }
    .tlp__status {
        grid-row: 1;
        grid-column: 2;
    }
}
</style>
