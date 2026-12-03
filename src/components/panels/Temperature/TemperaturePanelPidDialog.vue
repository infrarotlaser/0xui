<template>
    <div v-if="isHost" class="pid-host">
        <ss-dialog
            :value="state.open"
            :title="$t('Ss.HeaterHealth.DialogTitle')"
            :width="440"
            card-class="pid-calibration-dialog"
            @input="state.open = $event">
            <template #icon><ss-icon :icon="icons.SlidersHorizontal" :size="18" class="pid__titleicon" /></template>

            <!-- Setup -->
            <div v-if="state.phase === 'setup'" class="pid">
                <ss-select
                    :value="state.heater"
                    :items="heaterItems"
                    :label="$t('Ss.HeaterHealth.Heater')"
                    :menu-width="260"
                    @input="selectHeater" />
                <ss-text-field
                    :value="state.target"
                    :label="$t('Ss.HeaterHealth.Target')"
                    inputmode="decimal"
                    :error="targetError"
                    :hint="targetHint"
                    @input="editTarget">
                    <template #append><span class="pid__unit">°C</span></template>
                </ss-text-field>
                <div v-if="fanAvailable" class="pid__fan">
                    <div class="pid__fanrow">
                        <div class="pid__fantext">
                            <span class="pid__fanlabel">{{ $t('Ss.HeaterHealth.Fan') }}</span>
                            <span class="pid__fanhint">{{ $t('Ss.HeaterHealth.FanHint') }}</span>
                        </div>
                        <ss-toggle v-model="state.fanOn" :label="$t('Ss.HeaterHealth.Fan')" />
                    </div>
                    <div v-if="state.fanOn" class="pid__slider">
                        <ss-slider
                            :value="state.fanPercent"
                            :min="0"
                            :max="100"
                            :step="5"
                            :label="$t('Ss.HeaterHealth.FanSpeed')"
                            @input="state.fanPercent = $event" />
                        <span class="pid__pct">{{ state.fanPercent }} %</span>
                    </div>
                </div>
                <div class="pid__note">
                    <ss-icon :icon="icons.Timer" :size="16" class="pid__noteicon" />
                    <p>{{ $t('Ss.HeaterHealth.DurationText') }}</p>
                </div>
                <p v-if="printerIsPrinting" class="pid__blocked" role="status">
                    {{ $t('Ss.HeaterHealth.BlockedWhilePrinting') }}
                </p>
            </div>

            <!-- Running -->
            <div v-else-if="state.phase === 'running'" class="pid">
                <div class="pid__status">
                    <ss-spinner :size="16" />
                    <span>{{ $t('Ss.HeaterHealth.RunningText', { name: runName, target: state.runTarget }) }}</span>
                </div>
                <dl class="pid__live">
                    <div>
                        <dt>{{ $t('Ss.HeaterHealth.Elapsed') }}</dt>
                        <dd>{{ elapsed }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('Ss.HeaterHealth.Temperature') }}</dt>
                        <dd>{{ liveTemperature }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('Ss.HeaterHealth.Power') }}</dt>
                        <dd>{{ livePower }}</dd>
                    </div>
                </dl>
                <temperature-panel-pid-sparkline
                    :object-name="state.runHeater"
                    :color="runColor"
                    :target="state.runTarget"
                    :label="$t('Ss.HeaterHealth.ChartLabel', { name: runName })" />
                <div class="pid__note">
                    <ss-icon :icon="icons.Info" :size="16" class="pid__noteicon" />
                    <p>{{ $t('Ss.HeaterHealth.RunningNote') }}</p>
                </div>
            </div>

            <!-- Done -->
            <div v-else-if="state.phase === 'done'" class="pid">
                <div class="pid__status pid__status--ok">
                    <ss-icon :icon="icons.CircleCheck" :size="16" />
                    <span>{{ $t('Ss.HeaterHealth.DoneText', { name: runName, time: elapsed }) }}</span>
                </div>
                <table class="pid__table">
                    <thead>
                        <tr>
                            <th scope="col">
                                <span class="pid__sr">{{ $t('Ss.HeaterHealth.Parameter') }}</span>
                            </th>
                            <th scope="col">{{ $t('Ss.HeaterHealth.Before') }}</th>
                            <th scope="col">{{ $t('Ss.HeaterHealth.New') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="row in valueRows" :key="row.key">
                            <th scope="row">{{ row.label }}</th>
                            <td>{{ row.old }}</td>
                            <td class="pid__new">{{ row.value }}</td>
                        </tr>
                    </tbody>
                </table>
                <p v-if="resultSaved" class="pid__saved" role="status">
                    <ss-icon :icon="icons.CircleCheck" :size="16" />
                    {{ $t('Ss.HeaterHealth.SavedText') }}
                </p>
                <p v-else-if="state.saveSent" class="pid__muted" role="status">
                    {{ $t('Ss.HeaterHealth.SavingText') }}
                </p>
                <div v-else-if="state.restarted" class="pid__note">
                    <ss-icon :icon="icons.Info" :size="16" class="pid__noteicon" />
                    <p>{{ $t('Ss.HeaterHealth.LostText') }}</p>
                </div>
                <div v-else class="pid__note pid__note--warn">
                    <ss-icon :icon="icons.TriangleAlert" :size="16" class="pid__noteicon" />
                    <p>{{ $t('Ss.HeaterHealth.SaveWarning') }}</p>
                </div>
                <p v-if="state.saveError" class="pid__error" role="alert">
                    {{ $t('Ss.HeaterHealth.SaveFailed', { error: state.saveError }) }}
                </p>
            </div>

            <!-- Failed -->
            <div v-else class="pid">
                <div class="pid__status pid__status--bad">
                    <ss-icon :icon="icons.CircleAlert" :size="16" />
                    <span>{{ $t('Ss.HeaterHealth.FailedTitle') }}</span>
                </div>
                <p class="pid__text">{{ failureText }}</p>
            </div>

            <template #actions>
                <template v-if="state.phase === 'setup'">
                    <ss-button variant="ghost" @click="state.open = false">{{ $t('Buttons.Cancel') }}</ss-button>
                    <ss-button variant="primary" :icon="icons.Play" :disabled="!canStart" @click="showConfirm = true">
                        {{ $t('Ss.HeaterHealth.Start') }}
                    </ss-button>
                </template>
                <template v-else-if="state.phase === 'running'">
                    <ss-button variant="primary" @click="state.open = false">{{ $t('Buttons.Close') }}</ss-button>
                </template>
                <template v-else-if="state.phase === 'done'">
                    <ss-button variant="ghost" @click="reset">{{ $t('Ss.HeaterHealth.NewCalibration') }}</ss-button>
                    <ss-button
                        v-if="resultSaved || (state.restarted && !state.saveSent)"
                        variant="primary"
                        @click="state.open = false">
                        {{ $t('Buttons.Close') }}
                    </ss-button>
                    <template v-else>
                        <ss-button variant="ghost" @click="state.open = false">
                            {{ $t('Ss.HeaterHealth.Later') }}
                        </ss-button>
                        <ss-button
                            variant="primary"
                            :icon="icons.Save"
                            :loading="state.saveSent"
                            :disabled="printerIsPrinting"
                            @click="saveConfig">
                            {{ $t('Ss.HeaterHealth.SaveRestart') }}
                        </ss-button>
                    </template>
                </template>
                <template v-else>
                    <ss-button variant="ghost" @click="state.open = false">{{ $t('Buttons.Close') }}</ss-button>
                    <ss-button variant="primary" :icon="icons.RotateCcw" @click="reset">
                        {{ $t('Ss.HeaterHealth.TryAgain') }}
                    </ss-button>
                </template>
            </template>
        </ss-dialog>

        <ss-confirm-dialog
            v-model="showConfirm"
            :title="$t('Ss.HeaterHealth.ConfirmTitle')"
            :text="confirmText"
            :action-label="$t('Ss.HeaterHealth.Start')"
            :action-icon="icons.Play"
            :width="400"
            @action="start" />
    </div>
</template>

<script lang="ts">
/**
 * Guided PID calibration: pick a heater and target (and, for an extruder, the part-cooling fan
 * speed), confirm, then PID_CALIBRATE runs while the dialog shows the elapsed time and the live
 * temperature. The result is shown next to the current values; SAVE_CONFIG (which restarts
 * Klipper) only goes out on its own button. Starting is blocked while printing or paused.
 * The run lives in pidCalibration.ts, so the dialog can close and reopen on it. Mount once.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { CircleAlert, CircleCheck, Info, Play, RotateCcw, Save, SlidersHorizontal, Timer, TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import { pidCalibrationScript, PidValues } from '@/plugins/heaterHealth'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import TemperaturePanelPidSparkline from '@/components/panels/Temperature/TemperaturePanelPidSparkline.vue'
import { shortName } from '@/components/panels/Temperature/temperatureHelpers'
import {
    markPidFailed,
    markPidRunning,
    pidCalibration,
    resetPidCalibration,
    watchPidCalibration,
} from '@/components/panels/Temperature/pidCalibration'

/** Only one mounted dialog shows the run. */
let hostCount = 0
let hostUid: number | null = null

/** Klipper's message from a rejected request; null when the connection failed instead. */
function klipperError(e: unknown): string | null {
    if (e instanceof Error || !e || typeof e !== 'object') return null
    return String((e as { message?: unknown }).message ?? '')
}

interface PidRow {
    key: string
    label: string
    old: string
    value: string
}

@Component({
    components: {
        SsButton,
        SsConfirmDialog,
        SsDialog,
        SsIcon,
        SsSelect,
        SsSlider,
        SsSpinner,
        SsTextField,
        SsToggle,
        TemperaturePanelPidSparkline,
    },
})
export default class TemperaturePanelPidDialog extends Mixins(BaseMixin) {
    icons = { CircleAlert, CircleCheck, Info, Play, RotateCcw, Save, SlidersHorizontal, Timer, TriangleAlert }
    state = pidCalibration
    showConfirm = false
    now = Date.now()
    uid = ++hostCount
    isHost = false
    timer: number | null = null

    get heaters(): string[] {
        const heaters: string[] = this.$store.state.printer?.heaters?.available_heaters ?? []
        return heaters.filter((name) => !shortName(name).startsWith('_'))
    }

    get heaterItems(): { text: string; value: string }[] {
        return this.heaters.map((name) => ({ text: convertName(shortName(name)), value: name }))
    }

    settingsOf(heater: string | null): Record<string, unknown> {
        if (!heater) return {}
        return this.$store.state.printer?.configfile?.settings?.[heater.toLowerCase()] ?? {}
    }

    get minTemp(): number {
        return Math.max(1, Number(this.settingsOf(this.state.heater).min_temp ?? 0))
    }

    get maxTemp(): number {
        return Number(this.settingsOf(this.state.heater).max_temp ?? 0) || 300
    }

    get isExtruder(): boolean {
        return (this.state.heater ?? '').startsWith('extruder')
    }

    get fanAvailable(): boolean {
        return this.isExtruder && 'fan' in (this.$store.state.printer ?? {})
    }

    get targetValue(): number {
        const text = String(this.state.target).trim().replace(',', '.')
        return text === '' ? NaN : Number(text)
    }

    get targetError(): string {
        const t = this.targetValue
        if (Number.isFinite(t) && t >= this.minTemp && t <= this.maxTemp) return ''
        return this.$t('Ss.HeaterHealth.TargetRange', { min: this.minTemp, max: this.maxTemp }).toString()
    }

    /** PID_CALIBRATE overshoots its target; close to max_temp that can shut Klipper down. */
    get targetHint(): string {
        if (this.targetError || this.targetValue <= this.maxTemp - 15) return ''
        return this.$t('Ss.HeaterHealth.TargetNearMax', { max: this.maxTemp }).toString()
    }

    get canStart(): boolean {
        return !!this.state.heater && !this.targetError && !this.printerIsPrinting && this.klipperReadyForGui
    }

    get script(): string[] {
        const fan = this.fanAvailable && this.state.fanOn ? this.state.fanPercent : null
        return pidCalibrationScript(shortName(this.state.heater ?? ''), this.targetValue, fan)
    }

    get confirmText(): string {
        const text = this.$t('Ss.HeaterHealth.ConfirmText', {
            name: convertName(shortName(this.state.heater ?? '')),
            target: Math.round(this.targetValue),
        })
        return `${text}\n\n${this.script.join('\n')}`
    }

    get runName(): string {
        return convertName(shortName(this.state.runHeater ?? ''))
    }

    get runColor(): string {
        return this.$store.getters['printer/tempHistory/getDatasetColor'](this.state.runHeater ?? '') ?? '#ffffff'
    }

    get runObject(): { temperature?: number; power?: number } {
        return this.$store.state.printer?.[this.state.runHeater ?? ''] ?? {}
    }

    get liveTemperature(): string {
        const t = this.runObject.temperature
        return typeof t === 'number' ? `${t.toFixed(1)} °C` : '--'
    }

    /** The relay test switches the heater between full power and off; Klipper's target follows. */
    get livePower(): string {
        const p = this.runObject.power
        return typeof p === 'number' ? `${Math.round(p * 100)} %` : '--'
    }

    get elapsed(): string {
        const start = this.state.startedAt
        if (start === null) return '0:00'
        const end = this.state.endedAt ?? this.now
        const s = Math.max(0, Math.floor((end - start) / 1000))
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
    }

    get valueRows(): PidRow[] {
        const result = this.state.result
        const old = this.state.oldValues
        const fmt = (v: number | undefined) => (typeof v === 'number' ? v.toFixed(3) : '—')
        return (['kp', 'ki', 'kd'] as (keyof PidValues)[]).map((key) => ({
            key,
            label: `pid_${key.charAt(0).toUpperCase()}${key.slice(1)}`,
            old: fmt(old?.[key]),
            value: fmt(result?.[key]),
        }))
    }

    /** Klipper reports the calibrated values as its config: they were saved. */
    get resultSaved(): boolean {
        const result = this.state.result
        if (!result) return false
        const s = this.settingsOf(this.state.runHeater)
        const same = (a: unknown, b: number) => Math.abs(Number(a) - b) < 0.0005
        return same(s.pid_kp, result.kp) && same(s.pid_ki, result.ki) && same(s.pid_kd, result.kd)
    }

    get failureText(): string {
        if (this.state.failure === 'klipper') return this.$t('Ss.HeaterHealth.KlipperStopped').toString()
        return this.state.error ?? ''
    }

    @Watch('state.heater', { immediate: true })
    onHeaterChanged(): void {
        if (!this.state.heater || !this.heaters.includes(this.state.heater)) {
            this.state.heater = this.heaters[0] ?? null
            this.state.targetEdited = false
        }
        if (!this.state.targetEdited) this.state.target = String(this.defaultTarget(this.state.heater))
    }

    @Watch('state.open')
    onOpenChanged(open: boolean): void {
        // a closed dialog that opens on the form picks up a target set meanwhile
        if (open && this.state.phase === 'setup' && !this.state.targetEdited)
            this.state.target = String(this.defaultTarget(this.state.heater))
    }

    created(): void {
        if (hostUid === null) {
            hostUid = this.uid
            this.isHost = true
        }
        watchPidCalibration(this.$store)
    }

    mounted(): void {
        this.timer = window.setInterval(() => {
            if (this.state.open && this.state.phase === 'running') this.now = Date.now()
        }, 1000)
    }

    beforeDestroy(): void {
        if (this.timer) window.clearInterval(this.timer)
        if (hostUid === this.uid) hostUid = null
    }

    /** The heater's current target, or 245 °C for an extruder and 100 °C for a bed. */
    defaultTarget(heater: string | null): number {
        if (!heater) return 0
        const current = Number(this.$store.state.printer?.[heater]?.target ?? 0)
        let t = heater.startsWith('extruder') ? 245 : heater === 'heater_bed' ? 100 : 60
        if (current > 0) t = current
        const max = Number(this.settingsOf(heater).max_temp ?? 0)
        return Math.round(max > 0 ? Math.min(t, max - 10) : t)
    }

    selectHeater(heater: string): void {
        this.state.heater = heater
    }

    editTarget(value: string): void {
        this.state.target = value
        this.state.targetEdited = true
    }

    oldValues(heater: string): PidValues | null {
        const s = this.settingsOf(heater)
        const kp = Number(s.pid_kp)
        const ki = Number(s.pid_ki)
        const kd = Number(s.pid_kd)
        if (![kp, ki, kd].every(Number.isFinite) || s.pid_kp === undefined) return null
        return { kp, ki, kd }
    }

    start(): void {
        const heater = this.state.heater
        if (!heater || !this.canStart) return
        const script = this.script
        markPidRunning(heater, Math.round(this.targetValue), this.oldValues(heater))
        this.now = Date.now()
        for (const line of script) this.$store.dispatch('server/addEvent', { message: line, type: 'command' })
        this.$socket.emitAndWait('printer.gcode.script', { script: script.join('\n') }).catch((e: unknown) => {
            // a dropped connection (an Error) says nothing about the run: the result line may still come
            const message = klipperError(e)
            if (message !== null) markPidFailed('command', message)
        })
    }

    saveConfig(): void {
        if (this.printerIsPrinting || this.state.saveSent) return
        this.state.saveSent = true
        this.state.saveError = null
        const gcode = 'SAVE_CONFIG'
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emitAndWait('printer.gcode.script', { script: gcode }).catch((e: unknown) => {
            const message = klipperError(e)
            // the restart itself may end the request; only a refusal (e.g. a conflicting include) counts
            if (message === null || /disconnect/i.test(message)) return
            this.state.saveSent = false
            this.state.saveError = message
        })
    }

    reset(): void {
        resetPidCalibration()
        this.state.targetEdited = false
        this.state.target = String(this.defaultTarget(this.state.heater))
    }
}
</script>

<style scoped>
.pid-host {
    display: contents;
}
.pid {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.pid__titleicon {
    color: var(--ss-icon);
}
.pid__unit {
    padding-right: 10px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.pid__fan {
    display: grid;
    gap: 10px;
}
.pid__fanrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}
.pid__fantext {
    display: grid;
    gap: 2px;
}
.pid__fanlabel {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 500;
}
.pid__fanhint,
.pid__muted {
    color: var(--ss-text-faint);
    font-size: 12px;
}
.pid__muted {
    margin: 0;
}
.pid__slider {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 44px;
    gap: 12px;
    align-items: center;
}
.pid__pct {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    text-align: right;
}
.pid__note {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    gap: 10px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
}
.pid__note p,
.pid__text {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
}
.pid__noteicon {
    margin-top: 1px;
    color: var(--ss-icon);
}
.pid__note--warn {
    background: var(--ss-warning-soft);
}
.pid__note--warn .pid__noteicon,
.pid__note--warn p {
    color: var(--ss-warning-text);
}
.pid__blocked {
    margin: 0;
    color: var(--ss-warning-text);
    font-size: 12.5px;
}
.pid__error {
    margin: 0;
    color: var(--ss-danger-text);
    font-size: 12.5px;
}
.pid__status {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 500;
}
.pid__status--ok {
    color: var(--ss-success-text);
}
.pid__status--bad {
    color: var(--ss-danger-text);
}
.pid__live {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
}
.pid__live dt {
    color: var(--ss-text-faint);
    font-size: 11px;
}
.pid__live dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 18px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.pid__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
}
.pid__table th,
.pid__table td {
    padding: 7px 0;
    border-bottom: 1px solid var(--ss-line-faint);
    text-align: right;
}
.pid__table thead th {
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 500;
}
.pid__table tbody th {
    color: var(--ss-text);
    font-family: var(--ss-mono);
    font-size: 12px;
    font-weight: 400;
    text-align: left;
}
.pid__table td {
    color: var(--ss-text);
}
.pid__table .pid__new {
    color: var(--ss-text-strong);
    font-weight: 600;
}
.pid__sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
}
.pid__saved {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: var(--ss-success-text);
    font-size: 12.5px;
}
</style>
