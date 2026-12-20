<template>
    <ul class="xol" :aria-label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')">
        <li
            v-for="object in printing_objects"
            :key="object.name"
            class="xol__row"
            :data-hover="hoverName === object.name ? '' : null"
            :data-excluded="excluded_objects.includes(object.name) ? '' : null"
            @click="$emit('update:hoverName', object.name)"
            @mouseover="$emit('update:hoverName', object.name)"
            @mouseleave="$emit('update:hoverName', '')">
            <span v-if="current_object === object.name" class="xol__current" :title="$t('Ss.Status.CurrentObject')">
                <ss-icon :icon="icons.Crosshair" :size="14" />
            </span>
            <span class="xol__name">{{ object.name }}</span>
            <ss-badge v-if="excluded_objects.includes(object.name)">
                {{ $t('Panels.StatusPanel.ExcludeObject.Excluded') }}
            </ss-badge>
            <ss-button
                v-else
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.SquareX"
                :label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')"
                @click.stop="$emit('exclude', object.name)" />
        </li>
    </ul>
</template>

<script lang="ts">
/**
 * Objects of the current print with their state (Mainsail
 * StatusPanelObjectsDialogList). Hover or tap highlights an object on the
 * map; the button asks to exclude it.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Crosshair, SquareX } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsBadge, SsButton, SsIcon } })
export default class StatusPanelObjectsDialogList extends Mixins(BaseMixin) {
    @Prop({ required: false, default: '' }) declare readonly hoverName: string

    icons = { Crosshair, SquareX }

    get printing_objects(): { name: string }[] {
        return this.$store.state.printer.exclude_object?.objects ?? []
    }

    get current_object(): string | null {
        return this.$store.state.printer.exclude_object?.current_object ?? null
    }

    get excluded_objects(): string[] {
        return this.$store.state.printer.exclude_object?.excluded_objects ?? []
    }
}
</script>

<style scoped>
.xol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    max-height: min(60vh, 460px);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    font-family: var(--ss-font);
}
.xol__row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 4px 6px 4px 12px;
    border-radius: var(--ss-r-md);
    color: var(--ss-text);
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.xol__row[data-hover] {
    background: var(--ss-accent-soft);
    color: var(--ss-text-strong);
}
.xol__row[data-excluded] .xol__name {
    color: var(--ss-text-faint);
    text-decoration: line-through;
}
.xol__current {
    display: grid;
    color: var(--ss-accent-text);
}
.xol__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font: 12.5px var(--ss-mono);
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
