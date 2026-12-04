// The aldis firmware agent (github.com/mjonuschat/aldis), to develop the Machine page's firmware updates
// panel against. It follows the agent's API doc (docs/api/agent.md, api_version 1): `status` and `update`
// over server.extensions.request, progress as notify_agent_event `update_response`, errors wrapped the way
// Moonraker relays them (code 424, the agent's error object as `data`). With the flag on:
//
// - four MCUs: the Octopus and the EBB toolboard are behind the host, the Cartographer is current and an
//   old board reports no kconfig;
// - an update runs the agent's phases for each MCU (about a second each), restarts Klipper once at the end
//   and leaves the updated MCUs current;
// - while printing the agent reports a `printing` blocker, while Klipper is down `klippy_unavailable`.
//
//   npm run mock -- --flags aldis
//   curl "http://127.0.0.1:7125/mock/scenario?name=aldis-fail"      # the next update fails on the EBB

const AGENT = 'aldis'
const HOST_VERSION = 'v0.12.0-mock'
const STEP_MS = 900

const MCUS = () => [
    {
        name: 'mcu',
        transport: { type: 'serial', device: '/dev/serial/by-id/usb-Klipper_stm32h723xx_2A0035-if00' },
        running_version: 'v0.12.0-211-g0e4e4f3c',
        state: 'update_available',
        message: `running v0.12.0-211-g0e4e4f3c, host is ${HOST_VERSION}`,
        actions: ['update'],
    },
    {
        name: 'EBBCan',
        transport: { type: 'can', interface: 'can0', uuid: 'e7819ed8e7d3' },
        running_version: 'v0.12.0-198-g4d3b9a21',
        state: 'update_available',
        message: `running v0.12.0-198-g4d3b9a21, host is ${HOST_VERSION}`,
        actions: ['update'],
    },
    {
        name: 'cartographer',
        transport: { type: 'serial', device: '/dev/serial/by-id/usb-Cartographer_614e_16000C000F43304253373820-if00' },
        running_version: 'CARTOGRAPHER 5.1.0',
        state: 'current',
        message: 'running the newest image in ~/cartographer_firmware',
        actions: [],
    },
    {
        name: 'old_toolboard',
        transport: { type: 'serial', device: '/dev/ttyAMA0' },
        running_version: 'v0.11.0-120-g5f9a2e1c',
        state: 'unsupported_legacy',
        message: 'the firmware reports no mcu_kconfig; flash it once by hand to bring it under aldis',
        actions: [],
    },
]

const state = {
    connected: true,
    apiVersion: 1,
    failNext: false,
    mcus: MCUS(),
    run: null,
    timers: [],
}

const agentError = (api, reason, message, extra = {}) =>
    api.rpcError(424, `Agent ${AGENT} RPC error`, { code: -32000, message, data: { reason, ...extra } })

function blocker(api) {
    if (!api.klippy.connected || api.klippy.state === 'startup')
        return { reason: 'klippy_unavailable', message: 'Klipper is not running' }
    if (api.klippy.state === 'error') return { reason: 'config_error', message: 'Klipper could not load its config' }
    const printing = ['printing', 'paused'].includes(api.printer.o.print_stats?.state)
    if (printing) return { reason: 'printing', message: 'the printer is busy; update when it is idle' }
    return null
}

function status(api) {
    const ready = api.klippy.connected && api.klippy.state === 'ready'
    const block = blocker(api)
    const host = api.klippy.connected
        ? {
              klippy_state: api.klippy.state,
              klippy_message: api.klippy.message,
              software_version: HOST_VERSION,
              klipper_path: '/home/biqu/klipper',
              checkout_version: HOST_VERSION,
          }
        : { klippy_state: 'disconnected', klippy_message: 'Klipper is not running' }
    return {
        api_version: state.apiVersion,
        host,
        blocker: block,
        // discovery needs a ready Klippy; a blocker takes every action away
        mcus: ready ? state.mcus.map((m) => ({ ...m, actions: block ? [] : m.actions })) : [],
        run: state.run,
    }
}

function emit(api, payload) {
    const data = { run_id: state.run.run_id, ...payload }
    state.run.messages.push(data)
    if (state.run.messages.length > 500) state.run.messages.splice(0, state.run.messages.length - 500)
    api.broadcast('notify_agent_event', [{ agent: AGENT, event: 'update_response', data }])
}

function startRun(api, names) {
    const runId = `run-${Date.now().toString(36)}`
    state.run = { run_id: runId, state: 'running', messages: [], result: null }
    const fail = state.failNext ? names[names.length - 1] : null
    state.failNext = false

    const steps = [
        () => emit(api, { mcu: null, phase: 'discover', message: `updating ${names.join(', ')}`, complete: false }),
        () => emit(api, { mcu: null, phase: 'stop-klipper', message: 'stopping klipper', complete: false }),
    ]
    for (const name of names) {
        steps.push(
            () => emit(api, { mcu: name, phase: 'build', message: 'building firmware', complete: false }),
            () => emit(api, { mcu: name, phase: 'build', message: 'built klipper.bin (31744 bytes)', complete: false }),
            () => emit(api, { mcu: name, phase: 'enter-bootloader', message: 'entering katapult', complete: false })
        )
        if (name === fail) {
            steps.push(() =>
                emit(api, {
                    mcu: name,
                    phase: 'flash',
                    message: 'katapult did not answer within 10 s',
                    complete: false,
                })
            )
            break
        }
        steps.push(
            () => emit(api, { mcu: name, phase: 'flash', message: 'flashing firmware', complete: false }),
            () => emit(api, { mcu: name, phase: 'flash', message: 'wrote 31744 bytes', complete: false }),
            () => emit(api, { mcu: name, phase: 'verify', message: `running ${HOST_VERSION}`, complete: false })
        )
    }
    steps.push(
        () => {
            emit(api, { mcu: null, phase: 'start-klipper', message: 'starting klipper', complete: false })
            api.restartKlippy({ firmware: true })
        },
        () => emit(api, { mcu: null, phase: 'reconnect', message: 'all MCUs reconnected', complete: false }),
        () => {
            const results = names.map((name) => {
                const failed = name === fail
                const skipped = fail !== null && names.indexOf(name) > names.indexOf(fail)
                if (!failed && !skipped) {
                    const mcu = state.mcus.find((m) => m.name === name)
                    Object.assign(mcu, {
                        running_version: HOST_VERSION,
                        state: 'current',
                        message: `running ${HOST_VERSION}`,
                        actions: [],
                    })
                }
                return {
                    name,
                    outcome: failed ? 'failed' : skipped ? 'not_attempted' : 'updated',
                    message: failed ? 'katapult did not answer' : skipped ? 'skipped after a failure' : 'updated',
                }
            })
            const updated = results.filter((r) => r.outcome === 'updated').length
            const message = fail
                ? `${fail}: update failed, ${updated} updated; log: ~/printer_data/logs/aldis/${runId}.log`
                : `${updated} updated; log: ~/printer_data/logs/aldis/${runId}.log`
            const result = {
                outcome: fail ? 'failed' : 'success',
                klippy_state: 'ready',
                klipper_left_stopped: false,
                mcus: results,
            }
            emit(api, { mcu: null, phase: 'done', message, complete: true, result })
            // the agent marks the run finished just after its final event
            state.timers.push(
                setTimeout(() => {
                    state.run = { ...state.run, state: 'finished', result }
                }, 50)
            )
        }
    )
    steps.forEach((step, i) => state.timers.push(setTimeout(step, (i + 1) * STEP_MS)))
    return runId
}

function update(api, args) {
    if (state.apiVersion !== 1) throw agentError(api, 'unavailable', 'unsupported')
    if (state.run?.state === 'running') throw agentError(api, 'busy', 'update already running')
    const block = blocker(api)
    if (block) throw agentError(api, 'blocked', block.message, { blocker: block })
    const updatable = state.mcus.filter((m) => m.actions.includes('update')).map((m) => m.name)
    let names
    if (args?.all === true) names = updatable
    else if (Array.isArray(args?.mcus)) {
        names = []
        for (const want of args.mcus) {
            const mcu = state.mcus.find((m) => m.name.toLowerCase() === String(want).toLowerCase())
            if (!mcu) throw agentError(api, 'unknown_mcu', `no MCU named "${want}"`, { mcu: want })
            names.push(mcu.name)
        }
        const blocked = state.mcus.filter((m) => names.includes(m.name) && !m.actions.includes('update'))
        if (blocked.length)
            throw agentError(api, 'not_updatable', 'some requested MCUs cannot be updated', {
                mcus: blocked.map((m) => ({ name: m.name, state: m.state, message: m.message })),
            })
    } else
        throw api.rpcError(424, `Agent ${AGENT} RPC error`, {
            code: -32602,
            message: 'invalid arguments',
            data: { reason: 'invalid_request' },
        })
    if (!names.length) throw agentError(api, 'nothing_to_update', 'nothing to update')
    return { run_id: startRun(api, names) }
}

function setConnected(api, connected) {
    if (state.connected === connected) return
    state.connected = connected
    if (!connected) {
        for (const t of state.timers) clearTimeout(t)
        state.timers = []
    }
    const event = connected
        ? { agent: AGENT, event: 'connected', data: { name: AGENT, version: 'v0.5.3', type: 'agent', url: '' } }
        : { agent: AGENT, event: 'disconnected' }
    api.broadcast('notify_agent_event', [event])
}

function reset(api) {
    for (const t of state.timers) clearTimeout(t)
    Object.assign(state, { apiVersion: 1, failNext: false, mcus: MCUS(), run: null, timers: [] })
    setConnected(api, true)
}

export default {
    flag: 'aldis',
    // `aldis setup --agent` adds the service to moonraker.asvc
    services: ['aldis'],
    agents: () =>
        state.connected
            ? [{ name: AGENT, version: 'v0.5.3', type: 'agent', url: 'https://github.com/mjonuschat/aldis' }]
            : [],
    rpc: {
        'server.extensions.request'({ agent, method, arguments: args }, ctx, api) {
            if (agent !== AGENT || !state.connected) throw api.rpcError(404, `Agent '${agent}' not found`)
            api.record('aldis', { method, args })
            if (method === 'status') return status(api)
            if (method === 'update') return update(api, args)
            throw api.rpcError(424, `Agent ${AGENT} RPC error`, {
                code: -32601,
                message: `unknown method ${method}`,
                data: { reason: 'unknown_method' },
            })
        },
    },
    scenarios: {
        'aldis-reset': (api) => reset(api),
        // the next update fails while flashing its last MCU
        'aldis-fail': () => {
            state.failNext = true
        },
        // a run under way, for a page opened mid-update
        'aldis-running': (api) => {
            if (state.run?.state !== 'running') startRun(api, ['mcu', 'EBBCan'])
        },
        // the agent drops off and comes back (stays registered as a service)
        'aldis-offline': (api) => setConnected(api, false),
        'aldis-online': (api) => setConnected(api, true),
        // an agent with a newer, unknown API
        'aldis-api2': (api) => {
            state.apiVersion = 2
            setConnected(api, false)
            setConnected(api, true)
        },
        // states this UI doesn't know, and one that doesn't answer
        'aldis-odd': () => {
            state.mcus = [
                ...MCUS(),
                {
                    name: 'xiao',
                    transport: null,
                    running_version: null,
                    state: 'not_responding',
                    message: 'not responding; run `aldis reboot` or power-cycle the board',
                    actions: [],
                },
                {
                    name: 'nozzle_cam',
                    transport: { type: 'serial', device: '/dev/ttyACM1' },
                    running_version: 'v2.0.0',
                    state: 'quantum_entangled',
                    message: 'a state newer than this UI',
                    actions: ['update'],
                },
            ]
        },
    },
}
