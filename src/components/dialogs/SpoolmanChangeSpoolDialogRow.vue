<template>
    <tr class="scr" tabindex="0" @click="setSpoolRow" @keydown.enter.self="setSpoolRow">
        <td class="scr__icon">
            <spool-icon
                :color="color"
                :multi-color-hexes="multi_color_hexes"
                :multi-color-direction="multi_color_direction" />
        </td>
        <td class="scr__main">
            <span class="scr__over">#{{ id }} · {{ vendor }}</span>
            <span class="scr__name">{{ name }}</span>
            <span class="scr__narrow">{{ material }} · {{ last_used }}</span>
            <span v-if="location" class="scr__extra">{{ $t('Panels.SpoolmanPanel.Location') }}: {{ location }}</span>
            <span v-if="spool.comment" class="scr__extra scr__comment">{{ spool.comment }}</span>
            <ss-badge v-if="spoolLoaded" tone="accent" class="scr__badge">
                {{ $t('Panels.AfcPanel.LoadedInLane', { lane: spoolLoaded.lane.toUpperCase() }) }}
            </ss-badge>
        </td>
        <td class="scr__material scd-wide">{{ material }}</td>
        <td class="scr__used scd-wide">{{ last_used }}</td>
        <td class="scr__weight">
            <strong>{{ remaining_weight_format }}</strong>
            <small>/ {{ total_weight_format }}</small>
        </td>
    </tr>
</template>

<script lang="ts">
/**
 * One spool in the spool list (Mainsail SpoolmanChangeSpoolDialogRow): its
 * color, id and vendor, filament name, location, comment and the AFC lane it
 * is loaded in, the material, when it was last used and the weight left.
 * Clicking (or Enter) chooses it (`set-spool`). In a narrow dialog the
 * material and last use move under the name.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { lastUsed, paddedId, totalWeightText } from '@/components/panels/Spoolman/spoolmanHelpers'
import SpoolIcon from '@/components/ui/SpoolIcon.vue'
import SsBadge from '@/components/ss/SsBadge.vue'

@Component({ components: { SpoolIcon, SsBadge } })
export default class SpoolmanChangeSpoolDialogRow extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ required: true }) declare readonly spool: ServerSpoolmanStateSpool
    @Prop({ required: false }) declare readonly max_id_digits: number

    get color() {
        const color = this.spool.filament?.color_hex ?? '000'

        return `#${color}`
    }

    get multi_color_hexes() {
        return this.spool.filament?.multi_color_hexes
    }

    get multi_color_direction() {
        return this.spool.filament?.multi_color_direction
    }

    get id() {
        // add leading zeros depending on max_id digit count
        return paddedId(this.spool.id, this.max_id_digits ?? 0)
    }

    get vendor() {
        return this.spool.filament?.vendor?.name ?? this.$t('Ss.Spoolman.Unknown')
    }

    get name() {
        return this.spool.filament?.name ?? this.$t('Ss.Spoolman.Unknown')
    }

    get location() {
        return this.spool.location
    }

    get material() {
        return this.spool.filament?.material ?? '--'
    }

    get remaining_weight() {
        return this.spool.remaining_weight ?? 0
    }

    get total_weight() {
        return this.spool.filament?.weight ?? 0
    }

    get remaining_weight_format() {
        return `${this.remaining_weight.toFixed(0)}g`
    }

    get total_weight_format() {
        return totalWeightText(this.total_weight)
    }

    get last_used() {
        const used = lastUsed(this.spool.last_used)
        if ('date' in used) return used.date.toLocaleDateString()
        if (used.key === 'DaysAgo') return this.$t('Panels.SpoolmanPanel.DaysAgo', { days: used.days })

        return this.$t(`Panels.SpoolmanPanel.${used.key}`)
    }

    get spoolLoaded() {
        const spools = this.afcLoadedSpools ?? []
        if (!spools.length) return false

        return spools.find((s) => s.spoolId === this.spool.id)
    }

    setSpoolRow() {
        this.$emit('set-spool', this.spool)
    }
}
</script>

<style scoped>
.scr {
    cursor: pointer;
}
.scr:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.scr__icon {
    width: 56px;
    padding-top: 8px !important;
    padding-bottom: 8px !important;
}
.scr__icon :deep(svg) {
    display: block;
    width: 40px;
    height: 40px;
}
.scr__main {
    padding-top: 8px !important;
    padding-bottom: 8px !important;
}
.scr__main > span:not(.ss-badge) {
    display: block;
}
.scr__over {
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}
.scr__name {
    margin-top: 1px;
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
}
.scr__extra {
    margin-top: 2px;
    color: var(--ss-text);
    font-size: 12px;
}
.scr__comment {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}
.scr__narrow {
    display: none !important;
    margin-top: 2px;
    color: var(--ss-text);
    font-size: 12px;
}
.scr__badge {
    margin-top: 6px;
}
.scr__material {
    text-align: center;
    white-space: nowrap;
}
.scr__used {
    color: var(--ss-text);
    text-align: right;
    white-space: nowrap;
}
.scr__weight {
    text-align: right;
    white-space: nowrap;
}
.scr__weight small {
    margin-left: 4px;
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
@container (max-width: 559px) {
    .scr__narrow {
        display: block !important;
    }
}
</style>
