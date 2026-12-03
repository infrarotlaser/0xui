<template>
    <span class="ss-roll">
        <span class="ss-sr">{{ text }}</span>
        <span aria-hidden="true">{{ shown }}</span>
    </span>
</template>

<script lang="ts">
/**
 * A live number that counts smoothly to each new value instead of swapping
 * (temperatures, print progress, speed, flow). Every number inside the value
 * counts on its own, with the new value's decimals, so it stays readable; clock
 * values and reduced motion switch at once. Screen readers get the final value.
 * Logic in utils/count.ts, styles in assets/styles/stageshow/motion.css.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import {
    COUNT_FRAME_MS,
    COUNT_MS,
    countable,
    countParts,
    countText,
    easeOutCubic,
    isClock,
} from '@/components/ss/utils/count'
import { prefersReducedMotion } from '@/plugins/stageshow'

@Component
export default class SsRoll extends Vue {
    @Prop({ type: [String, Number], required: true }) declare readonly value: string | number

    shown = ''
    frame: number | null = null

    get text(): string {
        return String(this.value)
    }

    @Watch('text', { immediate: true })
    onTextChanged(newVal: string): void {
        const from = this.shown ? countParts(this.shown) : null
        const to = countParts(newVal)
        if (!from || prefersReducedMotion() || isClock(newVal) || isClock(this.shown) || !countable(from, to)) {
            this.stop()
            this.shown = newVal
            return
        }
        this.count(from, to)
    }

    beforeDestroy(): void {
        this.stop()
    }

    /** Counts from what is shown now, so a value that changes mid-count carries on smoothly. */
    count(from: ReturnType<typeof countParts>, to: ReturnType<typeof countParts>): void {
        this.stop()
        const start = performance.now()
        let painted = start
        const step = (now: number) => {
            const k = Math.min(1, (now - start) / COUNT_MS)
            if (k >= 1) this.shown = this.text
            else if (now - painted >= COUNT_FRAME_MS) {
                painted = now
                this.shown = countText(from, to, easeOutCubic(k))
            }
            this.frame = k < 1 ? requestAnimationFrame(step) : null
        }
        this.frame = requestAnimationFrame(step)
    }

    stop(): void {
        if (this.frame !== null) cancelAnimationFrame(this.frame)
        this.frame = null
    }
}
</script>
