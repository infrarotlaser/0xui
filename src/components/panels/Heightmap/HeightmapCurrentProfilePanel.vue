<template>
    <ss-panel
        v-if="is_active"
        :title="$t('Heightmap.CurrentMesh.Headline')"
        card-class="heightmap-current-mesh-panel"
        :icon="icons.Info"
        collapsible>
        <div class="hcp">
            <div class="hcp__name">
                <span class="hcp__label">{{ $t('Heightmap.CurrentMesh.Name') }}</span>
                <button
                    v-if="!name.startsWith('adaptive-')"
                    type="button"
                    class="hcp__rename"
                    :title="$t('Heightmap.RenameBedMeshProfile')"
                    @click="showRename = true">
                    <span>{{ name }}</span>
                    <ss-icon :icon="icons.Pencil" :size="13" />
                </button>
                <strong v-else class="hcp__value">{{ name }}</strong>
            </div>
            <div class="hcp__range">
                <span class="hcp__label">{{ $t('Heightmap.CurrentMesh.Range') }}</span>
                <span class="hcp__big">
                    <span class="hcp__bignum">{{ variance }}</span>
                    <span class="hcp__unit">mm</span>
                </span>
            </div>
            <div class="hcp__stats">
                <div v-if="extremes" class="hcp__stat">
                    <span class="hcp__label">{{ $t('Heightmap.CurrentMesh.Max') }}</span>
                    <b>{{ extremes.max.value.toFixed(3) }}</b>
                    <small>[{{ extremes.max.x.toFixed(1) }}, {{ extremes.max.y.toFixed(1) }}]</small>
                </div>
                <div v-if="extremes" class="hcp__stat">
                    <span class="hcp__label">{{ $t('Heightmap.CurrentMesh.Min') }}</span>
                    <b>{{ extremes.min.value.toFixed(3) }}</b>
                    <small>[{{ extremes.min.x.toFixed(1) }}, {{ extremes.min.y.toFixed(1) }}]</small>
                </div>
                <div class="hcp__stat">
                    <span class="hcp__label">{{ $t('Heightmap.CurrentMesh.Size') }}</span>
                    <b>{{ x_count }} × {{ y_count }}</b>
                </div>
            </div>
        </div>
        <heightmap-rename-profile-dialog v-model="showRename" :name="name" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * The loaded mesh (Mainsail HeightmapCurrentProfilePanel): name (renamable
 * unless adaptive), range, the highest and lowest point with their bed
 * position, and the probe grid size. Positions use a safe step size, so a
 * single-row or single-column mesh no longer divides by zero.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Info, Pencil } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import BedmeshMixin from '@/components/mixins/bedmesh'
import HeightmapRenameProfileDialog from '@/components/dialogs/HeightmapRenameProfileDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { MeshExtreme, meshExtremes } from '@/components/panels/Heightmap/heightmapHelpers'

@Component({ components: { HeightmapRenameProfileDialog, SsIcon, SsPanel } })
export default class HeightmapCurrentProfilePanel extends Mixins(BaseMixin, BedmeshMixin) {
    icons = { Info, Pencil }

    showRename = false

    get x_count(): number {
        return this.bed_mesh.probed_matrix?.[0]?.length ?? 0
    }

    get y_count(): number {
        return this.bed_mesh.probed_matrix?.length ?? 0
    }

    get extremes(): { max: MeshExtreme; min: MeshExtreme } | null {
        return meshExtremes(this.probed_matrix, this.mesh_min, this.mesh_max)
    }
}
</script>

<style scoped>
.hcp {
    display: grid;
    gap: 14px;
    padding: 2px 16px 16px;
    font-family: var(--ss-font);
}
.hcp__label {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 500;
}
.hcp__name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
}
.hcp__rename {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 2px 4px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-accent-text);
    font: 600 13px var(--ss-font);
    cursor: pointer;
}
.hcp__rename span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.hcp__rename :deep(.ss-icon) {
    flex: none;
    opacity: 0;
    transition: opacity 0.15s ease;
}
.hcp__rename:hover :deep(.ss-icon),
.hcp__rename:focus-visible :deep(.ss-icon) {
    opacity: 1;
}
@media (pointer: coarse) {
    .hcp__rename :deep(.ss-icon) {
        opacity: 1;
    }
}
.hcp__rename:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.hcp__value {
    min-width: 0;
    color: var(--ss-text-strong);
    font-size: 13px;
    overflow-wrap: anywhere;
    text-align: right;
}
.hcp__range {
    display: grid;
    gap: 2px;
}
.hcp__big {
    display: flex;
    align-items: baseline;
    gap: 6px;
}
.hcp__bignum {
    color: var(--ss-text-strong);
    font-size: 34px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1.1;
}
.hcp__unit {
    color: var(--ss-text);
    font-size: 14px;
}
.hcp__stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
}
.hcp__stat {
    display: grid;
    gap: 2px;
    min-width: 0;
    padding: 8px 10px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
}
.hcp__stat b {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
}
.hcp__stat small {
    color: var(--ss-text-faint);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    line-height: 1.3;
}
</style>
