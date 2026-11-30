/**
 * Overlay layers: popovers, sheets, dialogs and tooltips render into
 * document.body so no panel's overflow clips them, and each newly opened
 * layer stacks above the previous one (and above Vuetify's dialogs).
 */

const BASE_Z = 300
let topZ = BASE_Z

/** The next z-index, for a layer that is being opened now. */
export function nextLayerZ(): number {
    topZ += 2
    return topZ
}

/** Resets the counter once nothing is open, so z-indices don't grow forever. */
export function releaseLayerZ(): void {
    if (!document.querySelector('[data-ss-layer][data-open]')) topZ = BASE_Z
}

export function attachToBody(el: HTMLElement): void {
    if (el.parentNode !== document.body) document.body.appendChild(el)
}

export function detach(el: HTMLElement | undefined | null): void {
    el?.parentNode?.removeChild(el)
}

/** Commits the closed state with a reflow, so the opening transition runs even in background tabs. */
export function forceReflow(el: HTMLElement): void {
    void el.offsetWidth
}

/** Mainsail's mobile breakpoint: below it, popovers become bottom sheets. */
export const SHEET_BREAKPOINT = 768

export function isSheetViewport(): boolean {
    return window.matchMedia(`(max-width: ${SHEET_BREAKPOINT - 1}px)`).matches
}

const FOCUSABLE =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function focusables(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
}

/** Keeps Tab and Shift+Tab inside `root`. */
export function trapTab(e: KeyboardEvent, root: HTMLElement): void {
    if (e.key !== 'Tab') return
    const items = focusables(root)
    if (!items.length) {
        e.preventDefault()
        return
    }
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
    }
}
