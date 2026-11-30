<template>
    <div class="hm">
        <div v-if="klipperReadyForGui" class="hm__grid">
            <heightmap-chart-panel class="hm__main" />
            <div class="hm__side">
                <heightmap-current-profile-panel />
                <heightmap-profiles-panel />
            </div>
        </div>
        <div v-else class="hm__locked" role="status">
            <ss-icon :icon="icons.Lock" :size="16" />
            <span>{{ $t('Heightmap.ErrorKlipperNotReady') }}</span>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The heightmap page (Mainsail PageHeightmap): the 3D mesh with its view
 * options, the current mesh's range and stats, and the saved profiles.
 * Like the prototype, the side column sits beside the mesh once there is
 * room (900 px), otherwise below it.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Lock } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import HeightmapChartPanel from '@/components/panels/Heightmap/HeightmapChartPanel.vue'
import HeightmapCurrentProfilePanel from '@/components/panels/Heightmap/HeightmapCurrentProfilePanel.vue'
import HeightmapProfilesPanel from '@/components/panels/Heightmap/HeightmapProfilesPanel.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { HeightmapChartPanel, HeightmapCurrentProfilePanel, HeightmapProfilesPanel, SsIcon } })
export default class PageHeightmap extends Mixins(BaseMixin) {
    icons = { Lock }
}
</script>

<style scoped>
.hm {
    container-type: inline-size;
}
.hm__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
}
.hm__side {
    display: grid;
    gap: 12px;
    align-content: start;
    min-width: 0;
}
.hm__grid > :deep(*),
.hm__side > :deep(*) {
    margin-bottom: 0 !important;
}
@container (min-width: 900px) {
    .hm__grid {
        grid-template-columns: minmax(0, 1fr) 300px;
        align-items: start;
    }
}
.hm__locked {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 500px;
    margin: 24px auto 0;
    padding: 12px 14px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font: 13px var(--ss-font);
}
</style>
