# Functional spec for the Mainsail v2.19.0 dashboard panels (functions only, no styling)

Root: `C:/Users/atlas/Documents/Coding Projects/0xui/src/`. Paths below are relative to it.

**Send pattern (applies to every command unless noted):** `server/addEvent {message: gcode, type:'command'}`, then `$socket.emit('printer.gcode.script', {script}, [{loading:key}])`. This is the same as `ControlMixin.doSend` in `components/mixins/control.ts`. "Saved setting" means `gui/saveSetting {name, value}`, which persists to the Moonraker DB under namespace `mainsail`.

**Default state** (`store/gui/index.ts`):

- `view.tempchart` = `{boolTempchart:true, hideMcuHostSensors:false, hideMonitors:false, autoscale:false, datasetSettings:{}}`
- `uiSettings`: `confirmOnCoolDown:false`, `lockSlidersOnTouchDevices:true`, `lockSlidersDelay:1.5`, `disableFanAnimation:false`, `tempchartHeight:250`
- `console` (`store/gui/console/index.ts`): `hideWaitTemperatures:true`, `hideTlCommands:true`, `direction:'table'`, `height:300`, `autoscroll:true`, `rawOutput:false`
- `macros.mode`: `'simple'`
- gcode history max: 50 (`maxGcodeHistory`)

**Dashboard availability** (`store/gui/getters.ts`):

- `temperature` panel: removed if `heaters.available_sensors` is empty.
- `webcam`: removed if no webcams are configured.
- `spoolman`: removed unless the Moonraker component `spoolman` exists.
- `afc`: needs `printer.AFC`.
- `mmu`: needs `printer.mmu`.
- `led-effects`: needs a `led_effect *` object.
- Macro mode: `expert` replaces the `macros` panel with one `macrogroup_<id>` panel per group; `simple` drops the macrogroup panels.

---

## 1. Temperature panel

**Files (14):**

- `components/panels/TemperaturePanel.vue`
- `components/panels/Temperature/` (11 files: List, ListItem, ListItemAdditionalSensor, ListItemAdditionalSensorValue, ListItemEdit, ListItemEditAdditionalSensor, ListItemEditChartSerie, ListItemNevermore, ListItemNevermoreValue, Presets, Settings)
- `components/charts/TempChart.vue`
- `components/inputs/TemperatureInput.vue`

Store: `store/printer/tempHistory/{actions,getters,mutations}.ts`, `store/gui/{actions,getters,mutations}.ts` (datasetSettings), `store/gui/presets/getters.ts`, constants in `store/variables.ts`.

i18n: `Panels.TemperaturePanel.*` (Headline, Name, State, Current, Target, Avg, Max, Min, Presets, Cooldown, Settings, SetupTemperatures, ShowChart, HideMcuHostSensors, HideMonitors, AutoscaleChart, ShowNameInChart, ShowNameInList, TurnHeaterOff, TempTooHigh, TempTooLow, TemperaturesInChart). Also `CoolDownDialog.CoolDown`, `CoolDownDialog.AreYouSure`, `Buttons.Yes`, `Buttons.No`.

**Panel**

- Shown when `klipperReadyForGui` (socket connected and klippy `ready`). Collapsible.
- Header contains Presets and Settings.
- Body contains the list, then the chart if `view.tempchart.boolTempchart`.

**Row order** (each group sorted by short name, case-insensitive; names starting with `_` are hidden everywhere):

1. `heaters.available_heaters`.
2. `temperature_fan *` from `available_sensors`.
3. `nevermore*` printer objects.
4. Other `available_sensors`, excluding heaters and temperature_fans. If `hideMcuHostSensors` is on, rows whose `configfile.settings[name].sensor_type` is `temperature_mcu` or `temperature_host` are also excluded.
5. `available_monitors`, unless `hideMonitors` is on.

Table is responsive: at width ≤395px the State column is hidden.

**Row (ListItem)**

| Element      | Source / behaviour                                                                                                                                                                                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Icon         | extruder: nozzle, or nozzle-alert if `!can_extrude`. heater_bed: radiator if temp>50 or temp>target−5, else radiator-disabled. heater_generic: fire. tmc*: memory. temperature_fan: fan (rotates when state>0 unless `disableFanAnimation`). Otherwise thermometer. Colour = series colour + alpha `99` (active: no target, or target>0) or `44`. Click opens the edit dialog. |
| Name         | `convertName(shortName)`. Click opens the edit dialog.                                                                                                                                                                                                                                                                                                                         |
| State        | `power ?? speed`. Shows `off` if target==0 and state==0, else `round(state*100) %`. Tooltip `Avg: n %` (see the Avg quirk).                                                                                                                                                                                                                                                    |
| Current      | `temperature.toFixed(1)°C`, or `--`. Tooltip shows max/min from `measured_max_temp`/`measured_min_temp` (only when they exist). Shows `rpm` as `N RPM`, red if rpm==0 and speed>0. Shows additional-sensor values (below).                                                                                                                                                     |
| Target       | `TemperatureInput`, only when a command applies: `temperature_fan*` → `SET_TEMPERATURE_FAN_TARGET TEMPERATURE_FAN=`. `extruder*`/`heater_*` → `SET_HEATER_TEMPERATURE HEATER=`.                                                                                                                                                                                                |
| Context menu | Right-click or long-press (600ms). Opening it closes others via `EventBus CLOSE_CONTEXT_MENU`. "Turn Heater Off" (heaters only; disabled if target is 0) sends `SET_HEATER_TEMPERATURE HEATER=<short> TARGET=0` with no confirm. "Settings" opens the edit dialog.                                                                                                             |

**TemperatureInput**

- Number field (°C), synced to `target` (also on watch). On blur it resets to target; on focus it selects all.
- Width = digits×10 + 51px. Digits = max(3, length of the largest `max_temp`).
- Submit (Enter):
  - Value is parsed with parseFloat; NaN becomes 0.
  - If above `max_temp`: toast error `TempTooHigh`, reset.
  - If below `min_temp` and ≠0: toast error `TempTooLow`, reset.
  - If equal to the current target: nothing is sent.
  - Otherwise sends `<CMD> <ATTR>=<short> TARGET=<v>`.
- Preset dropdown is disabled while printing/paused. Items come from `gui/presets/getPresetsFromHeater`: always `0`, plus each preset's enabled value for that heater, deduped and sorted descending. Click sends the same command with no validation.

**Additional sensors**

- If `<type> <shortName>` exists for type in [aht10, aht1x, aht2x, aht3x, bme280, htu21d, sgp40, sht3x, sht4x, temperature_combined], or the object is `z_thermal_adjust`, its keys except `temperature` are shown. For `z_thermal_adjust` only `current_z_adjust`.
- Formatting:
  - pressure: hPa. humidity: %. Other values: toFixed(1).
  - gas: prefixed `VOC:` (sgp40) or `IAQ:` (bme680); gas*/voc use toFixed(0).
  - `current_z_adjust`: mm with 3 decimals, or μm (integer) when |v|<0.1.
- A value is hidden if it is NaN/null, or if `datasetSettings[obj].additionalSensors[key] === false` (default shown).

**Nevermore row**

- Fan icon (rotates on `speed`>0).
- Spans three columns. Shows `gas` (large), then temperature/pressure/humidity as `intake U > exhaust U`. Keys: `intake_<k>`/`exhaust_<k>`. Digits: 0 for gas/pressure, 1 otherwise.
- Tooltip shows min/max from `*_min`/`*_max` when all four exist.
- RPM shown as for fans.
- Colour is read directly from `datasetSettings[obj].color`, default `#ffffff`.
- No target input and no context menu.

**Edit dialog (ListItemEdit)**

- Persistent dialog, 400px wide. Title = formatted name.
- One checkbox per chart series of the object (`getSerieNames`: temperature/target/power/speed), labelled `ShowNameInChart`. It reads `gui/getDatasetValue` (default true only for temperature and target) and dispatches `gui/setChartDatasetStatus`.
- One checkbox per additional value, labelled `ShowNameInList`. Values: nevermore → temperature, pressure, humidity, rpm; `z_thermal_adjust` → `current_z_adjust`; otherwise the sensor's keys. Dispatches `gui/setDatasetAdditionalSensorStatus`.
- Hex colour picker, debounced 500ms. Dispatches `gui/setChartColor` (persists `datasetSettings[obj].color`) and `printer/tempHistory/setColor`.
- All of these persist `view.tempchart.datasetSettings` via `updateSettings`.
- The "show names" settings you listed do not exist as a panel toggle. They are these per-object "Show {name} in chart/list" checkboxes.

**Presets menu (TemperaturePanelPresets)**

- With presets (`gui/presets/getPresets`, sorted by name): dropdown, disabled while printing/paused.
  - For each `values[name].bool`: `SET_HEATER_TEMPERATURE HEATER=<n> TARGET=<v>`, or for `temperature_fan`: `SET_TEMPERATURE_FAN_TARGET TEMPERATURE_FAN=<n> TARGET=<v>`.
  - Then, if `preset.gcode` is not empty, it is sent after 100ms.
  - The menu also contains a Cooldown item.
- Without presets: a standalone Cooldown button, **not** print-gated.
- Cooldown sends `gui/presets/getCooldownGcode` (default `TURN_OFF_HEATERS`). If `uiSettings.confirmOnCoolDown` is on, a Yes/No confirmation is shown first.

**Settings menu** (saved settings): ShowChart (`view.tempchart.boolTempchart`), HideMcuHostSensors, HideMonitors, AutoscaleChart (`view.tempchart.autoscale`).

**TempChart (ECharts, SVG renderer)**

- Height `uiSettings.tempchartHeight`. Time x-axis, labels HH:mm or hh:mm (12h setting).
- Y0: temperature, 0 to max:
  - autoscale off: `printer/getMaxTemp` (largest sensor `max_temp` + 10, default 300).
  - autoscale on: `ceil((max+5)/20)*20`.
- Y1: `PWM [%]` 0–1, shown only when any visible power/speed series exists.
- Legend is hidden. Visibility comes from `getSelectedLegends`:
  - datasetSettings, else defaults (percent series hidden).
  - hideMcuHostSensors / hideMonitors force their series off in the chart too.
- Tooltip: only `*-temperature` entries. Format `Name: temp / target°C [ power% ]`. Pinned to the side opposite the cursor.
- Data is not updated while the chart is hovered or off-screen.
- If less than 80% of the source lies within the window, it re-requests `server.temperature_store {include_monitors:true}` and runs `printer/tempHistory/init`.
- Store (`tempHistory`):
  - Window = Moonraker `data_store.temperature_store_size` (default 1200).
  - 1s sampling interval (`datasetInterval`). Keys `<obj>-<temperature|target|power|speed>`. Temperatures rounded to 0.1, percents to 0.001.
  - Series: temperature line width 2. Target is an area at opacity 0.1 with no line. Power/speed are dotted, width 1.5, on Y1.
  - Colour priority: saved colour, then heater_bed `#2196F3`, then `* chamber` `#4CAF50`, then `colorArray` in order, then random.

**Parity quirks (as implemented)**

- The Avg tooltip uses `getAvgPower`/`getAvgSpeed(shortName)`, but source keys use the full object name. It only works for single-word objects (extruder, heater_bed). `heater_generic x` and `temperature_fan x` always show 0. The average covers the last 60s.
- The edit dialog's additional-sensor checkbox calls the getter with `type:` but the getter reads `sensor`. The checkbox therefore always shows checked, although toggling still saves.
- Autoscale fallbacks disagree: `?? true` in TempChart and `?? false` in the menu. The store default is false.

---

## 2. Miscellaneous panel

**Files (11):**

- `components/panels/MiscellaneousPanel.vue`
- `components/panels/Miscellaneous/` (7 files: Light, LightNeopixel, LightNeopixelGroup, LightNeopixelState, MiscellaneousSensor, MoonrakerSensor, MoonrakerSensorValue)
- `components/dialogs/MiscellaneousLightNeopixelDialog.vue`, `components/dialogs/MiscellaneousLightNeopixelDialogPreset.vue`
- `components/inputs/MiscellaneousSlider.vue`, `components/inputs/FilamentSensor.vue`

Supporting code: `components/mixins/miscellaneous.ts`, getters in `store/printer/getters.ts` (`getMiscellaneous`, `getFilamentSensors`, `getMiscellaneousSensors`).

i18n: `Panels.MiscellaneousPanel.*` (Headline, Light.Red/Green/Blue/White, RunoutSensor.Detected/Empty), `App.NumberInput.*`.

**Visibility:** `klipperReadyForGui` and at least one of: misc outputs, filament sensors, lights. load_cell or Moonraker sensors alone do **not** show the panel (quirk).

**Section order:** outputs, lights, filament sensors, misc sensors, Moonraker sensors.

**Outputs (`getMiscellaneous`)**

- Types: fan, fan_generic, heater_fan, controller_fan, output_pin, pwm_tool, pwm_cycle_time. Names starting with `_` are skipped.
- Sort order: `fan` first, then pwm, then controllable, then name.
- Per item:
  - `power` = `speed ?? value`.
  - `controllable`: fan and fan_generic; output_pin, pwm_tool and pwm_cycle_time are always controllable.
  - `pwm`: fans; output_pin uses config `pwm`; pwm_tool and pwm_cycle_time are always pwm.
  - `scale`: `fan`=255; output_pin uses config `scale`; otherwise 1.
  - `off_below` and `max_power` come from config.

**MiscellaneousSlider**

| Control               | Condition                                     | Behaviour / command                                                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fan icon              | type contains `fan`                           | Rotates when value ≥ off_below and >0 (unless animation is disabled).                                                                                                                                                                                 |
| RPM                   | `rpm` ≠ null                                  | `N RPM`, red if 0 while value>0.                                                                                                                                                                                                                      |
| Read-only %           | not controllable (heater_fan, controller_fan) | `round(value*100) %`                                                                                                                                                                                                                                  |
| Toggle                | controllable and not pwm (digital output_pin) | `SET_PIN PIN=<n> VALUE=<(0\|1)*scale toFixed(2)>`                                                                                                                                                                                                     |
| % input               | controllable and pwm                          | Blocks `e E + -`. Errors: `NoEmptyAllowedError`, `GreaterOrEqualError`. On submit: if the current value is 0 and the new one is below off_below, it becomes off_below; if the current value is ≥ off_below and the new one is below it, it becomes 0. |
| Slider 0–1, step 0.01 | pwm                                           | Red when 0<v<off_below. `@change` debounced 500ms. Snaps to 0 when dragging down below off_below, and to off_below when dragging up from 0.                                                                                                           |
| −/+ buttons           | pwm                                           | ±0.01; below off_below they jump to 0 or to off_below.                                                                                                                                                                                                |
| Lock                  | touch device and `lockSlidersOnTouchDevices`  | Starts locked. The lock button toggles it. Re-locks `lockSlidersDelay` seconds after a send; touching the slider resets the timer.                                                                                                                    |

`sendCmd(v)`:

- Displayed value = `round(power/max_power*100)/100` (max default 1).
- The command sends `v*scale`. It is not multiplied by max_power. Nothing is sent if v equals the current value.
- Commands:
  - `fan`: `M106 S<toFixed(0)>`
  - `fan_generic`: `SET_FAN_SPEED FAN=<n> SPEED=<v>` (unformatted)
  - `led`: `SET_LED LED=<n> <RED|GREEN|BLUE|WHITE>=<toFixed(2)> SYNC=0 TRANSMIT=1` (unquoted name)
  - everything else: `SET_PIN PIN=<n> VALUE=<toFixed(2)>`

**Lights** (types led, neopixel, dotstar, pca9533, pca9632; `_` skipped)

- A `led` with exactly one pin of red/green/blue/white_pin becomes a single-channel slider (type `led`, pwm). Its bulb icon toggles 0/1. Target = that channel of `color_data[0]`.
- Everything else uses LightNeopixel. Colour order: `config.color_order[0]` for strips; for `led`, derived from which pins exist.
  - Without groups: bulb toggle plus a colour swatch (`color_data[0]`, white shown as grey) that opens the dialog.
    - Toggle off sends 0,0,0,0. Toggle on sends WHITE=1 only if W exists, else all 1.
    - Command: `SET_LED LED="<n>" [RED=r] [GREEN=g] [BLUE=b] [WHITE=w] SYNC=0 TRANSMIT=1`. Only channels in the colour order are included; values are 0–1 with 2 decimals.
  - With light groups (`gui.miscellaneous.entries[*].lightgroups {name,start,end}`): one row per group, using `color_order[start-1]`.
    - Command: one line per index, `SET_LED LED="<n>" … SYNC=0 INDEX=i`, joined with newlines. `TRANSMIT=1` is only on the last line.
- Colour dialog (400px wide):
  - Preset swatches from `entries[*].presets`, sorted by name. Values are stored 0–255. Clicking sends them.
  - iro colour picker: wheel + value slider when R, G and B exist, else per-channel sliders. A separate alpha slider for W.
  - NumberInputs for R/G/B/W, 0–255, step 1, with a reset-to-default icon (`initial_<c>*255`).
  - All three are debounced 500ms, skip unchanged values, and emit `/255` rounded to 0.01.
  - Quirk: swatches render the 0–255 values as `rgb(x%)`.
- Group and preset CRUD lives settings-side and is not covered here: `components/settings/Miscellaneous/*.vue` (10 files).

**Filament sensors** (filament_switch_sensor, filament_motion_sensor, hall_filament_width_sensor; sorted by name)

- Status: grey when disabled. When enabled: Detected (green) or Empty (orange); for the width sensor, `Diameter.toPrecision(3)mm`.
- Toggle sends `SET_FILAMENT_SENSOR SENSOR=<n> ENABLE=<0|1>`. For hall sensors it also sends `ENABLE_FILAMENT_WIDTH_SENSOR` or `DISABLE_FILAMENT_WIDTH_SENSOR`.

**Misc sensors:** `load_cell` → `force_g` in g. Read-only.

**Moonraker sensors:**

- Source: `server/sensor/getSensors`, with data from `server.sensor.sensors[name].values`.
- Name: `friendly_name` (or converted name). Value: rounded to 3 decimals. Unit from Moonraker config `sensor <n>.parameter_<key>.units`. Read-only.

---

## 3. LedEffectsPanel

**Files:** `components/panels/LedEffectsPanel.vue`, `components/inputs/LedEffectButton.vue`. i18n `Panels.LedEffectsPanel.{Headline,StopAll}`.

- Effects: `led_effect *` objects, skipping `_`, sorted with localeCompare.
- Effect button: colour success if `enabled`, else primary. Disabled while printing only (not paused).
  - Sends `SET_LED_EFFECT EFFECT="<n>"`, plus ` STOP=1` if the effect is enabled.
  - Loading key `led_effect_<n>`.
- Header "Stop All": `STOP_LED_EFFECTS`, loading key the same string, disabled while printing.

---

## 4. Macros: MacrosPanel (simple mode) / MacrogroupPanel (expert mode)

**Files:**

- `components/panels/MacrosPanel.vue`, `components/panels/MacrogroupPanel.vue`
- `components/inputs/MacroButton.vue`
- `components/dialogs/TheMacroPrompt.vue` plus `MacroPromptButton.vue`, `MacroPromptButtonGroup.vue`, `MacroPromptFooterButton.vue`, `MacroPromptText.vue`

Store: `store/gui/macros/*`, `printer/getMacros` (`store/printer/getters.ts`), `getMacroParams` (`plugins/helpers.ts`). Group and macro CRUD lives settings-side (`components/settings/` macros tab, not covered).

i18n: `Panels.MacrosPanel.{Headline,Send}`.

**`getMacros`**

- `gcode_macro *` objects, excluding names starting with `_` and macros with `rename_existing`. Sorted case-insensitively.
- Fields: `{name, description: gcode.commands[NAME].help, params, variables}`.
- Params are parsed from config `gcode` with these regexes:
  - `params.X|int|string|double|default(...)` (type and default)
  - `'X' in params` (no type or default)

**MacrosPanel**

- Shown when ready and at least one macro is visible.
- Shows all macros except `gui.macros.hiddenMacros` (case-insensitive). Colour primary.

**MacrogroupPanel (prop `panelId`)**

- Title = group name.
- Shown when the group passes its state check:
  - `showInStandby` matches standby, cancelled, complete or error.
  - `showInPause` matches paused.
  - `showInPrinting` matches printing.
- Macros: group macros that still exist in Klipper and pass the same per-macro state flags. Sorted by `pos`.
- Colour: `macro.color`. If it is `'group'`, the group colour is used (or `colorCustom` when the group colour is `custom`).
- Group colours: primary, secondary, success, warning, error, custom.

**MacroButton**

- Label: alias or name with `_` replaced by spaces.
- Tooltip shows the description unless it is `G-Code macro`.
- Click sends the bare name, loading key `macro_<name>`.
- When the macro has params (those not starting with `_`), there is a split ▼ button:
  - Desktop: menu. Mobile: dialog.
  - One text field per param, with the default as placeholder. The clear icon resets the field.
  - Columns: ceil(n/5), at most 4. Width 200px per column.
- Send (button or Enter): non-empty trimmed values, quoted if they contain a space. Format `NAME=val`, or `Nval` for G/M-style macro names (regex `[G|M]\d{1,3}`). Sends `<macro> <params…>`.
- Quirk: the loading key becomes `macro_<full gcode>`, so the spinner does not appear after a send with params.

**TheMacroPrompt** (global dialog, 400px wide or fullscreen on mobile, persistent)

- Parses `// action:prompt_<type> <msg>` action events.
- Types: begin (headline), text, button, button_group_start/end, footer_button, show, end.
- The dialog shows when the last begin comes after the last end and `show` was received.
- Buttons use `text|command|color`. The command defaults to the text. The colour can be any TinyColor value (then text colour is chosen by contrast) or a Vuetify colour name.
- Close (X) hides immediately and sends `RESPOND type="command" msg="action:prompt_end"`.

---

## 5. MiniconsolePanel

**Files:**

- `components/panels/MiniconsolePanel.vue`
- `components/inputs/ConsoleTextarea.vue`
- `components/console/{ConsoleTable,ConsoleTableEntry,CommandHelpModal,CommandHelpModalEntry}.vue`
- `components/mixins/console.ts`, `store/gui/console/*`, `store/server/actions.ts` (addEvent filtering)

i18n: `Panels.MiniconsolePanel.*`, `Console.{CommandList,Search,Empty}`.

**Panel:** shown when the socket is connected and klippy is not `disconnected`. Header buttons are hidden when collapsed.

**Header**

- Clear: `gui/console/clear`. Saves `console.cleared_since` to the DB and clears the store.
- Help modal: lists `printer.gcode.commands`, with search (substring match on the uppercased query). Clicking a command puts it into the input.
- Settings menu (saved settings):
  - Autoscroll: only shown when `console.direction === 'shell'`.
  - HideTemperatures: regex `^(?:ok\s+)?(B|C|T\d*):`.
  - HideTimelapse: only when the Moonraker `timelapse` component exists.
  - Custom filters `console.consolefilters`: toggle via `gui/console/filterUpdate`; regexes are newline-separated.
  - RawOutput.
  - Filters apply when an event is added and when the gcode store loads, not retroactively.

**Log**

- Last 250 events. Direction `table` = newest first, input on top; `shell` = oldest first, input at the bottom, autoscroll throttled 50ms.
- Height `console.height`.
- A help blurb is prepended when there are fewer than 20 events and the console has not been cleared this session.
- Commands are shown as links; clicking one places it into the input.
- Action/debug lines are dimmed; lines starting with `!! ` are shown as errors.

**Input**

- Enter sends via `printer/sendGcode` (`M112` uses `printer.emergency_stop`; loading key `sendGcode`) and adds the text to the 50-entry history. Shift+Enter inserts a newline.
- Up/Down walk the history (only on the first or last line).
- Tab (or the prepend icon on touch devices): autocompletes the current line against the command list. A single match is completed. With several matches, the longest common prefix is filled in and the list is posted as an `autocomplete` event.

---

## 6. Brief: WebcamPanel

**Files (15 .vue):** `components/panels/WebcamPanel.vue`, `components/webcams/` (3), `components/webcams/streamers/` (11), plus `DynamicCamLoader.ts` and `mjpegstreamer.worker.ts`.

- Shown when the socket is connected. Not collapsible on `/cam`.
- Camera switcher when there is more than one webcam: "All" grid (2 columns on md and up) or a single camera. The choice is persisted per page via `gui/setCurrentWebcam` (`view.webcam.currentCam[page]`).
- Services: mjpegstreamer, mjpegstreamer-adaptive, uv4l-mjpeg, iframe, html-video, hlsstream, jmuxer-stream, webrtc-camerastreamer, webrtc-janus, webrtc-mediamtx, webrtc-go2rtc. Anything else shows "unknown".
- Also: FPS display and nozzle crosshair.
- Empty state: `NoWebcam`.
- i18n `Panels.WebcamPanel.*`.

## 7. Brief: SpoolmanPanel

**Files (7):** `components/panels/SpoolmanPanel.vue`, `components/panels/Spoolman/` (3: ActiveSpool, ToolsDropdown, ToolsDropdownItem), `components/dialogs/SpoolmanChangeSpoolDialog.vue`, `components/dialogs/SpoolmanChangeSpoolDialogRow.vue`. Separately: `components/dialogs/StartPrintDialogSpoolman.vue`. i18n `Panels.SpoolmanPanel.*`.

- Title appends the health status when it is not healthy.
- Active spool card: colour (including multi-colour), vendor, name, material, weight and length. Clicking it changes the spool.
- Tools dropdown: shown when `gcode_macro T<n>` objects have `spool_id`. Each entry shows its spool.
- Change-spool dialog:
  - Refreshes spools when opened.
  - Searches id, comment, name, vendor, material and location; also accepts `web+spoolman:s-<id>`.
  - Columns: filament, material, last used, weight.
  - Selecting a spool:
    - Normal case: `server/spoolman/setActiveSpool`.
    - For a tool: writes the DB `lane_data/<T>` entry, then sends `SET_GCODE_VARIABLE MACRO=<T> VARIABLE=spool_id VALUE=<id>`, then (if save_variables exists) `SAVE_VARIABLE VARIABLE=<t>__spool_id VALUE=<id>`.
    - For an AFC lane: `SET_SPOOL_ID LANE=<l> SPOOL_ID=<id>`. Eject sends `SPOOL_ID=` (empty).
- Overflow menu: Eject (confirmation, then `setActiveSpool(null)`) and "Open Spoolman" (opens in a new tab).

## 8. Brief: MmuPanel (Happy Hare)

**Files (37):** `components/panels/MmuPanel.vue`, `components/panels/Mmu/` (23), `components/dialogs/Mmu*.vue` (11), `components/mixins/mmu.ts`. Separately: `components/dialogs/StartPrintDialogMmu.vue`. i18n `Panels.MmuPanel.*`.

- Gated on `printer.mmu`. When disabled, the title shows Disabled and controls are dimmed.
- Menu:
  - Edit TTG map dialog, Edit gate map dialog.
  - Recover state dialog, Maintenance dialog (actions, config, LEDs, units).
  - `MMU_STATS SHOWCOUNTS=1`, Sync Spoolman, `MMU_CHECK_GATES`.
- Settings (all in `view.mmu.*`): showClogDetection, showTtgMap, showDetails, largeFilamentStatus, showUnavailableSpoolColor, showName, showLogos, showClimate.
- Body:
  - Unit and gate graphics (plus a bypass unit). Per-gate menu: select, edit, `MMU_PRELOAD`, `MMU_EJECT`, `MMU_CHANGE_TOOL`.
  - Filament status (encoder, sensors, sync feedback, temperature).
  - Clog and flowguard meters, gate summary, TTG map.
  - Controls: `MMU_PRELOAD`, `MMU_EJECT`, `MMU_CHECK_GATE`, `MMU_RECOVER`, `MMU_UNLOCK`, `MMU_UNLOAD`, `MMU_LOAD`.
  - "Last Error" (reason for pause).
- Other commands used: `MMU_SELECT`, `MMU_HOME`, `MMU_SERVO`, `MMU_GATE_MAP`, `MMU_TTG_MAP`, `MMU_REMAP_TTG`, `MMU_ENDLESS_SPOOL`, `MMU_SYNC_GEAR_MOTOR`, `MMU_LED`, `MMU_GRIP`/`MMU_RELEASE`, `MMU_MOTORS_ON`/`MMU_MOTORS_OFF`, `MMU_TEST_CONFIG`, `MMU_SOFTWARE_VARS`, `MMU_SPOOLMAN`, `MMU_SLICER_TOOL_MAP`.

## 9. Brief: AfcPanel (Box Turtle / AFC)

**Files (25):** `components/panels/AfcPanel.vue`, `components/panels/Afc/` (15), `components/dialogs/AfcSettingsDialog*.vue` (4), `components/dialogs/AfcUnitLane{Filament,Infinite,MappingTool}Dialog.vue` (3), `components/mixins/afc.ts`. Separately: `components/dialogs/StartPrintDialogAfc.vue`, `components/dialogs/StartPrintDialogAfcTool.vue`. i18n `Panels.AfcPanel.*`.

- Header buttons:
  - `AFC_CALIBRATION`, `TURN_ON_AFC_LED`/`TURN_OFF_AFC_LED`, `AFC_GET_TD_ONE_DATA`.
  - Brush (`wipe_cmd`, default `AFC_BRUSH`), Park (`park_cmd`, default `AFC_PARK`).
  - Download debug JSON (`afc_debug.json`).
- Settings: show unit, tool, filament name, lane infinite spool, TD, unit icons; hide extruders and units.
- Body:
  - Message banner with `AFC_CLEAR_MESSAGE`.
  - Bypass state.
  - Per extruder: ramming, pre- and post-extruder sensors, buffer, state.
  - Per unit and lane: reel graphic and hub.
- Lane actions: `CHANGE_TOOL LANE=`, `TOOL_UNLOAD LANE=`, `LANE_UNLOAD LANE=`.
- Lane dialogs:
  - Filament: `SET_COLOR`/`SET_MATERIAL`/`SET_WEIGHT LANE=`.
  - Infinite spool: `SET_RUNOUT LANE= RUNOUT=`.
  - Mapping: `SET_MAP LANE= MAP=`.
  - Spool: via the Spoolman dialog.
- Settings dialog:
  - Extruder: `UPDATE_TOOLHEAD_SENSORS`, `SAVE_EXTRUDER_VALUES`.
  - Hub: `SET_BOWDEN_LENGTH HUB=`.
  - Lane: `SET_HUB_DIST`, `SAVE_HUB_DIST`.
