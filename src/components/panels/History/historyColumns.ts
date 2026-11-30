/**
 * The history list's columns (Mainsail HistoryListPanel.headers): fixed
 * columns, configurable ones, then one per Moonraker [sensor] history field
 * (hidden by default); visibility follows view.history.hideColums.
 */
import { HistoryListPanelCol } from '@/store/server/history/types'

type T = (key: string) => string

interface HistoryField {
    desc: string
    name: string
}

export function historyHeaders(t: T, historyFields: HistoryField[], hideColums: string[]): HistoryListPanelCol[] {
    const col = (
        text: string,
        value: string,
        outputType?: HistoryListPanelCol['outputType'],
        configable = true
    ): HistoryListPanelCol => ({ text, value, align: 'left', configable, visible: true, outputType })

    const headers: HistoryListPanelCol[] = [
        { text: '', value: '', align: 'left', configable: false, visible: true, filterable: false },
        col(t('History.Filename'), 'filename', undefined, false),
        { text: '', value: 'status', align: 'left', configable: false, visible: true, filterable: false },
        col(t('History.Filesize'), 'size', 'filesize'),
        col(t('History.LastModified'), 'modified', 'date'),
        col(t('History.StartTime'), 'start_time', 'date'),
        col(t('History.EndTime'), 'end_time', 'date'),
        col(t('History.EstimatedTime'), 'estimated_time', 'time'),
        col(t('History.PrintTime'), 'print_duration', 'time'),
        col(t('History.TotalTime'), 'total_duration', 'time'),
        col(t('History.FilamentCalc'), 'filament_total', 'length'),
        col(t('History.FilamentUsed'), 'filament_used', 'length'),
        col(t('History.FirstLayerExtTemp'), 'first_layer_extr_temp', 'temp'),
        col(t('History.FirstLayerBedTemp'), 'first_layer_bed_temp', 'temp'),
        col(t('History.FirstLayerHeight'), 'first_layer_height', 'length'),
        col(t('History.LayerHeight'), 'layer_height', 'length'),
        col(t('History.ObjectHeight'), 'object_height', 'length'),
        col(t('History.Slicer'), 'slicer'),
    ]

    historyFields.forEach((sensor) => {
        headers.push({ text: sensor.desc, value: sensor.name, align: 'left', configable: true, visible: false })
    })

    headers.forEach((header) => {
        if (header.visible && hideColums.includes(header.value)) header.visible = false
        else if (!header.visible && !hideColums.includes(header.value)) header.visible = true
    })

    return headers
}
