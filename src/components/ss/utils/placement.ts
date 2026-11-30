/**
 * Popover placement: below the trigger when it fits, otherwise above; clamped
 * into the viewport; and a transform-origin on the trigger, so the popover
 * grows out of the control that opened it.
 */

export interface Box {
    left: number
    top: number
    width: number
    height: number
}

export type PopoverAlign = 'start' | 'center' | 'end'

export interface Placement {
    left: number
    top: number
    below: boolean
    originX: number
    originY: number
}

export const POPOVER_GAP = 8
export const VIEWPORT_MARGIN = 12

export function placePopover(
    anchor: Box,
    popover: { width: number; height: number },
    viewport: { width: number; height: number },
    options: { align?: PopoverAlign; preferAbove?: boolean } = {}
): Placement {
    const align = options.align ?? 'center'
    const anchorBottom = anchor.top + anchor.height
    const fitsBelow = anchorBottom + POPOVER_GAP + popover.height <= viewport.height - VIEWPORT_MARGIN
    const fitsAbove = anchor.top - POPOVER_GAP - popover.height >= VIEWPORT_MARGIN
    const below = options.preferAbove ? !fitsAbove && fitsBelow : fitsBelow || !fitsAbove

    let top = below ? anchorBottom + POPOVER_GAP : anchor.top - POPOVER_GAP - popover.height
    top = Math.max(VIEWPORT_MARGIN, top)

    let left: number
    if (align === 'start') left = anchor.left
    else if (align === 'end') left = anchor.left + anchor.width - popover.width
    else left = anchor.left + anchor.width / 2 - popover.width / 2
    left = Math.min(Math.max(VIEWPORT_MARGIN, left), viewport.width - popover.width - VIEWPORT_MARGIN)
    left = Math.max(VIEWPORT_MARGIN, left)

    const originX = Math.min(Math.max(anchor.left + anchor.width / 2 - left, 0), popover.width)
    const originY = below ? -POPOVER_GAP : popover.height + POPOVER_GAP

    return { left, top, below, originX, originY }
}
