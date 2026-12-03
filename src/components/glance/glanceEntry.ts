/**
 * Entering and leaving the glance view. Fullscreen must be requested in the
 * click that opens it (browsers allow it only from a user gesture), and on
 * the whole document, so popovers attached to <body> stay visible.
 */
import VueRouter from 'vue-router'

export const GLANCE_PATH = '/glance'

let returnPath = '/'

export function openGlance(router: VueRouter, from: string): void {
    returnPath = from && from !== GLANCE_PATH ? from : '/'
    const root = document.documentElement
    if (document.fullscreenEnabled && !document.fullscreenElement && root.requestFullscreen) {
        root.requestFullscreen().catch(() => {
            // refused (iPhone Safari, kiosk browsers): the view still covers the window
        })
    }
    router.push(GLANCE_PATH).catch(() => {})
}

/** The glance page leaves fullscreen itself when it closes, also on the browser's back button. */
export function leaveGlance(router: VueRouter): void {
    router.push(returnPath).catch(() => {})
    returnPath = '/'
}
