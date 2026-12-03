<template>
    <span v-if="mode" class="hh">
        <button
            v-if="mode === 'calibrating' || mode === 'result'"
            type="button"
            class="hh__btn"
            :aria-label="badgeText + ': ' + formatName"
            @click="openDialog">
            <ss-badge tone="accent" dot :pulse="mode === 'calibrating'">
                <span class="hh__label">{{ badgeText }}</span>
            </ss-badge>
        </button>
        <ss-popover v-else :width="300" align="start" :label="title">
            <template #activator="{ on, attrs }">
                <button
                    type="button"
                    class="hh__btn"
                    :aria-label="badgeText + ': ' + formatName"
                    :title="badgeText"
                    v-bind="attrs"
                    v-on="on">
                    <ss-badge tone="warning">
                        <template #icon><ss-icon :icon="badgeIcon" :size="12" /></template>
                        <span class="hh__label">{{ badgeText }}</span>
                    </ss-badge>
                </button>
            </template>
            <template #default="{ close }">
                <div class="hh-pop">
                    <div class="hh-pop__head">
                        <ss-icon :icon="badgeIcon" :size="16" class="hh-pop__icon" />
                        <span class="hh-pop__title">{{ title }}</span>
                    </div>
                    <p class="hh-pop__text">{{ explanation }}</p>
                    <dl class="hh-pop__stats">
                        <template v-if="health.status === 'oscillating'">
                            <div>
                                <dt>{{ $t('Ss.HeaterHealth.Swing') }}</dt>
                                <dd>±{{ health.amplitude.toFixed(1) }} °C</dd>
                            </div>
                            <div>
                                <dt>{{ $t('Ss.HeaterHealth.Period') }}</dt>
                                <dd>{{ health.period.toFixed(0) }} s</dd>
                            </div>
                        </template>
                        <div>
                            <dt>{{ $t('Ss.HeaterHealth.MeanOffset') }}</dt>
                            <dd>{{ signed(health.offset) }} °C</dd>
                        </div>
                        <div v-if="health.meanPower !== null">
                            <dt>{{ $t('Ss.HeaterHealth.Power') }}</dt>
                            <dd>{{ Math.round(health.meanPower * 100) }} %</dd>
                        </div>
                    </dl>
                    <div class="hh-pop__actions">
                        <ss-button variant="primary" size="sm" :icon="icons.SlidersHorizontal" @click="tunePid(close)">
                            {{ $t('Ss.HeaterHealth.TunePid') }}
                        </ss-button>
                    </div>
                </div>
            </template>
        </ss-popover>
    </span>
</template>

<script lang="ts">
/**
 * The heater health badge of a heater row. A calm warning when the heater does not hold its
 * target (see plugins/heaterHealth), opening a popover that explains it and offers a PID
 * calibration; while that heater is being calibrated, or its new values wait to be saved, an
 * accent badge that opens the calibration dialog. Re-evaluated as history arrives (1 sample/s).
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { Activity, ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide'
import { analyzeHeater, HeaterHealth, HeaterSample } from '@/plugins/heaterHealth'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import {
    hasLiveResult,
    isCalibrating,
    openPidCalibration,
    pidCalibration,
} from '@/components/panels/Temperature/pidCalibration'

/** History handed to the detector, seconds. */
const HISTORY = 300

@Component({ components: { SsBadge, SsButton, SsIcon, SsPopover } })
export default class TemperaturePanelHeaterHealth extends Vue {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly formatName: string

    icons = { SlidersHorizontal }

    get samples(): HeaterSample[] {
        const source: PrinterTempHistoryStateSourceEntry[] = this.$store.state.printer?.tempHistory?.source ?? []
        const name = this.objectName
        return source.slice(-HISTORY).map((entry) => ({
            time: entry.date.getTime() / 1000,
            temperature: entry[`${name}-temperature`] as number | null,
            target: entry[`${name}-target`] as number | null,
            power: entry[`${name}-power`] as number | null,
        }))
    }

    get health(): HeaterHealth {
        return analyzeHeater(this.samples)
    }

    get calibrating(): boolean {
        return isCalibrating(this.objectName)
    }

    get settings(): Record<string, unknown> {
        return this.$store.state.printer?.configfile?.settings?.[this.objectName.toLowerCase()] ?? {}
    }

    /** A result for this heater that is not saved yet (and not lost to a restart). */
    get hasResult(): boolean {
        return hasLiveResult(this.objectName) && !this.resultSaved
    }

    get resultSaved(): boolean {
        const result = pidCalibration.result
        if (!result) return false
        const s = this.settings
        const same = (a: unknown, b: number) => Math.abs(Number(a) - b) < 0.0005
        return same(s.pid_kp, result.kp) && same(s.pid_ki, result.ki) && same(s.pid_kd, result.kd)
    }

    /** The advice is about PID: a watermark (or MPC) heater swings or sits off target by design. */
    get usesPid(): boolean {
        return String(this.settings.control ?? 'pid').toLowerCase() === 'pid'
    }

    get mode(): 'calibrating' | 'result' | 'warning' | null {
        if (this.calibrating) return 'calibrating'
        if (this.hasResult) return 'result'
        if (this.usesPid && (this.health.status === 'oscillating' || this.health.status === 'offset')) return 'warning'
        return null
    }

    get below(): boolean {
        return this.health.offset < 0
    }

    get badgeIcon(): SsIconSource {
        if (this.health.status === 'oscillating') return Activity
        return this.below ? ArrowDown : ArrowUp
    }

    get badgeText(): string {
        if (this.mode === 'calibrating') return this.$t('Ss.HeaterHealth.Calibrating').toString()
        if (this.mode === 'result') return this.$t('Ss.HeaterHealth.NewValues').toString()
        if (this.health.status === 'oscillating') return this.$t('Ss.HeaterHealth.Unsteady').toString()
        return this.$t('Ss.HeaterHealth.OffTarget').toString()
    }

    get title(): string {
        return this.$t('Ss.HeaterHealth.NotHolding').toString()
    }

    get fullPower(): boolean {
        return this.below && (this.health.meanPower ?? 0) >= 0.95
    }

    get explanation(): string {
        const h = this.health
        const params = {
            name: this.formatName,
            target: Math.round(h.target ?? 0),
            amplitude: h.amplitude.toFixed(1),
            offset: Math.abs(h.offset).toFixed(1),
        }
        if (h.status === 'oscillating') return this.$t('Ss.HeaterHealth.SwingText', params).toString()
        if (this.fullPower) return this.$t('Ss.HeaterHealth.FullPowerText', params).toString()
        if (this.below) return this.$t('Ss.HeaterHealth.BelowText', params).toString()
        return this.$t('Ss.HeaterHealth.AboveText', params).toString()
    }

    signed(value: number): string {
        return `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toFixed(1)}`
    }

    openDialog(): void {
        openPidCalibration(this.objectName)
    }

    tunePid(close: () => void): void {
        close()
        openPidCalibration(this.objectName)
    }
}
</script>

<style scoped>
.hh {
    display: inline-flex;
    flex: none;
    min-width: 0;
}
.hh__btn {
    display: inline-flex;
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-pill);
    background: none;
    cursor: pointer;
}
.hh__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
/* On narrow cards the badge keeps only its icon (or dot) */
@container (max-width: 395px) {
    .hh__label {
        display: none;
    }
    .hh__btn :deep(.ss-badge) {
        gap: 0;
        padding: 0 5px;
    }
}
.hh-pop {
    display: grid;
    gap: 10px;
    padding: 14px 16px 16px;
    font-family: var(--ss-font);
}
.hh-pop__head {
    display: flex;
    align-items: center;
    gap: 8px;
}
.hh-pop__icon {
    color: var(--ss-warning-text);
}
.hh-pop__title {
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
}
.hh-pop__text {
    margin: 0;
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.45;
}
.hh-pop__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: 0;
}
.hh-pop__stats dt {
    color: var(--ss-text-faint);
    font-size: 11px;
}
.hh-pop__stats dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.hh-pop__actions {
    display: flex;
    justify-content: flex-end;
}
</style>
