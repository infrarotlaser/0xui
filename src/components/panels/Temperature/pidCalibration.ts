/**
 * The one PID calibration run of this browser tab, shared by the heater rows (badge, menu) and the
 * calibration dialog. It lives outside the components so closing the dialog, collapsing the panel
 * or a Klipper restart keeps the run and its result. Completion comes from Klipper's result line
 * (PID_CALIBRATE blocks until it is done, so the request itself may answer late or early).
 */
import Vue from 'vue'
import type { Store } from 'vuex'
import { parsePidResult, PidValues } from '@/plugins/heaterHealth'

export type PidPhase = 'setup' | 'running' | 'done' | 'failed'

/** Why a run failed: Klipper refused or ended the command, or Klipper stopped. */
export type PidFailure = 'command' | 'klipper'

export interface PidCalibrationState {
    /** The dialog is showing. */
    open: boolean
    phase: PidPhase
    /** Printer object name, e.g. "extruder" or "heater_generic chamber". */
    heater: string | null
    /** Target field text. */
    target: string
    /** The user changed the target, so switching heaters keeps it. */
    targetEdited: boolean
    fanOn: boolean
    fanPercent: number
    /** Heater and target of the run that was started. */
    runHeater: string | null
    runTarget: number | null
    startedAt: number | null
    endedAt: number | null
    oldValues: PidValues | null
    result: PidValues | null
    failure: PidFailure | null
    /** Klipper's error message for a refused command. */
    error: string | null
    /** SAVE_CONFIG was sent for this result. */
    saveSent: boolean
    /** Klipper's error when it refused SAVE_CONFIG. */
    saveError: string | null
    /** Klipper restarted after the result without the dialog's SAVE_CONFIG: the pending values are gone. */
    restarted: boolean
}

const RUN_DEFAULTS = {
    runHeater: null,
    runTarget: null,
    startedAt: null,
    endedAt: null,
    oldValues: null,
    result: null,
    failure: null,
    error: null,
    saveSent: false,
    saveError: null,
    restarted: false,
}

export const pidCalibration: PidCalibrationState = Vue.observable({
    open: false,
    phase: 'setup',
    heater: null,
    target: '',
    targetEdited: false,
    fanOn: false,
    fanPercent: 25,
    ...RUN_DEFAULTS,
} as PidCalibrationState)

/** Opens the dialog; while nothing runs or waits to be saved, for the given heater. */
export function openPidCalibration(heater: string | null = null): void {
    if (pidCalibration.phase === 'setup' && heater && heater !== pidCalibration.heater) {
        pidCalibration.heater = heater
        pidCalibration.targetEdited = false
    }
    pidCalibration.open = true
}

/** Back to the form, keeping the last heater and settings. */
export function resetPidCalibration(): void {
    Object.assign(pidCalibration, { phase: 'setup', ...RUN_DEFAULTS })
}

export function markPidRunning(heater: string, target: number, oldValues: PidValues | null): void {
    Object.assign(pidCalibration, {
        ...RUN_DEFAULTS,
        phase: 'running',
        runHeater: heater,
        runTarget: target,
        startedAt: Date.now(),
        oldValues,
    })
}

export function markPidFailed(failure: PidFailure, message: string | null = null): void {
    if (pidCalibration.phase !== 'running') return
    Object.assign(pidCalibration, { phase: 'failed', failure, error: message, endedAt: Date.now() })
}

/** A result for the heater that was not lost to a restart (it may be saved already). */
export function hasLiveResult(heater: string): boolean {
    const s = pidCalibration
    return s.phase === 'done' && s.runHeater === heater && !s.restarted
}

/** True while the given heater is being calibrated. */
export function isCalibrating(heater: string): boolean {
    return pidCalibration.phase === 'running' && pidCalibration.runHeater === heater
}

let watchedStore: Store<unknown> | null = null

/**
 * Follows the console and Klipper's state for the running calibration. Hooks the action that
 * receives each G-code response, before the console filters drop any line. Subscribes once.
 */
export function watchPidCalibration(store: Store<unknown>): void {
    if (watchedStore === store) return
    watchedStore = store
    store.subscribeAction(({ type, payload }) => {
        const stopped = type === 'server/setKlippyDisconnected' || type === 'server/setKlippyShutdown'
        if (pidCalibration.phase === 'done' && stopped && !pidCalibration.saveSent) pidCalibration.restarted = true
        if (pidCalibration.phase !== 'running') return
        if (type === 'server/addEvent' && payload && typeof payload === 'object' && 'result' in payload) {
            const values = parsePidResult(String(payload.result ?? ''))
            if (!values) return
            Object.assign(pidCalibration, { phase: 'done', result: values, endedAt: Date.now() })
            return
        }
        if (stopped) markPidFailed('klipper')
    })
}
