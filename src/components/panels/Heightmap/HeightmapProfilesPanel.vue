<template>
    <ss-panel :title="$t('Heightmap.Profiles')" card-class="heightmap-profiles-panel" :icon="icons.Layers" collapsible>
        <div v-if="Object.keys(profiles).length" class="hpp">
            <heightmap-profiles-panel-row
                v-for="(profile, name) in profiles"
                :key="`profile_${name}`"
                :profile="profile"
                :name="name" />
        </div>
        <p v-else class="hpp__empty">{{ $t('Heightmap.NoProfile') }}</p>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Saved bed mesh profiles (Mainsail HeightmapProfilesPanel).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Layers } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import HeightmapProfilesPanelRow from '@/components/panels/Heightmap/HeightmapProfilesPanelRow.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { HeightmapProfilesPanelRow, SsPanel } })
export default class HeightmapProfilesPanel extends Mixins(BaseMixin) {
    icons = { Layers }

    get profiles() {
        return this.$store.state.printer.bed_mesh?.profiles ?? {}
    }
}
</script>

<style scoped>
.hpp {
    display: grid;
    /* a long profile name ellipsizes instead of pushing the buttons out */
    grid-template-columns: minmax(0, 1fr);
    padding: 0 12px 10px 16px;
}
.hpp__empty {
    margin: 0;
    padding: 6px 16px 18px;
    color: var(--ss-text-faint);
    font: 13px var(--ss-font);
}
</style>
