<template>
    <div class="hpr" :data-active="is_active ? '' : null">
        <button
            type="button"
            class="hpr__name"
            :title="is_active ? $t('Heightmap.RenameBedMeshProfile') : $t('Ss.Heightmap.LoadProfile', { name })"
            @click="clickOnName">
            {{ name }}
        </button>
        <ss-tooltip>
            <template #activator="{ on, attrs }">
                <small class="hpr__range" tabindex="0" v-bind="attrs" v-on="on">{{ variance }} mm</small>
            </template>
            max: {{ max }}
            <br />
            min: {{ min }}
        </ss-tooltip>
        <ss-button v-if="!is_active" size="sm" :icon="icons.Upload" :loading="isLoadingLoad" @click="loadProfile">
            {{ $t('Ss.Heightmap.Load') }}
        </ss-button>
        <ss-button
            v-else
            size="sm"
            variant="ghost"
            icon-only
            :icon="icons.Pencil"
            :label="$t('Heightmap.RenameBedMeshProfile')"
            :loading="isLoadingLoad"
            @click="showRename = true" />
        <ss-button
            size="sm"
            variant="ghost"
            icon-only
            :icon="icons.Trash2"
            :label="$t('Heightmap.DeleteBedMeshProfile')"
            :loading="isLoadingRemove"
            @click="showRemove = true" />
        <ss-confirm-dialog
            v-model="showRemove"
            :title="$t('Heightmap.BedMeshRemove')"
            :text="$t('Heightmap.DoYouReallyWantToDelete', { name })"
            :action-label="$t('Buttons.Delete')"
            :cancel-label="$t('Buttons.Cancel')"
            :action-icon="icons.Trash2"
            danger
            @action="removeProfile" />
        <heightmap-rename-profile-dialog v-model="showRename" :name="name" />
    </div>
</template>

<script lang="ts">
/**
 * One saved profile (Mainsail HeightmapProfilesPanelRow): its range (max
 * and min on hover), load, or rename when it is the loaded one, and delete
 * after a confirmation. Clicking the name loads it, or renames the loaded
 * one. Same commands and loading keys as upstream.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Pencil, Trash2, Upload } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { PrinterStateBedMeshProfile } from '@/store/printer/types'
import HeightmapRenameProfileDialog from '@/components/dialogs/HeightmapRenameProfileDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { flatten } from '@/components/panels/Heightmap/heightmapHelpers'

@Component({ components: { HeightmapRenameProfileDialog, SsButton, SsConfirmDialog, SsTooltip } })
export default class HeightmapProfilesPanelRow extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Object, required: true }) declare readonly profile: PrinterStateBedMeshProfile

    icons = { Pencil, Trash2, Upload }

    showRemove = false
    showRename = false

    get points(): number[] {
        return flatten(this.profile.points ?? [])
    }

    get min(): number {
        return Math.round(Math.min(...this.points) * 1000) / 1000
    }

    get max(): number {
        return Math.round(Math.max(...this.points) * 1000) / 1000
    }

    get variance(): string {
        return Math.abs(this.min - this.max).toFixed(3)
    }

    get is_active(): boolean {
        const currentProfile = this.$store.state.printer.bed_mesh?.profile_name ?? ''
        return currentProfile === this.name
    }

    get loadingNameLoad(): string {
        return `bedMeshLoad_${this.name}`
    }

    get loadingNameRemove(): string {
        return `bedMeshRemove_${this.name}`
    }

    get isLoadingLoad(): boolean {
        return this.loadings.includes(this.loadingNameLoad)
    }

    get isLoadingRemove(): boolean {
        return this.loadings.includes(this.loadingNameRemove)
    }

    clickOnName(): void {
        if (this.is_active) {
            this.showRename = true
            return
        }
        this.loadProfile()
    }

    loadProfile(): void {
        const gcode = `BED_MESH_PROFILE LOAD="${this.name}"`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: this.loadingNameLoad })
    }

    removeProfile(): void {
        const gcode = `BED_MESH_PROFILE REMOVE="${this.name}"`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: this.loadingNameRemove })
    }
}
</script>

<style scoped>
.hpr {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    border-bottom: 1px solid var(--ss-line-faint);
    font-family: var(--ss-font);
}
.hpr:last-child {
    border-bottom: 0;
}
.hpr__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 500 13px var(--ss-font);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
}
.hpr[data-active] .hpr__name {
    color: var(--ss-accent-text);
    font-weight: 600;
}
.hpr__name:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
    border-radius: 3px;
}
.hpr__range {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
</style>
