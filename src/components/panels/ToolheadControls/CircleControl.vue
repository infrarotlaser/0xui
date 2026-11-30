<template>
    <svg
        class="circle"
        viewBox="0 0 104 82"
        xmlns="http://www.w3.org/2000/svg"
        role="group"
        :aria-label="$t('Panels.ToolheadControlPanel.Headline')">
        <!-- XY rings: smallest step innermost -->
        <g
            v-for="seg in xySegments"
            :key="seg.key"
            class="seg"
            :class="`seg--${seg.ring}`"
            :data-disabled="seg.disabled ? '' : null"
            role="button"
            :tabindex="seg.disabled ? -1 : 0"
            :aria-label="seg.aria"
            :aria-disabled="seg.disabled ? 'true' : null"
            @click="!seg.disabled && doSendMove(seg.gcode, feedrateXY)"
            @keydown.enter.space.prevent="!seg.disabled && doSendMove(seg.gcode, feedrateXY)">
            <path :d="seg.d" />
        </g>
        <text
            v-for="label in xyLabels"
            :key="label.key"
            class="seg-label"
            :data-disabled="xyDisabled ? '' : null"
            :x="label.x"
            :y="label.y">
            {{ label.text }}
        </text>

        <!-- Z column: up above the action button, down below -->
        <g
            v-for="seg in zSegments"
            :key="seg.key"
            class="seg"
            :class="`seg--${seg.ring}`"
            :data-disabled="zDisabled ? '' : null"
            role="button"
            :tabindex="zDisabled ? -1 : 0"
            :aria-label="seg.aria"
            :aria-disabled="zDisabled ? 'true' : null"
            @click="!zDisabled && doSendMove(seg.gcode, feedrateZ)"
            @keydown.enter.space.prevent="!zDisabled && doSendMove(seg.gcode, feedrateZ)">
            <rect :x="Z_X" :y="seg.y" :width="Z_W" :height="Z_SEG" rx="1.6" />
        </g>
        <text
            v-for="seg in zLabels"
            :key="`zl${seg.key}`"
            class="seg-label"
            :data-disabled="zDisabled ? '' : null"
            :x="Z_X + Z_W / 2"
            :y="seg.y + Z_SEG / 2">
            {{ seg.step }}
        </text>

        <!-- Home buttons in the corners (and the center with XY homing) -->
        <g
            v-for="btn in homeButtons"
            :key="btn.key"
            class="home"
            :class="btn.homed ? 'home--done' : 'home--todo'"
            :data-disabled="isPrinting ? '' : null"
            role="button"
            :tabindex="isPrinting ? -1 : 0"
            :aria-label="btn.aria"
            @click="!isPrinting && btn.action()"
            @keydown.enter.space.prevent="!isPrinting && btn.action()">
            <circle :cx="btn.x" :cy="btn.y" :r="btn.r" />
            <g v-if="btn.icon" class="home__icon" :transform="`translate(${btn.x - 3.2} ${btn.y - 3.2}) scale(0.2667)`">
                <component :is="node[0]" v-for="(node, i) in house" :key="i" v-bind="node[1]" />
            </g>
            <text v-else class="home__text" :x="btn.x" :y="btn.y">{{ btn.text }}</text>
        </g>

        <!-- Action button between Z up and Z down -->
        <g
            class="home"
            :class="special.done ? 'home--done' : 'home--todo'"
            :data-disabled="isPrinting ? '' : null"
            role="button"
            :tabindex="isPrinting ? -1 : 0"
            :aria-label="special.aria"
            @click="!isPrinting && special.action()"
            @keydown.enter.space.prevent="!isPrinting && special.action()">
            <circle :cx="Z_X + Z_W / 2" cy="41" r="5.4" />
            <g
                v-if="special.icon"
                class="home__icon"
                :transform="`translate(${Z_X + Z_W / 2 - 3.2} 37.8) scale(0.2667)`">
                <component :is="node[0]" v-for="(node, i) in special.icon" :key="i" v-bind="node[1]" />
            </g>
            <text v-else class="home__text home__text--sm" :x="Z_X + Z_W / 2" y="41">{{ special.text }}</text>
        </g>
    </svg>
</template>

<script lang="ts">
/**
 * The "circle" jog style (Mainsail CircleControl), drawn from the configured
 * steps: up to four XY rings (smallest innermost) and a Z column, homing
 * in the corners (X, Y, Z and all, or XY with all in the center) and the
 * action button (QGL, Z-tilt or motors off) in the Z column. Same commands
 * and reverse settings as upstream; rings without a configured step are not
 * drawn (upstream sent "X+undefined").
 */
import { Component, Mixins } from 'vue-property-decorator'
import { House, PowerOff } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import type { IconNode } from '@/components/ss/SsIcon.vue'

const CX = 41
const CY = 41
const RADII = [8.5, 16, 23.5, 31, 38.5]
const RINGS = ['inner', 'inner-mid', 'outer-mid', 'outer']

interface Segment {
    key: string
    ring: string
    d: string
    gcode: string
    aria: string
    disabled: boolean
}

function point(r: number, deg: number): string {
    const rad = (deg * Math.PI) / 180
    return `${(CX + r * Math.cos(rad)).toFixed(3)} ${(CY + r * Math.sin(rad)).toFixed(3)}`
}

/** Annular sector around `deg` (SVG angles: 0 = right, 90 = down), ±45°. */
function wedge(r1: number, r2: number, deg: number): string {
    const a0 = deg - 45
    const a1 = deg + 45
    return `M${point(r1, a0)} A${r1} ${r1} 0 0 1 ${point(r1, a1)} L${point(r2, a1)} A${r2} ${r2} 0 0 0 ${point(r2, a0)} Z`
}

@Component
export default class CircleControl extends Mixins(BaseMixin, ControlMixin) {
    Z_X = 86
    Z_W = 12
    Z_SEG = 7.5
    house = House as unknown as IconNode

    get isPrinting(): boolean {
        return ['printing'].includes(this.printer_state)
    }

    get enableXYHoming(): boolean {
        return this.$store.state.gui.control.enableXYHoming
    }

    get reverseX(): boolean {
        return this.$store.state.gui.control.reverseX
    }

    get reverseY(): boolean {
        return this.$store.state.gui.control.reverseY
    }

    get reverseZ(): boolean {
        return this.$store.state.gui.control.reverseZ
    }

    get stepsXY(): number[] {
        const steps: number[] = this.$store.state.gui.control?.stepsCircleXY ?? []
        return Array.from(new Set(steps))
            .sort((a, b) => a - b)
            .slice(0, 4)
    }

    get stepsZ(): number[] {
        const steps: number[] = this.$store.state.gui.control?.stepsCircleZ ?? []
        return Array.from(new Set(steps))
            .sort((a, b) => a - b)
            .slice(0, 4)
    }

    get xyDisabled(): boolean {
        return !this.homedAxes.includes('xy') || this.isPrinting
    }

    get zDisabled(): boolean {
        return !this.zAxisHomed || this.isPrinting
    }

    get xySegments(): Segment[] {
        const dirs = [
            { deg: 0, axis: 'X', sign: this.reverseX ? '-' : '+', homed: this.xAxisHomed },
            { deg: 180, axis: 'X', sign: !this.reverseX ? '-' : '+', homed: this.xAxisHomed },
            { deg: -90, axis: 'Y', sign: this.reverseY ? '-' : '+', homed: this.yAxisHomed },
            { deg: 90, axis: 'Y', sign: !this.reverseY ? '-' : '+', homed: this.yAxisHomed },
        ]
        const out: Segment[] = []
        this.stepsXY.forEach((step, i) => {
            for (const dir of dirs) {
                out.push({
                    key: `${dir.deg}-${i}`,
                    ring: RINGS[i],
                    d: wedge(RADII[i], RADII[i + 1], dir.deg),
                    gcode: `${dir.axis}${dir.sign}${step}`,
                    aria: `${dir.axis} ${dir.sign === '-' ? '−' : '+'}${step} mm`,
                    disabled: !dir.homed || this.isPrinting,
                })
            }
        })
        return out
    }

    get xyLabels() {
        return this.stepsXY.map((step, i) => ({
            key: `l${i}`,
            text: step,
            x: CX,
            y: CY - (RADII[i] + RADII[i + 1]) / 2,
        }))
    }

    get zSegments() {
        const out: { key: string; ring: string; y: number; gcode: string; aria: string; step: number }[] = []
        this.stepsZ.forEach((step, i) => {
            const up = this.reverseZ ? '-' : '+'
            const down = !this.reverseZ ? '-' : '+'
            out.push({
                key: `up${i}`,
                ring: RINGS[i],
                y: 34.5 - 8 * i - this.Z_SEG,
                gcode: `Z${up}${step}`,
                aria: `Z ${up === '-' ? '−' : '+'}${step} mm`,
                step,
            })
            out.push({
                key: `down${i}`,
                ring: RINGS[i],
                y: 47.5 + 8 * i,
                gcode: `Z${down}${step}`,
                aria: `Z ${down === '-' ? '−' : '+'}${step} mm`,
                step,
            })
        })
        return out
    }

    get zLabels() {
        return this.zSegments.filter((seg) => seg.key.startsWith('up'))
    }

    get homeButtons() {
        const buttons = [
            {
                key: 'x',
                x: 7,
                y: 7,
                r: 6.4,
                text: 'X',
                icon: false,
                homed: this.xAxisHomed,
                aria: this.$t('Ss.Toolhead.HomeAxis', { axis: 'X' }),
                action: this.doHomeX,
            },
            {
                key: 'y',
                x: 75,
                y: 7,
                r: 6.4,
                text: 'Y',
                icon: false,
                homed: this.yAxisHomed,
                aria: this.$t('Ss.Toolhead.HomeAxis', { axis: 'Y' }),
                action: this.doHomeY,
            },
            {
                key: 'z',
                x: 75,
                y: 75,
                r: 6.4,
                text: 'Z',
                icon: false,
                homed: this.zAxisHomed,
                aria: this.$t('Ss.Toolhead.HomeAxis', { axis: 'Z' }),
                action: this.doHomeZ,
            },
        ]
        const all = {
            key: 'all',
            r: 6.4,
            text: '',
            icon: true,
            homed: this.homedAxes.includes('xyz'),
            aria: this.$t('Ss.Toolhead.HomeAll'),
            action: this.doHome,
        }
        if (this.enableXYHoming) {
            buttons.push({
                key: 'xy',
                x: 7,
                y: 75,
                r: 6.4,
                text: 'XY',
                icon: false,
                homed: this.homedAxes.includes('xy'),
                aria: this.$t('Ss.Toolhead.HomeAxis', { axis: 'XY' }),
                action: this.doHomeXY,
            })
            buttons.push({ ...all, x: CX, y: CY, r: 7 })
        } else {
            buttons.push({ ...all, x: 7, y: 75 })
        }
        return buttons
    }

    /** Upstream showed the chosen button but ran QGL whenever it existed; this runs what it shows. */
    get special(): { text: string; icon: IconNode | null; done: boolean; aria: string; action: () => void } {
        if (this.existsQGL && this.actionButton === 'qgl')
            return {
                text: 'QGL',
                icon: null,
                done: this.colorQuadGantryLevel !== 'warning',
                aria: this.$t('Panels.ToolheadControlPanel.QGL').toString(),
                action: this.doQGL,
            }
        if (this.existsZtilt && this.actionButton === 'ztilt')
            return {
                text: 'Z-TILT',
                icon: null,
                done: this.colorZTilt !== 'warning',
                aria: this.$t('Panels.ToolheadControlPanel.ZTilt').toString(),
                action: this.doZtilt,
            }
        return {
            text: '',
            icon: PowerOff as unknown as IconNode,
            done: this.homedAxes !== '',
            aria: this.$t('Ss.Toolhead.MotorsOff').toString(),
            action: () => this.doSend('M84'),
        }
    }
}
</script>

<style scoped>
.circle {
    display: block;
    width: 100%;
    max-width: 460px;
    height: auto;
    max-height: 350px;
    margin: 0 auto;
    font-family: var(--ss-font);
    user-select: none;
    -webkit-touch-callout: none;
}
.seg {
    cursor: pointer;
    outline: none;
}
.seg path,
.seg rect {
    stroke: var(--ss-surface);
    stroke-width: 0.9;
    transition: fill 0.4s ease-out;
}
.seg--inner path,
.seg--inner rect {
    fill: #3a3a40;
}
.seg--inner-mid path,
.seg--inner-mid rect {
    fill: #323237;
}
.seg--outer-mid path,
.seg--outer-mid rect {
    fill: #2a2a2f;
}
.seg--outer path,
.seg--outer rect {
    fill: #232327;
}
@media (hover: hover) {
    .seg:hover:not([data-disabled]) path,
    .seg:hover:not([data-disabled]) rect {
        fill: var(--ss-accent-soft);
        transition-duration: 0.1s;
    }
}
.seg:active:not([data-disabled]) path,
.seg:active:not([data-disabled]) rect {
    fill: var(--ss-accent);
    transition-duration: 0s;
}
.seg:focus-visible path,
.seg:focus-visible rect {
    stroke: var(--ss-accent);
    stroke-width: 0.8;
}
.seg[data-disabled] {
    cursor: default;
    opacity: 0.4;
}
.seg-label {
    fill: var(--ss-text);
    font-size: 3.3px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
}
.seg-label[data-disabled] {
    fill: var(--ss-text-faint);
}
.home {
    cursor: pointer;
    outline: none;
}
.home circle {
    transition:
        fill 0.25s ease,
        opacity 0.2s ease;
}
.home--done circle {
    fill: var(--ss-accent);
}
.home--todo circle {
    fill: var(--ss-warning);
}
.home--done .home__text {
    fill: var(--ss-on-accent);
}
.home--done .home__icon {
    color: var(--ss-on-accent);
}
.home--todo .home__text {
    fill: #1a1a1d;
}
.home--todo .home__icon {
    color: #1a1a1d;
}
@media (hover: hover) {
    .home:hover:not([data-disabled]) circle {
        opacity: 0.82;
    }
}
.home:focus-visible circle {
    stroke: var(--ss-text-strong);
    stroke-width: 0.8;
}
.home[data-disabled] {
    cursor: default;
}
.home[data-disabled] circle {
    fill: var(--ss-fill);
}
.home__text {
    font-size: 4.6px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
}
.home__text--sm {
    font-size: 2.8px;
}
.home__icon {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    pointer-events: none;
}
</style>
