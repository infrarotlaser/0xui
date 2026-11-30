<script lang="ts">
/**
 * Renders a Lucide icon from its node data (`import { Flame } from 'lucide'`).
 * One set, one stroke weight, opaque currentColor, so strokes that meet never
 * paint darker.
 */
import Vue, { CreateElement, VNode } from 'vue'
import { Component, Prop } from 'vue-property-decorator'

export type IconNode = [string, Record<string, string | number>][]

@Component
export default class SsIcon extends Vue {
    @Prop({ type: Array, required: true }) declare readonly icon: IconNode
    @Prop({ type: Number, default: 16 }) declare readonly size: number
    @Prop({ type: Number, default: 1.8 }) declare readonly strokeWidth: number
    @Prop({ type: String, default: null }) declare readonly label: string | null

    render(h: CreateElement): VNode {
        return h(
            'svg',
            {
                class: 'ss-icon',
                attrs: {
                    xmlns: 'http://www.w3.org/2000/svg',
                    width: this.size,
                    height: this.size,
                    viewBox: '0 0 24 24',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-width': this.strokeWidth,
                    'stroke-linecap': 'round',
                    'stroke-linejoin': 'round',
                    role: this.label ? 'img' : null,
                    'aria-label': this.label,
                    'aria-hidden': this.label ? null : 'true',
                    focusable: 'false',
                },
            },
            this.icon.map(([tag, attrs]) => h(tag, { attrs }))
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
