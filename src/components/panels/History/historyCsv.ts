/**
 * The history CSV export (Mainsail HistoryListPanel.exportHistory): same
 * columns, separator choice (";" when the locale's decimal separator is a
 * comma) and value formats. Fields are escaped once (upstream quoted file
 * names twice and didn't double inner quotes), and maintenance rows keep
 * the slicer column in its place instead of appending it at the end.
 */
import { HistoryListPanelCol, ServerHistoryStateJob } from '@/store/server/history/types'
import { HistoryListRowMaintenance } from '@/store/gui/maintenance/types'
import { csvField } from '@/components/panels/History/historyHelpers'

interface CsvContext {
    browserLocale: string
    formatDateTime: (value: number) => string
}

export function csvSeparator(browserLocale: string): string {
    const checkString = parseFloat('1.23').toLocaleString(browserLocale)
    return checkString.indexOf(',') >= 0 ? ';' : ','
}

export function jobValue(col: HistoryListPanelCol, job: ServerHistoryStateJob, ctx: CsvContext): string {
    const key = col.value
    let value: string | number | null = null
    if (key in job) {
        const raw = job[key as keyof ServerHistoryStateJob]
        if (typeof raw === 'string' || typeof raw === 'number') value = raw
    } else if (job.metadata && key in job.metadata) {
        const raw = job.metadata[key]
        if (typeof raw === 'string' || typeof raw === 'number') value = raw
    }
    if (key === 'slicer' && job.metadata && 'slicer_version' in job.metadata) value += ` ${job.metadata.slicer_version}`

    if (key.startsWith('history_field_')) {
        const sensorName = key.replace('history_field_', '')
        const sensor = job.auxiliary_data?.find((sensor) => sensor.name === sensorName)

        value = sensor?.value?.toString() ?? null
        if (sensor && !Array.isArray(sensor.value)) {
            value = sensor.value?.toLocaleString(ctx.browserLocale, { useGrouping: false }) ?? 0
        }
    }

    if (value === null) return '--'
    if (typeof value === 'string') return value

    switch (col.outputType) {
        case 'date':
            return ctx.formatDateTime(value * 1000)
        case 'time':
            return value?.toFixed() ?? ''
        default:
            return value?.toLocaleString(ctx.browserLocale, { useGrouping: false }) ?? '0'
    }
}

function maintenanceValue(col: HistoryListPanelCol, entry: HistoryListRowMaintenance, ctx: CsvContext): string {
    if (col.value === 'start_time') return ctx.formatDateTime(entry.start_time * 1000)
    if (col.value === 'end_time' && entry.end_time !== null) return ctx.formatDateTime(entry.end_time * 1000)
    if (col.value === 'print_duration' && entry.end_printtime !== null) {
        const value = entry.end_printtime - entry.start_printtime
        return value.toLocaleString(ctx.browserLocale, { useGrouping: false })
    }
    if (col.value === 'filament_used' && entry.end_filament !== null) {
        const value = entry.end_filament - entry.start_filament
        return value.toLocaleString(ctx.browserLocale, { useGrouping: false })
    }
    return ''
}

export function buildHistoryCsv(
    rows: (ServerHistoryStateJob | HistoryListRowMaintenance)[],
    tableFields: HistoryListPanelCol[],
    ctx: CsvContext
): string {
    const separator = csvSeparator(ctx.browserLocale)
    const content: string[][] = []

    const head = ['filename', 'type', 'status']
    tableFields.forEach((col) => head.push(col.value.replace(/^history_field_/, '')))
    content.push(head)

    ;[...rows]
        .sort((a, b) => b.start_time - a.start_time)
        .forEach((entry) => {
            const type = ('type' in entry && entry.type) || 'job'
            if (type === 'maintenance') {
                const maintenance = entry as HistoryListRowMaintenance
                content.push([
                    maintenance.name,
                    'maintenance',
                    maintenance.end_time !== null ? 'performed' : 'open',
                    ...tableFields.map((col) => maintenanceValue(col, maintenance, ctx)),
                ])
                return
            }

            const job = entry as ServerHistoryStateJob
            content.push([job.filename, 'job', job.status, ...tableFields.map((col) => jobValue(col, job, ctx))])
        })

    return content.map((row) => row.map((field) => csvField(field, separator)).join(separator)).join('\n')
}

/** Saves the CSV like upstream (a data URI link). */
export function downloadCsv(csv: string, filename = 'print_history.csv'): void {
    const link = document.createElement('a')
    // encodeURIComponent: upstream's encodeURI left '#' in, which cut the file off at the first '#'
    link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv))
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
}
