<template>
    <ss-tooltip :text="label">
        <template #activator="{ on, attrs }">
            <span
                class="afc-dot"
                :data-state="state"
                tabindex="0"
                role="img"
                :aria-label="label"
                v-bind="attrs"
                v-on="on" />
        </template>
    </ss-tooltip>
</template>

<script lang="ts">
/** A sensor of the AFC (hub, toolhead): green when it sees filament, red when empty, grey when it doesn't apply. */
import { Component, Prop, Vue } from 'vue-property-decorator'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsTooltip } })
export default class AfcSensorDot extends Vue {
    @Prop({ type: String, required: true }) declare readonly state: 'on' | 'off' | 'idle'
    @Prop({ type: String, required: true }) declare readonly label: string
}
</script>

<style scoped>
.afc-dot {
    display: inline-block;
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ss-icon-faint);
    vertical-align: middle;
    transition: background-color 0.2s ease;
}
.afc-dot[data-state='on'] {
    background: var(--ss-success);
    box-shadow: 0 0 6px var(--ss-success-soft);
}
.afc-dot[data-state='off'] {
    background: var(--ss-danger);
}
.afc-dot:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
</style>
