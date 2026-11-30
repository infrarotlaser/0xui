/**
 * Shared logic of the History page: maintenance reminder math (the same
 * formulas as Mainsail's HistoryListEntryMaintenance and the maintenance
 * getters), status colors for the charts, token colors for ECharts, and
 * CSV field escaping.
 */
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'

export type ReminderKind = 'filament' | 'printtime' | 'date'

export interface ReminderProgress {
    kind: ReminderKind
    /** Used since the entry started (m, h or days). */
    used: number
    /** The goal in the same unit, null when the kind is off. */
    goal: number | null
    /** used / goal, 0 when there is no goal. */
    ratio: number
}

export interface MaintenanceTotals {
    /** history job_totals.total_filament_used, in mm */
    filament: number
    /** history job_totals.total_print_time, in seconds */
    printtime: number
    /** now, in seconds */
    now: number
}

/** Used amounts since the entry started (until it was performed, when it was). */
export function reminderProgress(entry: GuiMaintenanceStateEntry, totals: MaintenanceTotals): ReminderProgress[] {
    const filamentUsed = ((entry.end_filament || totals.filament) - (entry.start_filament ?? 0)) / 1000
    const printtimeUsed = ((entry.end_printtime || totals.printtime) - (entry.start_printtime ?? 0)) / 3600
    const daysUsed = ((entry.end_time || totals.now) - (entry.start_time ?? 0)) / (60 * 60 * 24)

    const kinds: [ReminderKind, number][] = [
        ['filament', filamentUsed],
        ['printtime', printtimeUsed],
        ['date', daysUsed],
    ]

    return kinds.map(([kind, used]) => {
        const reminder = entry.reminder?.[kind]
        const goal = reminder?.bool ? (reminder.value ?? 0) : null
        return { kind, used, goal, ratio: goal ? used / goal : 0 }
    })
}

/** Same rule as the gui/maintenance/getOverdueEntries getter. */
export function isOverdue(entry: GuiMaintenanceStateEntry, totals: MaintenanceTotals): boolean {
    if (entry.reminder?.type === null || entry.reminder?.type === undefined || entry.end_time !== null) return false
    return reminderProgress(entry, totals).some((p) => p.goal !== null && p.used >= p.goal)
}

/** The reminder kind closest to its goal (for the meter and the "due in" text). */
export function nearestReminder(entry: GuiMaintenanceStateEntry, totals: MaintenanceTotals): ReminderProgress | null {
    const active = reminderProgress(entry, totals).filter((p) => p.goal !== null)
    if (!active.length) return null
    return active.reduce((a, b) => (b.ratio > a.ratio ? b : a))
}

export function maintenanceTone(ratio: number): '' | 'warning' | 'danger' {
    if (ratio >= 1) return 'danger'
    if (ratio >= 0.85) return 'warning'
    return ''
}

/** Reads the stageshow tokens ECharts needs (it can't use CSS variables). */
export function readChartTokens() {
    const css = getComputedStyle(document.documentElement)
    const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
    return {
        font: get('--ss-font', 'Inter, system-ui, sans-serif'),
        text: get('--ss-text', '#a1a1aa'),
        textStrong: get('--ss-text-strong', '#f4f4f5'),
        textFaint: get('--ss-text-faint', '#71717a'),
        line: get('--ss-line', 'rgba(255, 255, 255, 0.08)'),
        lineFaint: get('--ss-line-faint', 'rgba(255, 255, 255, 0.05)'),
        surface: get('--ss-surface', '#1a1a1d'),
        tooltipBg: get('--ss-raised-2', '#2a2a2f'),
        accent: get('--ss-accent', '#3b82f6'),
        success: get('--ss-success', '#22c55e'),
        warning: get('--ss-warning', '#f59e0b'),
        danger: get('--ss-danger', '#ef4444'),
        faint: get('--ss-icon-faint', '#4a4a50'),
    }
}

export type ChartTokens = ReturnType<typeof readChartTokens>

/** Print status -> chart color (Mainsail used shades of grey). */
export function statusColor(status: string, tokens: ChartTokens): string {
    switch (status) {
        case 'completed':
            return tokens.success
        case 'in_progress':
            return tokens.accent
        case 'cancelled':
            return tokens.danger
        case 'error':
        case 'klippy_shutdown':
        case 'klippy_disconnect':
        case 'server_exit':
        case 'interrupted':
            return tokens.warning
        default:
            return tokens.faint
    }
}

/**
 * One CSV field: quoted when it contains the separator, a quote or a line
 * break, inner quotes doubled. (Upstream quoted some fields twice and left
 * quotes unescaped.)
 */
export function csvField(value: string, separator: string): string {
    const s = value ?? ''
    if (s.includes(separator) || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`
    return s
}
