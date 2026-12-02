<template>
    <span class="ss-roll" :data-now="snap ? '' : null">
        <span class="ss-sr">{{ text }}</span>
        <template v-for="(c, i) in chars">
            <span v-if="c.digit" :key="i" class="ss-roll__d" aria-hidden="true">
                <span
                    class="ss-roll__s"
                    :style="{ transform: `translateY(calc(var(--ss-roll-step) * ${-Number(c.char)}))` }">
                    <span v-for="d in digits" :key="d">{{ d }}</span>
                </span>
            </span>
            <span v-else :key="i" class="ss-roll__c" aria-hidden="true">{{ display(c.char) }}</span>
        </template>
    </span>
</template>

<script lang="ts">
/**
 * A number whose digits roll in place on a spring instead of swapping.
 * Styles live in assets/styles/stageshow/motion.css (shared with the bridge).
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { rollChars, RollChar, rollShouldSnap } from '@/components/ss/utils/roll'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

@Component
export default class SsRoll extends Vue {
    @Prop({ type: [String, Number], required: true }) declare readonly value: string | number

    digits = DIGITS
    snap = true
    previous: string | null = null
    lastChange: number | null = null

    get text(): string {
        return String(this.value)
    }

    get chars(): RollChar[] {
        return rollChars(this.text)
    }

    /** A plain space would collapse inside the flex row, so it renders as a no-break space. */
    display(char: string): string {
        return char === ' ' ? ' ' : char
    }

    @Watch('text', { immediate: true })
    onTextChanged(newVal: string): void {
        const now = performance.now()
        this.snap = rollShouldSnap(this.previous, this.lastChange, now)
        this.previous = newVal
        this.lastChange = now
    }
}
</script>
