<template>
    <div ref="wrap" class="xom">
        <svg
            class="xom__svg"
            xmlns="http://www.w3.org/2000/svg"
            :viewBox="viewBox"
            role="img"
            :aria-label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')">
            <defs>
                <marker id="xom-arrow" markerWidth="5" markerHeight="4" refX="2" refY="2" orient="auto">
                    <polygon points="0 0, 5 2, 0 4" class="xom__axis-fill" />
                </marker>
            </defs>
            <g class="xom__grid">
                <line
                    v-for="x in xStripes"
                    :key="'x' + x"
                    :x1="x"
                    :x2="x"
                    :y1="-stepperYmin"
                    :y2="-stepperYmax"
                    vector-effect="non-scaling-stroke" />
                <line
                    v-for="y in yStripes"
                    :key="'y' + y"
                    :x1="stepperXmin"
                    :x2="stepperXmax"
                    :y1="-y"
                    :y2="-y"
                    vector-effect="non-scaling-stroke" />
            </g>
            <line class="xom__axis" :x1="0" :y1="-1" :x2="stepperXmax / 4" :y2="-1" marker-end="url(#xom-arrow)" />
            <line class="xom__axis" :x1="1" :y1="0" :x2="1" :y2="-stepperYmax / 4" marker-end="url(#xom-arrow)" />
            <polygon
                v-for="object in printing_objects_with_polygons"
                :key="object.name"
                class="xom__obj"
                :data-hover="hoverName === object.name ? '' : null"
                :data-current="current_object === object.name ? '' : null"
                :data-excluded="excluded_objects.includes(object.name) ? '' : null"
                :points="object.polygon.map((point) => point[0] + ',' + -point[1]).join(' ')"
                fill-rule="evenodd"
                vector-effect="non-scaling-stroke"
                @mouseover="showTooltip(object.name, $event)"
                @mousemove="moveTooltip"
                @mouseout="hideTooltip"
                @click="$emit('exclude', object.name)" />
        </svg>
        <div v-show="tooltip.text" class="xom__tip" :style="{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }">
            {{ tooltip.text }}
        </div>
    </div>
</template>

<script lang="ts">
/**
 * Bed outline with the print's object polygons (Mainsail
 * StatusPanelObjectsDialogMap): largest first so small parts stay clickable,
 * the current object outlined, excluded ones dimmed. Clicking asks to
 * exclude; hovering names the object and highlights it in the list.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

type PolygonPoint = [number, number]

interface ExcludeObjectStateEntry {
    center?: PolygonPoint
    name: string
    polygon?: PolygonPoint[]
}

interface PrintingObject extends ExcludeObjectStateEntry {
    size: number
}

const STRIPES_OFFSET = 50

@Component
export default class StatusPanelObjectsDialogMap extends Mixins(BaseMixin) {
    @Prop({ required: false, default: '' }) declare readonly hoverName: string

    tooltip = { text: '', x: 0, y: 0 }

    get printing_objects(): PrintingObject[] {
        const objects: ExcludeObjectStateEntry[] = this.$store.state.printer.exclude_object?.objects ?? []

        return objects
            .map((object) => {
                // Shoelace formula: twice the polygon's area
                const polygon = object.polygon ?? []
                let total = 0
                for (let i = 0; i < polygon.length; i++) {
                    const a = polygon[i]
                    const b = polygon[(i + 1) % polygon.length]
                    total += a[0] * b[1] - a[1] * b[0]
                }
                return { center: object.center, name: object.name, polygon: object.polygon, size: Math.abs(total) }
            })
            .sort((a, b) => b.size - a.size)
    }

    get printing_objects_with_polygons(): (PrintingObject & { polygon: PolygonPoint[] })[] {
        return this.printing_objects.filter((object): object is PrintingObject & { polygon: PolygonPoint[] } =>
            Array.isArray(object.polygon)
        )
    }

    get current_object(): string | null {
        return this.$store.state.printer.exclude_object?.current_object ?? null
    }

    get excluded_objects(): string[] {
        return this.$store.state.printer.exclude_object?.excluded_objects ?? []
    }

    get toolhead() {
        return this.$store.state.printer.toolhead ?? {}
    }

    get stepperXmin(): number {
        return this.toolhead.axis_minimum?.[0] ?? 0
    }

    get stepperXmax(): number {
        return this.toolhead.axis_maximum?.[0] ?? 200
    }

    get stepperYmin(): number {
        return this.toolhead.axis_minimum?.[1] ?? 0
    }

    get stepperYmax(): number {
        return this.toolhead.axis_maximum?.[1] ?? 200
    }

    /** Y is flipped so the bed's front is at the bottom. Upstream sized it |min|+|max|, wrong for a positive min. */
    get viewBox(): string {
        const width = this.stepperXmax - this.stepperXmin
        const height = this.stepperYmax - this.stepperYmin
        return `${this.stepperXmin} ${-this.stepperYmax} ${width} ${height}`
    }

    get xStripes(): number[] {
        return this.stripes(this.stepperXmin, this.stepperXmax)
    }

    get yStripes(): number[] {
        return this.stripes(this.stepperYmin, this.stepperYmax)
    }

    stripes(min: number, max: number): number[] {
        const output = []
        const first = Math.floor(min / STRIPES_OFFSET) * STRIPES_OFFSET
        const last = Math.floor(max / STRIPES_OFFSET) * STRIPES_OFFSET
        for (let i = first; i <= last; i += STRIPES_OFFSET) output.push(i)
        return output
    }

    showTooltip(name: string, event: MouseEvent): void {
        this.tooltip.text = name
        this.moveTooltip(event)
        this.$emit('update:hoverName', name)
    }

    moveTooltip(event: MouseEvent): void {
        const box = (this.$refs.wrap as HTMLElement).getBoundingClientRect()
        this.tooltip.x = event.clientX - box.left
        this.tooltip.y = event.clientY - box.top
    }

    hideTooltip(): void {
        this.tooltip.text = ''
        this.$emit('update:hoverName', '')
    }
}
</script>

<style scoped>
.xom {
    position: relative;
}
.xom__svg {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.xom__grid line {
    stroke: var(--ss-line);
    stroke-width: 1;
}
.xom__axis {
    stroke: var(--ss-icon-faint);
    stroke-width: 2;
}
.xom__axis-fill {
    fill: var(--ss-icon-faint);
}
.xom__obj {
    cursor: pointer;
    fill: var(--ss-text);
    fill-opacity: 0.5;
    stroke: var(--ss-text);
    stroke-opacity: 0.8;
    stroke-width: 1.5;
    transition:
        fill 0.15s ease,
        fill-opacity 0.15s ease,
        stroke 0.15s ease;
}
.xom__obj[data-excluded] {
    fill-opacity: 0.08;
    stroke-dasharray: 4 3;
    stroke-opacity: 0.35;
}
.xom__obj[data-current] {
    stroke: var(--ss-accent);
    stroke-opacity: 1;
    stroke-width: 2.5;
}
.xom__obj[data-hover] {
    fill: var(--ss-accent);
    fill-opacity: 0.85;
    stroke: var(--ss-accent);
    stroke-opacity: 1;
}
.xom__tip {
    position: absolute;
    z-index: 1;
    padding: 4px 8px;
    border-radius: var(--ss-r-sm);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-float);
    color: var(--ss-text-strong);
    font: 12px var(--ss-mono);
    white-space: nowrap;
    pointer-events: none;
    transform: translate(-50%, calc(-100% - 12px));
}
</style>
