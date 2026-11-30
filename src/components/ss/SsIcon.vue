<script lang="ts">
/**
 * Renders a Lucide icon from its node data (`import { Flame } from 'lucide'`).
 * One set, one stroke weight, opaque currentColor, so strokes that meet never
 * paint darker.
 *
 * Also accepts a filled SVG path string (an @mdi/js value, or the `icon`
 * of a custom .theme/navi.json link) for the places Lucide has no match.
 */
import Vue, { CreateElement, VNode } from 'vue'
import { Component, Prop } from 'vue-property-decorator'

export type IconNode = [string, Record<string, string | number>][]
export type SsIconSource = IconNode | string

@Component
export default class SsIcon extends Vue {
    @Prop({ type: [Array, String], required: true }) declare readonly icon: SsIconSource
    @Prop({ type: Number, default: 16 }) declare readonly size: number
    @Prop({ type: Number, default: 1.8 }) declare readonly strokeWidth: number
    @Prop({ type: String, default: null }) declare readonly label: string | null

    render(h: CreateElement): VNode {
        const filled = typeof this.icon === 'string'
        const children = filled
            ? [h('path', { attrs: { d: this.icon } })]
            : (this.icon as IconNode).map(([tag, attrs]) => h(tag, { attrs }))

        return h(
            'svg',
            {
                class: 'ss-icon',
                attrs: {
                    xmlns: 'http://www.w3.org/2000/svg',
                    width: this.size,
                    height: this.size,
                    viewBox: '0 0 24 24',
                    fill: filled ? 'currentColor' : 'none',
                    stroke: filled ? null : 'currentColor',
                    'stroke-width': filled ? null : this.strokeWidth,
                    'stroke-linecap': filled ? null : 'round',
                    'stroke-linejoin': filled ? null : 'round',
                    role: this.label ? 'img' : null,
                    'aria-label': this.label,
                    'aria-hidden': this.label ? null : 'true',
                    focusable: 'false',
                },
            },
            children
        )
    }
}
</script>

<style scoped>
.ss-icon {
    display: block;
    flex: none;
}
</style>
