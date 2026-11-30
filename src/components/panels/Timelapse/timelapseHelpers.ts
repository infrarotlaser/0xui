/**
 * Timestamp for zipped timelapse downloads, e.g. "20261130-224507".
 * Upstream used getMonth() (0-based) without padding, so November 30 at
 * 22:45:07 became "20261030-22457".
 */
export function zipTimestamp(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0')
    return (
        `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
        `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
    )
}
