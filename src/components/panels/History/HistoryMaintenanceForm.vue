<template>
    <div class="hmf">
        <ss-text-field
            ref="name"
            :value="value.name"
            :label="$t('History.Name')"
            :error="nameTouched && !value.name ? $t('History.InvalidNameEmpty').toString() : ''"
            @input="patch({ name: $event })"
            @blur="nameTouched = true" />
        <history-textarea :value="value.note" :label="$t('History.Note')" @input="patch({ note: $event })" />
        <ss-select
            :value="value.reminder"
            :items="reminderItems"
            :label="$t('History.Reminder')"
            @input="patch({ reminder: $event })" />
        <template v-if="value.reminder">
            <div v-for="kind in kinds" :key="kind.key" class="hmf__rem">
                <ss-checkbox :value="value[kind.bool]" @input="patch({ [kind.bool]: $event })">
                    <span class="hmf__rem-title">
                        <ss-icon :icon="kind.icon" :size="15" />
                        {{ $t(kind.title) }}
                    </span>
                </ss-checkbox>
                <p class="hmf__rem-sub">{{ $t(kind.sub) }}</p>
                <ss-text-field
                    :value="value[kind.value]"
                    type="number"
                    :min="0"
                    :disabled="!value[kind.bool]"
                    :label="$t(kind.title)"
                    :error="
                        value[kind.bool] && !(Number(value[kind.value]) > 0)
                            ? $t('Ss.History.GreaterThanZero').toString()
                            : ''
                    "
                    @input="patch({ [kind.value]: $event === '' ? 0 : Number($event) })">
                    <template #append>
                        <span class="hmf__unit">{{ $t(kind.unit) }}</span>
                    </template>
                </ss-text-field>
            </div>
        </template>
    </div>
</template>

<script lang="ts">
/**
 * The fields of the add and edit maintenance dialogs (Mainsail's
 * HistoryListPanelAdd/EditMaintenance): name, note, reminder type and the
 * filament / print time / date goals. v-model is the whole form object.
 */
import { Component, Prop, Vue } from 'vue-property-decorator'
import { Calendar, Disc3, Timer } from 'lucide'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import HistoryTextarea from '@/components/panels/History/HistoryTextarea.vue'
import type { MaintenanceFormValues } from '@/components/panels/History/maintenanceForm'

@Component({ components: { HistoryTextarea, SsCheckbox, SsIcon, SsSelect, SsTextField } })
export default class HistoryMaintenanceForm extends Vue {
    @Prop({ type: Object, required: true }) declare readonly value: MaintenanceFormValues

    nameTouched = false

    get reminderItems() {
        return [
            { text: this.$t('History.NoReminder').toString(), value: null },
            { text: this.$t('History.OneTime').toString(), value: 'one-time' },
            { text: this.$t('History.Repeat').toString(), value: 'repeat' },
        ]
    }

    get kinds() {
        return [
            {
                key: 'filament',
                icon: Disc3,
                title: 'History.FilamentBasedReminder',
                sub: 'History.FilamentBasedReminderDescription',
                unit: 'History.Meter',
                bool: 'reminderFilament',
                value: 'reminderFilamentValue',
            },
            {
                key: 'printtime',
                icon: Timer,
                title: 'History.PrinttimeBasedReminder',
                sub: 'History.PrinttimeBasedReminderDescription',
                unit: 'History.Hours',
                bool: 'reminderPrinttime',
                value: 'reminderPrinttimeValue',
            },
            {
                key: 'date',
                icon: Calendar,
                title: 'History.DateBasedReminder',
                sub: 'History.DateBasedReminderDescription',
                unit: 'History.Days',
                bool: 'reminderDate',
                value: 'reminderDateValue',
            },
        ]
    }

    patch(values: Partial<MaintenanceFormValues>): void {
        this.$emit('input', { ...this.value, ...values })
    }

    focus(): void {
        this.nameTouched = false
        ;(this.$refs.name as SsTextField | undefined)?.focus(true)
    }
}
</script>

<style scoped>
.hmf {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.hmf__rem {
    display: grid;
    gap: 6px;
    padding-top: 12px;
    border-top: 1px solid var(--ss-line-faint);
}
.hmf__rem-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 500;
}
.hmf__rem-title :deep(.ss-icon) {
    color: var(--ss-icon);
}
.hmf__rem-sub {
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 12px;
    line-height: 1.45;
}
.hmf__unit {
    padding: 0 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
</style>
