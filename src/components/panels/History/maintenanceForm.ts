/**
 * Form state of the add / edit maintenance dialogs, with the same fields and
 * validation as Mainsail's dialogs.
 */
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'

export interface MaintenanceFormValues {
    name: string
    note: string
    reminder: 'one-time' | 'repeat' | null
    reminderFilament: boolean
    reminderFilamentValue: number
    reminderPrinttime: boolean
    reminderPrinttimeValue: number
    reminderDate: boolean
    reminderDateValue: number
}

export function emptyMaintenanceForm(): MaintenanceFormValues {
    return {
        name: '',
        note: '',
        reminder: null,
        reminderFilament: false,
        reminderFilamentValue: 0,
        reminderPrinttime: false,
        reminderPrinttimeValue: 0,
        reminderDate: false,
        reminderDateValue: 0,
    }
}

export function maintenanceFormFrom(item: GuiMaintenanceStateEntry): MaintenanceFormValues {
    return {
        name: item.name,
        note: item.note ?? '',
        reminder: item.reminder?.type ?? null,
        reminderFilament: item.reminder?.filament.bool ?? false,
        reminderFilamentValue: item.reminder?.filament.value ?? 0,
        reminderPrinttime: item.reminder?.printtime.bool ?? false,
        reminderPrinttimeValue: item.reminder?.printtime.value ?? 0,
        reminderDate: item.reminder?.date.bool ?? false,
        reminderDateValue: item.reminder?.date.value ?? 0,
    }
}

/** Upstream's isValid: a name, and with a reminder at least one goal, each goal above 0. */
export function maintenanceFormValid(form: MaintenanceFormValues): boolean {
    if (form.name === '') return false
    if (form.reminder !== null) {
        if (!form.reminderFilament && !form.reminderPrinttime && !form.reminderDate) return false
        if (form.reminderFilament && form.reminderFilamentValue <= 0) return false
        if (form.reminderPrinttime && form.reminderPrinttimeValue <= 0) return false
        if (form.reminderDate && form.reminderDateValue <= 0) return false
    }
    return true
}

export function reminderFromForm(form: MaintenanceFormValues): GuiMaintenanceStateEntry['reminder'] {
    return {
        type: form.reminder,
        filament: { bool: form.reminderFilament, value: form.reminderFilamentValue },
        printtime: { bool: form.reminderPrinttime, value: form.reminderPrinttimeValue },
        date: { bool: form.reminderDate, value: form.reminderDateValue },
    }
}
