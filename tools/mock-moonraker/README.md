# Mock Moonraker

A local stand-in for Moonraker + Klipper, for developing the UI without touching a real printer.
It simulates a Voron 2.4 350 (one extruder, heated bed, chamber sensor, QGL, Beacon probe, part fan,
`fan_generic bed_fans`, Stealthburner neopixels, a WS2812B strip) with sample G-code files,
thumbnails, print history and a job queue.

## Run

```sh
npm run mock                      # idle printer on 127.0.0.1:7125
npm run mock -- --scenario printing --speed 20
npm run mock -- --fresh           # wipe .data/ (database, uploaded files) first
```

Point the dev server at it with an untracked `.env.development.local` in the repo root:

```ini
VUE_APP_HOSTNAME=127.0.0.1
VUE_APP_PORT=7125
```

Then `npm run serve` and open http://localhost:8080.

## Control endpoints

| Endpoint                                                                                   | Effect                                                               |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `GET /mock/scenario?name=<name>`                                                           | Switch scenario (the UI re-initializes like after a Klipper restart) |
| `GET /mock/flags?exclude_object=0&firmware_retraction=1&filament_sensor=1&client_macros=0` | Toggle optional hardware (restarts Klipper)                          |
| `GET /mock/speed?x=20`                                                                     | Print time runs 20x faster (heaters up to 4x)                        |
| `GET /mock/log?since=<seq>&kind=gcode`                                                     | Logged calls as JSON (`kind`: `rpc`, `gcode`, `http`, `control`)     |
| `GET /mock/state`                                                                          | Current Klippy state, flags and all printer objects                  |

Scenarios: `idle`, `cold`, `warm`, `not-homed`, `printing`, `paused`, `complete`, `cancelled`, `error`,
`startup`, `shutdown`, `klippy-error`, `disconnected`.

## Parity check

Every inbound JSON-RPC call is written to `logs/rpc.log`, every G-code line to `logs/gcode.log`
and HTTP calls to `logs/rpc.log` (kind `http`). A rebuilt panel passes when the same action in the
old and new UI produces the same entries.

Only listens on 127.0.0.1. Nothing here is used by the production build.
