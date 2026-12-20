<template>
    <ss-button
        size="sm"
        class="fxb"
        :class="{ 'fxb--on': isEnabled }"
        :active="isEnabled"
        :aria-pressed="String(isEnabled)"
        :loading="isLoading"
        :disabled="printerIsPrintingOnly"
        @click="toggleEffect">
        <span class="fxb__dot" aria-hidden="true" />
        {{ name }}
    </ss-button>
</template>

<script lang="ts">
/**
 * One LED effect (Mainsail LedEffectButton): `SET_LED_EFFECT EFFECT="name"`
 * starts it, the same with STOP=1 stops it; green dot while it runs.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'

interface LedEffectState {
    enabled: boolean
}

@Component({ components: { SsButton } })
export default class LedEffectButton extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly name: string

    get ledEffectState(): LedEffectState | undefined {
        const printer = this.$store.state.printer ?? {}
        return printer[`led_effect ${this.name}`]
    }

    get isEnabled(): boolean {
        return this.ledEffectState?.enabled ?? false
    }

    get loadingKey(): string {
        return `led_effect_${this.name}`
    }

    get isLoading(): boolean {
        return this.loadings.includes(this.loadingKey)
    }

    toggleEffect(): void {
        let command = `SET_LED_EFFECT EFFECT="${this.name}"`
        if (this.isEnabled) command += ' STOP=1'
        this.$store.dispatch('server/addEvent', { message: command, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: command }, { loading: this.loadingKey })
    }
}
</script>

<style scoped>
.fxb {
    max-width: 100%;
    font-family: var(--ss-mono);
    font-size: 11.5px;
    letter-spacing: 0.02em;
    text-transform: uppercase;
}
.fxb__dot {
    display: inline-block;
    margin-right: 6px;
    vertical-align: 1px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--ss-icon-faint);
    transition:
        background-color 0.2s ease,
        box-shadow 0.2s ease;
}
.fxb--on .fxb__dot {
    background: var(--ss-success);
    box-shadow: 0 0 6px var(--ss-success);
}
</style>
