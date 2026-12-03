<template>
    <div class="glance" :class="{ 'glance--dim': dimmed }" @pointerdown.capture="onActivity">
        <header class="glance__bar">
            <template v-if="screen === 'print'">
                <span class="glance__name">{{ printerName }}</span>
                <span class="glance__clock">{{ clock }}</span>
            </template>
            <div class="glance__actions">
                <glance-settings :settings="dimSettings" />
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Minimize2"
                    :label="$t('Ss.Glance.Leave')"
                    @click="leave" />
            </div>
        </header>

        <main class="glance__main">
            <transition name="glance-swap" mode="out-in">
                <glance-print v-if="screen === 'print'" key="print" />
                <glance-idle v-else key="idle" :now="now" :printer-name="printerName" />
            </transition>
        </main>

        <transition name="glance-swap">
            <div v-if="showHint" class="glance__hint" role="note">
                <ss-icon :icon="icons.SunMedium" :size="16" />
                <span>{{ $t('Ss.Glance.ScreenTimeoutHint') }}</span>
                <ss-button
                    icon-only
                    size="sm"
                    variant="ghost"
                    :icon="icons.X"
                    :label="$t('Ss.Glance.DismissHint')"
                    @click="dismissHint" />
            </div>
        </transition>

        <!-- wakes on click, not pointerdown: the whole tap must end on the veil, or its click lands on the button below -->
        <div class="glance__veil" aria-hidden="true" @click.stop="wake" />
    </div>
</template>

<script lang="ts">
/**
 * Glance mode: a full-screen status view for a tablet or old phone next to
 * the printer, readable from a few metres. It covers the app shell, keeps
 * the screen on (Wake Lock where the browser allows it, otherwise a hint),
 * and dims at night or when nothing happens; a tap or a printer event
 * (paused, finished, failed) brightens it. Leave with the button or Escape.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { Minimize2, SunMedium, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import GlancePrint from '@/components/glance/GlancePrint.vue'
import GlanceIdle from '@/components/glance/GlanceIdle.vue'
import GlanceSettings from '@/components/glance/GlanceSettings.vue'
import {
    GlanceDimSettings,
    glanceScreen,
    isActivePrint,
    isWakeEvent,
    normalizeDimSettings,
    shouldDim,
} from '@/components/glance/glance'
import { leaveGlance } from '@/components/glance/glanceEntry'
import { ScreenWakeLock, wakeLockAvailable } from '@/components/glance/wakeLock'

const TICK_MS = 1000
const HINT_KEY = '0xui.glance.hintDismissed'

@Component({ components: { SsButton, SsIcon, GlancePrint, GlanceIdle, GlanceSettings } })
export default class Glance extends Mixins(BaseMixin) {
    icons = { Minimize2, SunMedium, X }

    now = Date.now()
    lastWake = Date.now()
    idleSince: number | null = null
    lockState: 'unsupported' | 'pending' | 'held' | 'failed' = 'unsupported'
    hintDismissed = false
    timer: number | null = null
    wakeLock: ScreenWakeLock | null = null
    savedOverflow = ''

    get printerName(): string {
        return this.$store.state.gui.general.printername || this.$store.state.printer.hostname || ''
    }

    get filename(): string {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get screen(): 'print' | 'idle' {
        return glanceScreen(this.printer_state, this.filename)
    }

    get active(): boolean {
        return isActivePrint(this.printer_state)
    }

    get clock(): string {
        return this.formatTime(this.now)
    }

    get dimSettings(): GlanceDimSettings {
        const saved = this.$store.state.gui.glance ?? {}
        return normalizeDimSettings({
            night: saved.dimNight,
            from: saved.dimFrom,
            to: saved.dimTo,
            idleMinutes: saved.dimIdleMinutes,
        })
    }

    get dimmed(): boolean {
        return shouldDim(this.dimSettings, {
            now: new Date(this.now),
            lastWake: this.lastWake,
            idleSince: this.idleSince,
        })
    }

    get showHint(): boolean {
        return !this.hintDismissed && (this.lockState === 'unsupported' || this.lockState === 'failed')
    }

    @Watch('active', { immediate: true })
    onActiveChanged(active: boolean): void {
        this.idleSince = active ? null : Date.now()
    }

    @Watch('printer_state')
    onStateChanged(to: string, from: string): void {
        if (isWakeEvent(from, to)) this.wake()
    }

    mounted(): void {
        this.hintDismissed = this.readHintDismissed()
        this.savedOverflow = document.documentElement.style.overflow
        document.documentElement.style.overflow = 'hidden'

        this.timer = window.setInterval(() => (this.now = Date.now()), TICK_MS)
        window.addEventListener('keydown', this.onKeydown)

        this.wakeLock = new ScreenWakeLock(this.onLockChange)
        if (wakeLockAvailable()) {
            this.lockState = 'pending'
            this.wakeLock.acquire()
            document.addEventListener('visibilitychange', this.onVisibilityChange)
        }
    }

    beforeDestroy(): void {
        if (this.timer !== null) window.clearInterval(this.timer)
        window.removeEventListener('keydown', this.onKeydown)
        document.removeEventListener('visibilitychange', this.onVisibilityChange)
        this.wakeLock?.release()
        document.documentElement.style.overflow = this.savedOverflow
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {})
    }

    wake(): void {
        this.lastWake = Date.now()
        this.now = this.lastWake
    }

    /** Any press counts as activity; while dimmed, the veil takes the tap so it only wakes. */
    onActivity(): void {
        if (!this.dimmed) this.wake()
    }

    /** Released while hidden is expected (requested again on return); refused while visible needs the hint. */
    onLockChange(held: boolean): void {
        if (held) this.lockState = 'held'
        else this.lockState = document.visibilityState === 'visible' ? 'failed' : 'pending'
    }

    onVisibilityChange(): void {
        this.wakeLock?.onVisibilityChange()
        if (document.visibilityState === 'visible') this.wake()
    }

    onKeydown(e: KeyboardEvent): void {
        if (e.key !== 'Escape' || e.defaultPrevented) return
        // an open popover or dialog closes first
        if (document.querySelector('[data-ss-layer][data-open]')) return
        if (this.dimmed) {
            this.wake()
            return
        }
        this.leave()
    }

    leave(): void {
        leaveGlance(this.$router)
    }

    readHintDismissed(): boolean {
        try {
            return window.localStorage.getItem(HINT_KEY) === '1'
        } catch {
            return false
        }
    }

    dismissHint(): void {
        this.hintDismissed = true
        try {
            // per device, like the motion preference: only this tablet's screen timeout is set
            window.localStorage.setItem(HINT_KEY, '1')
        } catch {
            // storage blocked: hidden until the page reloads
        }
    }
}
</script>

<style scoped>
.glance {
    --g-ring-size: min(62vh, 40vw);
    --g-fade: calc(var(--ss-d-smooth) * 5);
    position: fixed;
    inset: 0;
    /* above the shell (sidebar 9, tab bar 7), below dialogs and kit layers (300+) */
    z-index: 50;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    padding: max(16px, env(safe-area-inset-top, 0px)) max(24px, env(safe-area-inset-right, 0px))
        max(20px, env(safe-area-inset-bottom, 0px)) max(24px, env(safe-area-inset-left, 0px));
    overflow: hidden;
    background: var(--ss-well);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
    user-select: none;
    -webkit-tap-highlight-color: transparent;
}
.glance__bar {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: var(--ss-control);
    opacity: 0.6;
    transition: opacity 0.3s ease;
}
.glance__bar:hover,
.glance__bar:focus-within {
    opacity: 1;
}
.glance__name {
    overflow: hidden;
    color: var(--ss-text);
    font-size: clamp(14px, 2.2vmin, 20px);
    font-weight: 500;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.glance__clock {
    color: var(--ss-text);
    font-size: clamp(14px, 2.2vmin, 20px);
    font-variant-numeric: tabular-nums;
}
.glance__actions {
    display: flex;
    gap: 4px;
    margin-left: auto;
}
.glance__main {
    display: grid;
    place-items: center;
    min-height: 0;
    padding: clamp(8px, 2vmin, 24px) 0;
}
.glance__hint {
    position: absolute;
    left: 0;
    right: 0;
    bottom: max(16px, env(safe-area-inset-bottom, 0px));
    display: flex;
    align-items: center;
    gap: 10px;
    width: fit-content;
    max-width: calc(100% - 32px);
    margin: 0 auto;
    padding: 6px 6px 6px 14px;
    border-radius: var(--ss-r-win);
    background: var(--ss-surface);
    box-shadow: 0 0 0 1px var(--ss-line);
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.35;
}
.glance__hint :deep(.ss-icon) {
    color: var(--ss-icon);
}

/* Night dimming: a dark veil fades in slowly; while it is up it takes the first tap */
.glance__veil {
    position: absolute;
    inset: 0;
    z-index: 1;
    background: #000;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--g-fade) ease;
}
.glance--dim .glance__veil {
    opacity: 0.72;
    pointer-events: auto;
}
.glance--dim .glance__bar {
    opacity: 0.3;
}

.glance-swap-enter-active,
.glance-swap-leave-active {
    transition:
        opacity var(--ss-d-smooth) var(--ss-e-smooth),
        transform var(--ss-d-smooth) var(--ss-e-smooth);
}
.glance-swap-enter,
.glance-swap-leave-to {
    opacity: 0;
    transform: scale(0.98);
}
.glance__hint.glance-swap-enter,
.glance__hint.glance-swap-leave-to {
    transform: translateY(8px);
}

@media (orientation: portrait) {
    .glance {
        --g-ring-size: min(72vw, 44vh);
    }
}
@media (max-width: 599px) {
    .glance {
        padding-left: max(16px, env(safe-area-inset-left, 0px));
        padding-right: max(16px, env(safe-area-inset-right, 0px));
    }
    .glance__hint {
        bottom: max(10px, env(safe-area-inset-bottom, 0px));
        font-size: 12px;
    }
}
</style>
