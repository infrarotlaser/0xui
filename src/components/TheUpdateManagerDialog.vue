<template>
    <the-update-dialog
        :show="application !== ''"
        :complete="complete"
        :messages="messages"
        :title="title"
        render-html
        @close="close" />
</template>

<script lang="ts">
/**
 * Update manager progress (Mainsail TheUpdateDialog): shown while an update
 * or recovery runs and until closed. Close reloads the page after a Mainsail /
 * 0xUI / client / full update, otherwise resets the response and refreshes the
 * update status.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TheUpdateDialog from '@/components/TheUpdateDialog.vue'
import { ServerUpdateManagerStateMessages } from '@/store/server/updateManager/types'

@Component({ components: { TheUpdateDialog } })
export default class TheUpdateManagerDialog extends Mixins(BaseMixin) {
    get application(): string {
        return this.$store.state.server.updateManager.updateResponse.application ?? ''
    }

    get messages(): ServerUpdateManagerStateMessages[] {
        return this.$store.state.server.updateManager.updateResponse.messages ?? []
    }

    get complete(): boolean {
        return this.$store.state.server.updateManager.updateResponse.complete ?? true
    }

    get title(): string {
        const app = this.application
        if (app.substr(0, 8) === 'recover_' && !this.complete)
            return this.$t('App.UpdateDialog.Recovering', { software: app.substr(8) }).toString()
        if (app.substr(0, 8) === 'recover_')
            return this.$t('App.UpdateDialog.RecoveringDone', { software: app.substr(8) }).toString()
        if (!this.complete) return this.$t('App.UpdateDialog.Updating', { software: app }).toString()
        return this.$t('App.UpdateDialog.UpdatingDone', { software: app }).toString()
    }

    close(): void {
        if (
            this.application !== null &&
            this.complete &&
            ['client', 'mainsail', '0xui', 'full'].includes(this.application.toLowerCase())
        ) {
            window.location.reload()
            return
        }

        this.$store.commit('server/updateManager/resetUpdateResponse')
        this.$socket.emit(
            'machine.update.status',
            { refresh: false },
            { action: 'server/updateManager/onUpdateStatus' }
        )
    }
}
</script>
