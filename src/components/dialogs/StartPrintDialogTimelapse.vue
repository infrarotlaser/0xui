<template>
    <div class="spd-row">
        <span class="spd-row__label">{{ $t('Dialogs.StartPrint.Timelapse') }}</span>
        <ss-toggle v-model="timelapseEnabled" :label="$t('Dialogs.StartPrint.Timelapse')" />
    </div>
</template>

<script lang="ts">
/**
 * The start print dialog's timelapse switch (Mainsail StartPrintDialogTimelapse),
 * saved to Moonraker's timelapse settings right away.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsToggle } })
export default class StartPrintDialogTimelapse extends Mixins(BaseMixin) {
    get timelapseEnabled(): boolean {
        return this.$store.state.server.timelapse?.settings?.enabled ?? false
    }

    set timelapseEnabled(newVal: boolean) {
        this.$socket.emit(
            'machine.timelapse.post_settings',
            { enabled: newVal },
            { action: 'server/timelapse/initSettings' }
        )
    }
}
</script>

<style scoped>
.spd-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 20px;
    border-top: 1px solid var(--ss-line-faint);
    font-family: var(--ss-font);
}
.spd-row__label {
    color: var(--ss-text-strong);
    font-size: 13px;
}
</style>
