<template>
    <ss-dialog :value="value" :title="title" :width="width" @input="$emit('input', $event)">
        <p class="ss-confirm__text">{{ text }}</p>
        <template #actions>
            <ss-button variant="ghost" @click="cancel">{{ cancelLabel || $t('Buttons.Cancel') }}</ss-button>
            <ss-button :variant="danger ? 'solid-danger' : 'primary'" :icon="actionIcon" @click="confirm">
                {{ actionLabel || $t('Buttons.Yes') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/** Asks before a consequential action. Emits `action` on confirm; v-model: open state. */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import type { SsIconSource } from '@/components/ss/SsIcon.vue'

@Component({ components: { SsDialog, SsButton } })
export default class SsConfirmDialog extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: String, default: '' }) declare readonly text: string
    @Prop({ type: String, default: '' }) declare readonly actionLabel: string
    @Prop({ type: String, default: '' }) declare readonly cancelLabel: string
    @Prop({ type: [Array, String], default: null }) declare readonly actionIcon: SsIconSource | null
    /** The action destroys or stops something: the confirm button is solid red. */
    @Prop({ type: Boolean, default: false }) declare readonly danger: boolean
    @Prop({ type: Number, default: 360 }) declare readonly width: number

    cancel(): void {
        this.$emit('input', false)
        this.$emit('cancel')
    }

    confirm(): void {
        this.$emit('input', false)
        this.$emit('action')
    }
}
</script>

<style scoped>
.ss-confirm__text {
    margin: 0;
    white-space: pre-line;
}
</style>
