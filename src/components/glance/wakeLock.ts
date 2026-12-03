/**
 * Keeps the screen on with the Screen Wake Lock API. Browsers offer it only in
 * secure contexts (https or localhost), so over plain http on the LAN the page
 * shows a hint instead. The browser releases the lock whenever the page is
 * hidden, so it is requested again when the page becomes visible.
 */

interface WakeLockSentinelLike {
    released: boolean
    release(): Promise<void>
    addEventListener(type: 'release', listener: () => void): void
}

interface WakeLockLike {
    request(type: 'screen'): Promise<WakeLockSentinelLike>
}

export function wakeLockAvailable(
    nav: Navigator | undefined = typeof navigator === 'undefined' ? undefined : navigator,
    secure: boolean = typeof window !== 'undefined' && window.isSecureContext
): boolean {
    return !!nav && 'wakeLock' in nav && secure
}

export class ScreenWakeLock {
    private sentinel: WakeLockSentinelLike | null = null
    private wanted = false

    /** Called with whether the screen is held on now. */
    constructor(private readonly onChange: (held: boolean) => void = () => {}) {}

    get supported(): boolean {
        return wakeLockAvailable()
    }

    async acquire(): Promise<boolean> {
        this.wanted = true
        if (!this.supported) return false
        if (this.sentinel && !this.sentinel.released) return true
        if (document.visibilityState !== 'visible') return false

        try {
            const lock = (navigator as Navigator & { wakeLock: WakeLockLike }).wakeLock
            const sentinel = await lock.request('screen')
            this.sentinel = sentinel
            sentinel.addEventListener('release', () => {
                if (this.sentinel === sentinel) this.sentinel = null
                this.onChange(false)
            })
            this.onChange(true)
            return true
        } catch {
            // refused (battery saver, permissions policy): the hint covers it
            this.onChange(false)
            return false
        }
    }

    async release(): Promise<void> {
        this.wanted = false
        const sentinel = this.sentinel
        this.sentinel = null
        if (sentinel && !sentinel.released) await sentinel.release().catch(() => {})
    }

    /** For visibilitychange: the lock was dropped while hidden. */
    onVisibilityChange(): void {
        if (this.wanted && document.visibilityState === 'visible') this.acquire()
    }
}
