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
`printer.respond(line)` writes a console line. `api` holds `printer`, `broadcast`, `respond`, `record`, `db`,
`saveDb`, `now`, `startPrint` and the data folder `DATA`.

Derive object shapes from what the UI actually reads (its mixins, components and store types), not from memory.
