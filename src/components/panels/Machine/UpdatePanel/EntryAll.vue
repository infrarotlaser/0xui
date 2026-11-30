<template>
    <div class="ua">
        <ss-button
            variant="primary"
            size="sm"
            :icon="icons.CircleArrowUp"
            :disabled="['printing', 'paused'].includes(printer_state)"
            @click="clickUpdate">
            {{ $t('Machine.UpdatePanel.UpdateAll') }}
        </ss-button>
        <update-hint-all v-model="boolShowDialog" @update-all="updateAll" />
    </div>
</template>

<script lang="ts">
/**
 * "Update all" (Mainsail UpdatePanelEntryAll): machine.update.full, asking
 * first unless hideUpdateWarnings is set.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleArrowUp } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import UpdateHintAll from '@/components/panels/Machine/UpdatePanel/UpdateHintAll.vue'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton, UpdateHintAll } })
export default class UpdatePanelEntryAll extends Mixins(BaseMixin) {
    icons = { CircleArrowUp }

    boolShowDialog = false

    get hideUpdateWarning(): boolean {
        return this.$store.state.gui.uiSettings.hideUpdateWarnings ?? false
    }

    clickUpdate(): void {
        if (this.hideUpdateWarning) {
            this.updateAll()
            return
        }
        this.boolShowDialog = true
    }

    updateAll(): void {
        this.$socket.emit('machine.update.full', {})
    }
}
</script>

<style scoped>
.ua {
    display: flex;
    justify-content: center;
    padding: 12px 0 4px;
}
</style>
