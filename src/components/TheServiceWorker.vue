<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('App.TheServiceWorker.TitleNeedUpdate')"
        :width="400"
        persistent
        hide-close
        card-class="service-worker-dialog">
        <p class="sw__text">{{ $t('App.TheServiceWorker.DescriptionNeedUpdate') }}</p>
        <template #actions>
            <ss-button variant="primary" @click="update">{{ $t('App.TheServiceWorker.Update') }}</ss-button>
        </template>
    </ss-dialog>
</template>
<script lang="ts">
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

/** The "new version available" prompt of the PWA service worker (Mainsail TheServiceWorker). */
@Component({ components: { SsButton, SsDialog } })
export default class TheServiceWorker extends Mixins(BaseMixin) {
    showDialog = false
    updateSW: ((reloadPage?: boolean | undefined) => Promise<void>) | null = null

    onOfflineReady() {
        window.console.info('PWA is offline ready')
    }

    onNeedRefresh() {
        window.console.warn('PWA needs to refresh')
        this.showDialog = true
    }

    onRegistered() {
        window.console.debug('PWA is registered')
    }

    onRegisterError(error: Error) {
        window.console.error('PWA registration error:', error)
    }

    update() {
        this.updateSW?.(true)
        this.showDialog = false
    }

    async mounted() {
        const { registerSW } = await import('virtual:pwa-register')
        this.updateSW = registerSW({
            immediate: true,
            onOfflineReady: this.onOfflineReady,
            onNeedRefresh: this.onNeedRefresh,
            onRegistered: this.onRegistered,
            onRegisterError: this.onRegisterError,
        })
    }
}
</script>

<style scoped>
.sw__text {
    margin: 0;
}
</style>
