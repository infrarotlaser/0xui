/**
 * Shared bits of the temperature panel rows.
 */
import { ArrowDownToDot, Cpu, Fan, Flame, Heater, Thermometer, TriangleAlert } from 'lucide'
import type { SsIconSource } from '@/components/ss/SsIcon.vue'

/** "heater_generic chamber" -> "chamber"; "extruder" -> "extruder". */
export function shortName(fullName: string): string {
    const splits = fullName.split(' ')
    return splits.length === 1 ? splits[0] : splits[1]
}

export function sortObjectName(a: string, b: string): number {
    const nameA = shortName(a).toUpperCase()
    const nameB = shortName(b).toUpperCase()
    if (nameA < nameB) return -1
    if (nameA > nameB) return 1
    return 0
}

/** Lucide version of Mainsail's per-object icons (nozzle, radiator, fire, memory, fan, thermometer). */
export function temperatureIcon(objectName: string, canExtrude: boolean): SsIconSource {
    if (objectName.startsWith('extruder')) return canExtrude ? ArrowDownToDot : TriangleAlert
    if (objectName === 'heater_bed') return Heater
    if (objectName.startsWith('heater_generic')) return Flame
    if (objectName.startsWith('tmc')) return Cpu
    if (objectName.startsWith('temperature_fan') || objectName.startsWith('nevermore')) return Fan
    return Thermometer
}

/** Units and formatting of additional sensor values (Mainsail TemperaturePanelListItemAdditionalSensorValue). */
export function formatAdditionalValue(keyName: string, sensorType: string, raw: number | null): string {
    const output: string[] = []
    let value = raw === null ? '--' : raw.toFixed(1)

    let unitPrefix: string | null = null
    let unitSuffix: string | null = null
    if (keyName === 'gas') {
        if (sensorType === 'sgp40') unitPrefix = 'VOC'
        if (sensorType === 'bme680') unitPrefix = 'IAQ'
    }
    if (keyName === 'pressure') unitSuffix = 'hPa'
    if (keyName === 'humidity') unitSuffix = '%'
    if (keyName === 'current_z_adjust') unitSuffix = 'mm'

    if (keyName === 'current_z_adjust' && raw) {
        value = raw.toFixed(3)
        // below 0.1 mm show μm
        if (Math.abs(raw) < 0.1) {
            value = Math.round(raw * 1000).toString()
            unitSuffix = 'μm'
        }
    }
    if ((keyName.startsWith('gas') || keyName === 'voc') && raw !== null) value = raw.toFixed(0)

    if (unitPrefix) output.push(`${unitPrefix}:`)
    output.push(value)
    if (unitSuffix) output.push(unitSuffix)
    return output.join(' ')
}
