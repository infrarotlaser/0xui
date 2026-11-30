/**
 * Mainsail's slider lock on touch devices (uiSettings.lockSlidersOnTouchDevices):
 * sliders start locked, the lock button opens them, and after a change they
 * lock again once lockSlidersDelay seconds pass. Touching the slider again
 * cancels the pending relock.
 */
import Vue from 'vue'
import Component from 'vue-class-component'
import { Watch } from 'vue-property-decorator'

@Component
export default class SliderLockMixin extends Vue {
    isLocked = false
    lockTimeout: ReturnType<typeof setTimeout> | null = null

    get lockSliders(): boolean {
        return this.$store.state.gui.uiSettings.lockSlidersOnTouchDevices
    }

    get lockSlidersDelay(): number {
        return this.$store.state.gui.uiSettings.lockSlidersDelay
    }

    get lockAvailable(): boolean {
        return this.lockSliders && this.isTouch
    }

    get isTouch(): boolean {
        // Same rule as BaseMixin.isTouchDevice (Windows 10 can report 256 touch points)
        return 'ontouchstart' in window || (navigator.maxTouchPoints > 0 && navigator.maxTouchPoints !== 256)
    }

    @Watch('lockSliders', { immediate: true })
    lockSlidersChanged(): void {
        this.isLocked = this.lockSliders && this.isTouch
    }

    beforeDestroy(): void {
        this.resetLockTimer()
    }

    startLockTimer(): void {
        const t = this.lockSlidersDelay
        if (!this.isTouch || !this.lockSliders || t <= 0) return
        this.resetLockTimer()
        this.lockTimeout = setTimeout(() => (this.isLocked = true), t * 1000)
    }

    resetLockTimer(): void {
        if (this.lockTimeout) clearTimeout(this.lockTimeout)
        this.lockTimeout = null
    }
}
