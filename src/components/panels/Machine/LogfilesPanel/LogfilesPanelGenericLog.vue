<template>
    <ss-button :href="href" :icon="icons.Download" block class="lg" @click="downloadLog">{{ name }}</ss-button>
</template>

<script lang="ts">
/**
 * Download button for one log file (Mainsail LogfilesPanelGenericLog):
 * klippy and moonraker from the files root, the others from logs/.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Download } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class LogfilesPanelGenericLog extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Download }

    get filename(): string {
        return this.name + '.log'
    }

    get href(): string {
        let path = '/server/files/logs/'
        if (['klippy', 'moonraker'].includes(this.name)) path = '/server/files/'
        return this.apiUrl + path + this.filename
    }

    downloadLog(event: MouseEvent): void {
        event.preventDefault()
        const href = (event.currentTarget as HTMLElement | null)?.closest('a')?.href ?? ''
        if (href) window.open(href)
    }
}
</script>

<style scoped>
.lg {
    justify-content: flex-start;
    font-family: var(--ss-mono);
}
</style>
