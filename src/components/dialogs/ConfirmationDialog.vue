<template>
    <ss-dialog v-model="showDialog" :title="title" :width="400" card-class="confirm-top-corner-menu-dialog">
        <template #icon><ss-icon :icon="iconToUse" :size="18" class="cfd__icon" /></template>
        <p class="cfd__text">{{ text }}</p>
        <template #actions>
            <ss-button variant="ghost" @click="close">{{ cancelButtonComputed }}</ss-button>
            <ss-button :variant="actionVariant" @click="action">{{ actionButtonText }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Generic "are you sure" dialog (Mainsail ConfirmationDialog), same props and
 * events: v-model, title, text, action-button-text, cancel-button-text,
 * action-button-color (a Vuetify color name: error/red tones make the button
 * solid red, anything else primary) and icon; emits `action`.
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

@Component({ components: { SsButton, SsDialog, SsIcon } })
export default class ConfirmationDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: String, required: true }) declare readonly text: string
    @Prop({ type: String, required: true }) declare readonly actionButtonText: string
    @Prop({ type: String, default: '' }) declare readonly cancelButtonText: string
    @Prop({ type: String, default: 'error' }) declare readonly actionButtonColor: string
    @Prop({ type: String, default: null }) declare readonly icon: string | null

    get iconToUse(): SsIconSource {
        return this.icon ?? TriangleAlert
    }

    get cancelButtonComputed(): string {
        return this.cancelButtonText || this.$t('Buttons.Cancel').toString()
    }

    get actionVariant(): string {
        return /^(error|red)/.test(this.actionButtonColor ?? '') ? 'solid-danger' : 'primary'
    }

    action(): void {
        this.$emit('action')
        this.showDialog = false
    }

    close(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.cfd__icon {
    color: var(--ss-icon);
}
.cfd__text {
    margin: 0;
    white-space: pre-line;
}
</style>
