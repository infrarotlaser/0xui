/**
 * Shared bits of the status card's lists (recent files, history, job queue).
 */
import { CircleCheck, CircleX, Clock, TriangleAlert } from 'lucide'
import type { SsIconSource } from '@/components/ss/SsIcon.vue'
import { FileStateFileThumbnail, FileStateGcodefile } from '@/store/files/types'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import { thumbnailBigMin, thumbnailSmallMax, thumbnailSmallMin } from '@/store/variables'
import { escapePath } from '@/plugins/helpers'

export type StatusTone = 'accent' | 'success' | 'danger' | 'warning'

/** Lucide version of Mainsail's convertPrintStatusIcon / convertPrintStatusIconColor. */
export function printStatusIcon(status: string): { icon: SsIconSource; tone: StatusTone } {
    switch (status) {
        case 'in_progress':
            return { icon: Clock, tone: 'accent' }
        case 'completed':
            return { icon: CircleCheck, tone: 'success' }
        case 'cancelled':
            return { icon: CircleX, tone: 'danger' }
        default:
            return { icon: TriangleAlert, tone: 'warning' }
    }
}

/** The job queue's duration format: days, hours, minutes; seconds only below an hour. */
export function formatQueueTime(totalSeconds: number): string {
    if (!totalSeconds) return '--'

    const output: string[] = []
    const days = Math.floor(totalSeconds / (3600 * 24))
    if (days) {
        totalSeconds %= 3600 * 24
        output.push(days + 'd')
    }

    const hours = Math.floor(totalSeconds / 3600)
    totalSeconds %= 3600
    if (hours) output.push(hours + 'h')

    const minutes = Math.floor(totalSeconds / 60)
    if (minutes) output.push(minutes + 'm')

    if (hours > 0) return output.join(' ')

    const seconds = totalSeconds % 60
    if (seconds) output.push(seconds.toFixed(0) + 's')

    return output.join(' ')
}

export function isSmallThumbnail(thumb: FileStateFileThumbnail): boolean {
    return (
        thumb.width >= thumbnailSmallMin &&
        thumb.width <= thumbnailSmallMax &&
        thumb.height >= thumbnailSmallMin &&
        thumb.height <= thumbnailSmallMax
    )
}

/** Thumbnail URLs of a G-code file or queued job (Mainsail GcodefilesThumbnail rules). */
export function gcodeThumbnails(
    item: FileStateGcodefile | ServerJobQueueStateJob,
    apiUrl: string
): { small: string | null; big: string | null } {
    const thumbnails = ('thumbnails' in item ? item.thumbnails : item.metadata?.thumbnails) ?? []

    let timestamp = 0
    if ('modified' in item && typeof item.modified?.getTime === 'function') timestamp = item.modified.getTime()
    else if ('metadata' in item && typeof item.metadata?.modified?.getTime === 'function')
        timestamp = item.metadata.modified.getTime()

    let fullFilename = item.filename
    if ('full_filename' in item) fullFilename = item.full_filename
    const subdirectory = fullFilename.includes('/')
        ? escapePath(fullFilename.substring(0, fullFilename.lastIndexOf('/'))).replace(/^\//, '')
        : null

    const url = (thumb: FileStateFileThumbnail | undefined): string | null => {
        if (!thumb || !('relative_path' in thumb)) return null
        const parts = [apiUrl, 'server/files/gcodes']
        if (subdirectory !== null) parts.push(subdirectory)
        parts.push(escapePath(thumb.relative_path))
        return `${parts.join('/')}?timestamp=${timestamp}`
    }

    return {
        small: url(thumbnails.find(isSmallThumbnail)),
        big: url(thumbnails.find((thumb) => thumb.width >= thumbnailBigMin)),
    }
}

export interface QueueSums {
    count: number
    filamentLength: number
    filamentWeight: number
    estimatedTime: number
    filamentLengthText: string | null
    filamentWeightText: string | null
}

/** Totals of queued jobs, each counted as often as it is queued. */
export function queueSums(jobs: ServerJobQueueStateJob[]): QueueSums {
    let count = 0
    let filamentLength = 0
    let filamentWeight = 0
    let estimatedTime = 0

    for (const job of jobs) {
        const n = (job.combinedIds?.length ?? 0) + 1
        count += n
        filamentLength += (job.metadata?.filament_total ?? 0) * n
        filamentWeight += (job.metadata?.filament_weight_total ?? 0) * n
        estimatedTime += (job.metadata?.estimated_time ?? 0) * n
    }

    let filamentLengthText: string | null = null
    if (filamentLength >= 1000) filamentLengthText = (filamentLength / 1000).toFixed(1) + ' m'
    else if (filamentLength) filamentLengthText = filamentLength.toFixed(0) + ' mm'

    let filamentWeightText: string | null = null
    if (filamentWeight >= 1000) filamentWeightText = (filamentWeight / 1000).toFixed(1) + ' kg'
    else if (filamentWeight) filamentWeightText = filamentWeight.toFixed(0) + ' g'

    return { count, filamentLength, filamentWeight, estimatedTime, filamentLengthText, filamentWeightText }
}
