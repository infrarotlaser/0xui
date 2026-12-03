<template>
    <p v-if="bypassState" class="afc-note" data-tone="warning" role="status">
        <ss-icon :icon="icons.TriangleAlert" :size="16" class="afc-note__icon" />
        <span class="afc-note__text">{{ $t('Panels.AfcPanel.BypassActive') }}</span>
    </p>
</template>

<script lang="ts">
/** The bypass warning (Mainsail AfcPanelBypass): filament in the bypass turns tool changes off. */
import { Component, Mixins } from 'vue-property-decorator'
import { TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class AfcPanelBypass extends Mixins(BaseMixin, AfcMixin) {
    icons = { TriangleAlert }

    get bypassState() {
        return this.afc.bypass_state ?? false
    }
}
</script>

<style scoped src="@/components/panels/Afc/note.css"></style>
