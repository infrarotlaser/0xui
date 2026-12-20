# Mock add-ons

Optional hardware and behaviour for the mock printer, one file per add-on. Every `*.mjs` file here is loaded at
startup and stays off until its flag is switched on:

```sh
npm run mock -- --flags afc,spoolman          # start with add-ons on
curl "http://127.0.0.1:7125/mock/flags?mmu=1"  # switch one on later (restarts the simulated Klipper)
```

An add-on is an ES module whose default export is an object. Everything but `flag` is optional:

```js
export default {
  flag: 'afc', // the /mock/flags and --flags name
  defaultOn: false,

  // Printer side (tools/mock-moonraker/printer.mjs)
  objects(flags) {}, // { 'AFC': {...}, 'AFC_stepper lane1': {...} } merged into the printer objects
  settings(flags) {}, // { 'afc_hub turtle_1': {...} } merged into configfile.settings (and config)
  commands: { AFC_CALIBRATION: 'help text' }, // listed in gcode.commands for the console
  gcode: {
    // G-code handlers, run before the built-in ones (so an add-on may take one over)
    AFC_CALIBRATION(printer, { kv, args, line, letter }) {},
  },
  tick(printer, dt) {}, // every 250 ms while Klipper is ready

  // Server side (tools/mock-moonraker/server.mjs)
  components: ['spoolman'], // added to server.info components
  services: ['aldis'], // added to machine.system_info available_services
  agents: () => [{ name: 'aldis', version: 'v0.5.3', type: 'agent', url: '' }], // server.extensions.list
  config: () => ({ spoolman: { server: 'http://127.0.0.1:7912' } }), // merged into server.config
  rpc: {
    // JSON-RPC methods, looked up before the built-in ones
    'server.spoolman.get_spool_id': (params, ctx, api) => ({ spool_id: 1 }),
  },
  async http(req, url, { send, readBody, api }) {}, // return true when it answered the request
  scenarios: { starting: (api) => {} }, // extra names for /mock/scenario
  init(api) {}, // once at startup
}
```

`printer.set(objectName, patch)` changes an object and pushes the change to subscribed clients;
`printer.respond(line)` writes a console line. `api` holds `printer`, `klippy` (its state), `broadcast`, `respond`,
`record`, `db`, `saveDb`, `now`, `startPrint`, `restartKlippy`, `rpcError(code, message, data)` and the data folder
`DATA`. A Moonraker agent answers `server.extensions.request` with an `rpc` override.

## The add-ons here

| File | Flag | What it adds | Scenarios |
| --- | --- | --- | --- |
| `print-start.mjs` | `print_start` (on) | a PRINT_START macro that heats, homes, levels and meshes step by step | `starting` |
| `heater-faults.mjs` | `heater_faults` | an extruder that oscillates around its target | `oscillating` |
| `led-effects.mjs` | `led_effects` | three klipper-led_effect effects on the two light chains | |
| `config-history.mjs` | `config_history` (on) | six earlier backups of the config files | |
| `afc.mjs` | `afc` | a Box Turtle with 4 lanes, hub, buffer and the AFC macros; `/mock/afc/insert` | `afc-error`, `afc-bypass` |
| `spoolman.mjs` | `spoolman` | 8 spools from 5 vendors; the active spool loses weight while printing | `spoolman-reset`, `spoolman-none` |
| `spoolman-tools.mjs` | `spoolman_tools` | T0 and T1 macros with a `spool_id` | |
| `aldis.mjs` | `aldis` | the aldis firmware agent: four MCUs, two behind the host, updates with progress events | `aldis-fail`, `aldis-running`, `aldis-offline`, `aldis-online`, `aldis-api2`, `aldis-odd`, `aldis-reset` |
| `mmu.mjs` | `mmu` | a Happy Hare ERCF with 8 gates, a bypass, TTG remaps and a 4-colour job | `mmu-printing`, `mmu-locked`, `mmu-bypass`, `mmu-disabled`, `mmu-rotary`, `mmu-toolchange` |

Derive object shapes from what the UI actually reads (its mixins, components and store types), not from memory.
