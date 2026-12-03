<template>
    <ul class="g-temps" :class="{ 'g-temps--compact': compact }">
        <li v-for="temp in rows" :key="temp.key" class="g-temp" :class="`g-temp--${temp.key}`">
            <span class="g-temp__label">
                <ss-icon :icon="temp.icon" :size="compact ? 16 : 18" />
                {{ temp.label }}
            </span>
            <span class="g-temp__now">
                <ss-roll :value="temp.current" />
            </span>
            <span v-if="temp.target" class="g-temp__target">
                <ss-icon :icon="icons.Target" :size="13" />
                {{ temp.target }}
            </span>
        </li>
    </ul>
</template>

<script lang="ts">
/**
 * Extruder, bed and chamber temperatures in large type. The target shows
 * only for heaters that are on; a chamber sensor has none.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ArrowDownToDot, Box, Heater, Target } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsRoll from '@/components/ss/SsRoll.vue'
import { GlanceTemp, glanceTemps } from '@/components/glance/glance'

interface TempRow {
    key: GlanceTemp['key']
    label: string
    icon: SsIconSource
    current: string
    target: string
}

const ICONS: Record<GlanceTemp['key'], SsIconSource> = { extruder: ArrowDownToDot, bed: Heater, chamber: Box }

@Component({ components: { SsIcon, SsRoll } })
export default class GlanceTemps extends Mixins(BaseMixin) {
    icons = { Target }

    get compact(): boolean {
        return this.rows.length > 2 && this.isMobile
    }

    get rows(): TempRow[] {
        return glanceTemps(this.$store.state.printer ?? {}).map((t) => ({
            key: t.key,
            label: this.$t(`Ss.Glance.Temp.${t.key}`) as string,
            icon: ICONS[t.key],
            current: t.temperature === null ? '--' : `${t.temperature.toFixed(0)}°`,
            target: t.target ? `${t.target.toFixed(0)}°` : '',
        }))
    }
}
</script>

<style scoped>
.g-temps {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: clamp(8px, 1.6vmin, 20px);
    margin: 0;
    padding: 0;
    list-style: none;
}
.g-temp {
    --g-temp-color: var(--ss-heat-hotend);
    display: grid;
    align-content: start;
    gap: 4px;
    min-width: 0;
    padding: clamp(10px, 1.8vmin, 18px) clamp(12px, 2.2vmin, 22px);
    border-radius: var(--ss-r-card);
    background: var(--ss-ink-1);
}
.g-temp--bed {
    --g-temp-color: var(--ss-heat-bed);
}
.g-temp--chamber {
    --g-temp-color: var(--ss-heat-chamber);
}
.g-temp__label {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow: hidden;
    color: var(--ss-text);
    font-size: clamp(12px, 1.9vmin, 17px);
    font-weight: 500;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.g-temp__label :deep(.ss-icon) {
    color: var(--g-temp-color);
}
.g-temp__now {
    color: var(--ss-text-strong);
    font-size: clamp(26px, 5.4vmin, 56px);
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.02em;
}
.g-temp__target {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--ss-text);
    font-size: clamp(12px, 1.9vmin, 17px);
    font-variant-numeric: tabular-nums;
}
.g-temp__target :deep(.ss-icon) {
    color: var(--ss-icon-faint);
}
.g-temps--compact .g-temp {
    padding: 10px 12px;
}
.g-temps--compact .g-temp__now {
    font-size: 26px;
}
</style>
