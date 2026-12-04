<template>
    <div class="machine">
        <div class="machine__col">
            <config-files-panel />
        </div>
        <div class="machine__col">
            <klippy-state-panel />
            <system-panel />
            <update-panel />
            <firmware-panel />
            <div class="machine__pair" :class="{ 'machine__pair--single': klipperState !== 'ready' }">
                <endstop-panel v-if="klipperState === 'ready'" />
                <logfiles-panel />
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The Machine page (Mainsail PageMachine): config files on the left; Klipper
 * state, system load, update manager, firmware updates (with the aldis agent),
 * endstops and log files on the right
 * (one column below 960 px). Endstops only while Klipper is ready.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ConfigFilesPanel from '@/components/panels/Machine/ConfigFilesPanel.vue'
import EndstopPanel from '@/components/panels/Machine/EndstopPanel.vue'
import FirmwarePanel from '@/components/panels/Machine/FirmwarePanel.vue'
import KlippyStatePanel from '@/components/panels/KlippyStatePanel.vue'
import LogfilesPanel from '@/components/panels/Machine/LogfilesPanel.vue'
import SystemPanel from '@/components/panels/Machine/SystemPanel.vue'
import UpdatePanel from '@/components/panels/Machine/UpdatePanel.vue'

@Component({
    components: {
        ConfigFilesPanel,
        EndstopPanel,
        FirmwarePanel,
        KlippyStatePanel,
        LogfilesPanel,
        SystemPanel,
        UpdatePanel,
    },
})
export default class PageMachine extends Mixins(BaseMixin) {}
</script>

<style scoped>
.machine {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
.machine__col {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
}
.machine__col > :deep(*) {
    margin-bottom: 0 !important;
}
.machine__pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
.machine__pair > :deep(*) {
    margin-bottom: 0 !important;
}
/* Endstops and log files side by side only when the column has room */
@container (min-width: 560px) {
    .machine__pair:not(.machine__pair--single) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
@media (min-width: 960px) {
    .machine {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
