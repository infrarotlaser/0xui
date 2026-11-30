<template>
    <p class="mpt">{{ text }}</p>
</template>

<script lang="ts">
/** A text line of a macro prompt (Mainsail MacroPromptText). */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerStateEventPrompt } from '@/store/server/types'

@Component
export default class MacroPromptText extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly event: ServerStateEventPrompt

    get text(): string {
        return this.event.message
    }
}
</script>

<style scoped>
.mpt {
    margin: 0;
    color: var(--ss-text);
    font-size: 13.5px;
    line-height: 1.55;
    overflow-wrap: anywhere;
    white-space: pre-line;
}
</style>
