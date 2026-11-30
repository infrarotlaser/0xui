import {
    Box,
    Clapperboard,
    FolderOpen,
    Grid3x3,
    History,
    LayoutDashboard,
    LayoutGrid,
    SquareTerminal,
    Video,
    Wrench,
} from 'lucide'
import type { SsIconSource } from '@/components/ss/SsIcon.vue'
import type { NaviPoint } from '@/components/mixins/navigation'

/** Lucide icons for Mainsail's routes, keyed by path. */
const ROUTE_ICONS: Record<string, SsIconSource> = {
    '/': LayoutDashboard,
    '/allPrinters': LayoutGrid,
    '/cam': Video,
    '/console': SquareTerminal,
    '/heightmap': Grid3x3,
    '/files': FolderOpen,
    '/viewer': Box,
    '/history': History,
    '/timelapse': Clapperboard,
    '/config': Wrench,
}

/** The icon for a navigation entry: Lucide for known routes, the entry's own SVG path otherwise (navi.json links). */
export function naviIcon(point: NaviPoint): SsIconSource {
    if (point.to && point.to in ROUTE_ICONS) return ROUTE_ICONS[point.to]
    return point.icon
}
