/**
 * A debounce per key: calls for different keys (e.g. ADVANCE and SMOOTH_TIME)
 * don't cancel each other. Upstream shared one @Debounce(500) per component,
 * so changing a second field within 500 ms dropped the first change.
 */
export function keyedDebounce<T>(fn: (key: string, payload: T) => void, ms: number) {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()

    const call = (key: string, payload: T): void => {
        const pending = timers.get(key)
        if (pending) clearTimeout(pending)
        timers.set(
            key,
            setTimeout(() => {
                timers.delete(key)
                fn(key, payload)
            }, ms)
        )
    }

    call.cancel = (): void => {
        timers.forEach((timer) => clearTimeout(timer))
        timers.clear()
    }

    return call
}
