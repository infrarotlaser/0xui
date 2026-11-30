/** Validation message for a job queue count field ('' when valid). */
export function countError(value: string, t: (key: string) => string): string {
    if (!value) return t('JobQueue.InvalidCountEmpty')
    if (!(parseInt(value, 10) > 0)) return t('JobQueue.InvalidCountGreaterZero')
    return ''
}
