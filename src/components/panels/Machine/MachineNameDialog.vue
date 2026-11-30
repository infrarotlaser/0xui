<template>
    <ss-dialog :value="value" :title="title" :width="400" :card-class="cardClass" @input="$emit('input', $event)">
        <form :id="formId" @submit.prevent="submit">
            <ss-text-field
                ref="field"
                v-model="name"
                :label="$t('Machine.ConfigFilesPanel.Name')"
                :error="shownError" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="$emit('input', false)">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" :form="formId" :disabled="!!error">{{ actionLabel }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The config files panel's name dialog (create file / directory, rename,
 * duplicate): Mainsail's rules (not empty, not an existing name in the
 * folder). Enter submits only a valid name (upstream's Enter skipped the
 * check). Emits `submit` with the name.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

let uid = 0

@Component({ components: { SsButton, SsDialog, SsTextField } })
export default class MachineNameDialog extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: String, required: true }) declare readonly actionLabel: string
    @Prop({ type: String, default: '' }) declare readonly initialName: string
    /** Names already in the folder. */
    @Prop({ type: Array, default: () => [] }) declare readonly existingNames: string[]
    @Prop({ type: String, required: true }) declare readonly cardClass: string

    name = ''
    touched = false
    formId = `machine-name-${++uid}`

    get error(): string {
        if (!this.name) return this.$t('Files.InvalidNameEmpty').toString()
        if (this.existingNames.includes(this.name)) return this.$t('Files.InvalidNameAlreadyExists').toString()
        return ''
    }

    get shownError(): string {
        return this.touched ? this.error : ''
    }

    @Watch('value')
    onValueChanged(newVal: boolean): void {
        if (!newVal) return
        this.name = this.initialName
        this.touched = false
        window.setTimeout(() => (this.$refs.field as SsTextField | undefined)?.focus(true), 60)
    }

    @Watch('name')
    onNameChanged(newVal: string): void {
        if (newVal !== this.initialName) this.touched = true
    }

    submit(): void {
        this.touched = true
        if (this.error) return
        this.$emit('submit', this.name)
        this.$emit('input', false)
    }
}
</script>
