<template>
    <button type="button" role="menuitem" class="stdi" @click="$emit('select', name)">
        <span class="stdi__dot" :style="dotStyle" aria-hidden="true" />
        <span class="stdi__name">{{ name }}</span>
        <span v-if="spoolId === null" class="stdi__spool stdi__spool--none">
            {{ $t('Panels.SpoolmanPanel.NoSpool') }}
        </span>
        <span v-else class="stdi__spool">{{ spool?.filament?.name ?? '--' }}</span>
    </button>
</template>

<script lang="ts">
/** One tool in the spool picker (Mainsail SpoolmanToolsDropdownItem): its spool's color and filament; emits `select` with the tool. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'

@Component
export default class SpoolmanToolsDropdownItem extends Mixins(BaseMixin) {
    @Prop({ required: false, default: '' }) declare readonly objectName: string

    get name() {
        return (this.objectName.split(' ')[1] ?? 'Unknown').toUpperCase()
    }

    get color() {
        return this.spool?.filament?.color_hex ?? '000000'
    }

    get dotStyle() {
        return {
            'background-color': '#' + this.color,
        }
    }

    get spoolId() {
        const object = this.$store.state.printer[this.objectName] ?? {}

        return object.spool_id ?? null
    }

    get spool() {
        return this.spools.find((spool) => spool.id === this.spoolId) ?? null
    }

    get spools(): ServerSpoolmanStateSpool[] {
        return this.$store.state.server.spoolman.spools ?? []
    }
}
</script>

<style scoped>
.stdi {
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
    .stdi:hover {
        background: var(--ss-ink-2);
    }
}
.stdi:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.stdi__dot {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--ss-ink-5);
}
.stdi__name {
    flex: none;
    font-weight: 600;
}
.stdi__spool {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--ss-text);
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.stdi__spool--none {
    color: var(--ss-text-faint);
    font-style: italic;
}
@media (pointer: coarse) {
    .stdi {
        min-height: 44px;
    }
}
</style>
