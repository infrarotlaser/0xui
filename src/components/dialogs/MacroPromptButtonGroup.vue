<template>
    <div class="mpg">
        <macro-prompt-button
            v-for="(button, index) in children"
            :key="'prompt_' + groupIndex + '_' + index"
            :event="button" />
    </div>
</template>

<script lang="ts">
/** A row of macro prompt buttons (Mainsail MacroPromptButtonGroup); a single button is a group of one. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerStateEventPrompt } from '@/store/server/types'
import MacroPromptButton from '@/components/dialogs/MacroPromptButton.vue'

@Component({ components: { MacroPromptButton } })
export default class MacroPromptButtonGroup extends Mixins(BaseMixin) {
    @Prop({ type: Array, required: true }) declare readonly children: ServerStateEventPrompt[]
    @Prop({ type: Number, required: true }) declare readonly groupIndex: number
}
</script>

<style scoped>
.mpg {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
}
</style>
