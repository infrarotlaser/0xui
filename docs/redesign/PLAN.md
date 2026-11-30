# Stageshow redesign: phase 1 plan

Full component rewrite of Mainsail's UI in the stageshow dark look with Apple-style motion,
keeping 1:1 functionality. Phase 1 = design tokens + component kit + app shell + Dashboard.

Reference material in this folder:

- `prototype/mainsail-redesign.html`: the approved interactive prototype (design source of truth)
- `specs/01-04-*.md`: functional specs of the current Mainsail shell and dashboard panels
  (treated as checklists; each source component is re-read before it is rewritten)

## Decisions (from the user, 2026-11-30)

| Topic                            | Decision                                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Fork depth                       | Full component rewrite, own design system, 1:1 Mainsail functionality                                             |
| Look                             | Stageshow dark theme, stageshow blue accent, no liquid glass                                                      |
| Motion                           | Apple motion language: springs, interruptible, emerge from source, values roll in place, reduced-motion respected |
| Icons                            | Lucide (`lucide` package, icon data rendered by our own `SsIcon`; `lucide-vue` is deprecated)                     |
| Testing                          | Local mock Moonraker for development; the user's Voron for a final read-only check                                |
| MMU, AFC, Spoolman, Webcam       | New panel frame now (fully working), internals rebuilt in a later phase                                           |
| Speed / flow / Z offset          | Shown in the print card while printing; Toolhead/Extruder panels keep them, their show/hide settings still apply  |
| Appearance settings              | Primary color (recolors the accent) and `custom.css` stay; mode, themes, backgrounds are hidden                   |
| Mainsail bugs found in the specs | Fixed, each one listed in `FIXES.md`                                                                              |

## Constraints

- **Presentation only.** `src/store`, `src/plugins/webSocketClient.ts` and other plugins stay untouched;
  new components read the same getters and send the same commands.
- **Vuetify stays as the root** (`v-app`) until the last Vuetify page is gone. A token bridge maps the
  stageshow tokens onto Vuetify's theme so pages not yet rebuilt (Files, Console, Heightmap, History,
  Settings, Machine, dialogs) already match. Kit CSS is scoped; no global resets.
- **Repo rules still apply:** Vue Class Components with decorators, strict TypeScript, every string via
  `$t()` with sorted keys in `en.json`.
- **Breakpoints follow Mainsail:** mobile < 768, tablet 768-1263, desktop 1264-1903, widescreen >= 1904,
  for both the chrome and the dashboard columns.
- **Ported, not rewritten:** tokens, spring solver (`linear()` curves), digit roll, popover origin math,
  reduced-motion rule, touch sizes and the reflow-based entrance from the prototype.

## Pre-existing issue (fixed in step 2)

`vite build` failed on Windows paths containing spaces (this repo lives in `Coding Projects`):
`vite-plugin-checker` passed the project path unquoted to `tsc` (TS5042). Fixed by dropping the
checker's `root` option in `vite.config.ts`, which defaults to the same folder anyway.

## Progress

| Step                         | Status                                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Mock Moonraker            | Done; unmodified Mainsail reaches the dashboard and all scenarios render                                                                                                                    |
| 2. Tokens and Vuetify bridge | Done; production build, lint, unit tests and `tsc` pass                                                                                                                                     |
| 3. Component kit             | Done; preview at `/kit` (dev builds only), 71 unit tests pass                                                                                                                               |
| 4. App shell                 | Done; parity checked on the mock at 375, 1024, 1440 and 1920 px; changes in FIXES.md                                                                                                        |
| 5. Dashboard panels          | Done: layout + status (aeefc094, 1286ef2f, 750d0ac1, ea572a67), toolhead (36cca648), machine + frames (a4813c44), extruder, temps, misc, macros, console (f2fab827)                         |
| 6. Verification              | Mock parity per panel, Console/Files/History/Webcam pages that share rebuilt parts, phone and desktop widths; read-only Voron check still to do                                             |
| 7. Review round 1            | Dashboard corrections (c8b9484a): prototype headers, temperatures, one-column tablet, rail labels                                                                                           |
| 8. Remaining pages           | Heightmap, History + maintenance, Files, Machine, Console, Settings, Timelapse, Viewer, Farm, global dialogs and editor (ffad03d0..5798c019); AFC/MMU/Spoolman/webcam internals still later |

Step 3 notes:

- Kit in `src/components/ss/`: Icon (Lucide nodes), Button, Spinner, Badge, Roll, Meter, Toggle,
  Segmented, Tabs, Slider, NumberField (NumberInput parity), Popover (sheet below 768 px, drag to
  dismiss), Menu, Dialog, Tooltip, Panel and SubPanel (Mainsail Panel parity, expand state per
  viewport), Swatches and ColorWheel. Pure logic lives in `src/components/ss/utils/` with unit tests.
- Overlays render into `<body>` and stack above Vuetify dialogs.
- The temperature target field is built with the Temperatures panel (step 5), where its rules live.
- Kit strings are under `Ss.*` in `en.json`.

Step 2 notes:

- Inter is bundled (`@fontsource-variable/inter`), so the UI still works offline like Mainsail's Roboto.
- The default primary color is now stageshow blue `#3b82f6` (`defaultPrimaryColor`); a primary color
  the user saved keeps priority.
- Dark mode is forced, theme CSS files and background images are no longer loaded (appearance
  decision); `custom.css` still loads. The settings controls for mode/theme/backgrounds are hidden
  when the Settings dialog is rebuilt.

## Steps

### 1. Mock Moonraker (`tools/mock-moonraker/`, dev only, bound to 127.0.0.1)

- JSON-RPC over WebSocket plus the HTTP endpoints Mainsail uses (`config.json`, file downloads and
  thumbnails, uploads, database items, theme files), following the startup sequence in spec 01.
- Simulates the user's printer: Voron 2.4 350, one extruder, heater_bed, chamber sensor, QGL, Beacon,
  part fan, `fan_generic bed_fans`, Stealthburner neopixel, a WS2812B strip, sample G-code files with
  thumbnails, history and a job queue.
- Switchable scenarios: idle / printing / paused / complete / cancelled / error, klippy
  startup / shutdown / error / disconnected, not homed, cold hotend, optional objects on or off.
- **Logs every inbound RPC call and G-code string.** That log is the parity check.
- Gate: unmodified Mainsail must reach a ready dashboard against the mock before any UI work.

### 2. Tokens and Vuetify bridge

- `src/assets/styles/stageshow/` with tokens (surfaces, inks, text, accent, status, radii, density,
  shadows), springs, reduced-motion and touch rules.
- Bridge: Vuetify theme colors and component surfaces mapped to the tokens; primary color setting
  feeds `--ss-accent`.

### 3. Component kit (`src/components/ss/`)

Button, IconButton, Icon, Segmented, Toggle, Slider (with touch lock, plus/minus buttons, debounce,
dynamic range), NumberField (NumberInput parity), TemperatureField, Popover/Menu (emerges from its
trigger, becomes a bottom sheet on mobile), Dialog (sheet on mobile), Panel (Mainsail Panel parity:
collapsible, persisted expand state per viewport, toolbar slots), SubPanel, Tabs, Badge, Tooltip,
Roll (rolling digits), Meter, Toast styling, Swatch row and color wheel (on iro.js, already a dependency).
Unit tests for the kit's logic.

### 4. App shell

- Sidebar (desktop), icon rail (tablet), tab bar with a "More" sheet (mobile) for up to 9 routes plus
  custom `navi.json` links, honoring nav order and visibility settings, farm printers and drawer settings.
- Top bar: title or printer name, printer selector, Save config, Upload & print (with progress),
  emergency stop (confirmation setting respected), notifications, settings, power/top-corner menu.
- Connecting, initializing and select-printer states; all global dialogs keep working.
- Document title and favicon behaviour unchanged.

### 5. Dashboard (each panel passes the parity check before the next starts)

1. Dashboard layout: per-viewport columns (1 / 2 / 2 / 3), stored order, visibility and collapse.
2. Status panel: print card, Klippy state, missing config, exclude object, pause at layer, files /
   history / job queue tabs, start print dialog, tune row while printing.
3. Toolhead: all three control styles (bars, cross, circle; the prototype's pad is the new cross),
   move-to fields, Z offset, speed factor, header and settings menus.
4. Extruder: tools, extrusion factor, pressure advance, firmware retraction, extrude/retract, filament macros.
5. Machine settings (velocity limits).
6. Temperatures: list, edit dialog, presets, cooldown, chart (ECharts, restyled).
7. Fans and lights: all output types, LED colors with the swatch row + wheel, light groups, filament sensors,
   other sensors.
8. LED effects, Macros (simple and expert groups), Mini console, macro prompt dialog.
9. Webcam, Spoolman, MMU, AFC: new panel frame around their existing internals.

### 6. Verification

- Per panel: the same actions in the old and new UI produce the same logged commands in the mock.
- Lint, format, unit tests, `tsc`, production build.
- Browser checks at 390, 768, 1280 and 1920 widths, motion on and reduced motion.
- Final read-only check against the user's Voron: navigation and reading only. Nothing is clicked that
  sends a command or writes a setting (collapsing a panel writes to the Moonraker database) without the
  user's OK.

## Out of scope for phase 1 (pages since rebuilt in step 8, except the integration internals)

Files, Console, Heightmap, History, Machine, Timelapse, Viewer, Webcam page, Farm and Settings pages,
and the internals of the MMU, AFC, Spoolman and Webcam panels. They get the token bridge only.
