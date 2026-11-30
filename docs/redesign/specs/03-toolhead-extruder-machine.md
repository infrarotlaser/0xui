# Functional spec: Toolhead, Extruder and Machine Settings panels (Mainsail v2.19.0)

## 0. Shared plumbing

**Send path.** Every command is sent the same way: `server/addEvent {message: gcode, type:'command'}`, which echoes it to the console, followed by `$socket.emit('printer.gcode.script', {script}, {loading?})`.

**Loading keys** (`src/plugins/webSocketClient.ts:186-198, 177-183, 320-327`):

- A key is added to `state.socket.loadings` on emit.
- It is removed when the response for that id arrives (result or error) and on socket drop or disconnect.
- `emit` is a no-op when the socket is not OPEN.
- Panels read it through `loadings` in `mixins/base.ts:102`.

**State helpers** (`src/components/mixins/base.ts`):

- `klipperReadyForGui` = socket connected && `klippy_state === 'ready'`.
- `printer_state` = `print_stats.state ?? idle_timeout.state`. When it is `paused` and `gcode_macro TIMELAPSE_TAKE_FRAME.is_paused` is set, it is treated as `printing`.
- `printerIsPrintingOnly` = ready && state is `printing`.
- The Toolhead panel checks `['printing'].includes(printer_state)` directly, so a paused print leaves every toolhead control enabled.

**Dashboard gating** (`src/store/gui/getters.ts:61-71`):

- `toolhead-control` and `machine-settings` are removed when `printer/getKinematics` (`configfile.settings.printer.kinematics ?? 'none'`) is `none`.
- `extruder-control` is removed when `printer/getExtruders` is empty. That getter lists configfile keys matching `/^(extruder)\d?$/`.

**Keyboard shortcuts.** None. The only keyboard behaviour is Enter submitting inside the inputs, plus key filtering in NumberInput and ToolSlider.

**i18n prefixes:** `Panels.ToolheadControlPanel.*`, `Panels.ZoffsetPanel.*`, `Panels.ExtruderControlPanel.*` (including `.PressureAdvanceSettings.*` and `.FirmwareRetractionSettings.*`), `Panels.MachineSettingsPanel.*` (including `.MotionSettings.*`), `Settings.ControlTab.*`, `App.NumberInput.*`, `Buttons.Save`.

**Scope notes:**

- `src/components/panels/Machine/*` is not used by `MachineSettingsPanel` at all.
- Pressure advance and firmware retraction live in the Extruder panel.
- No `_CLIENT_EXTRUDE` or `_CLIENT_RETRACT` exists anywhere in `src` (grep confirmed). Extrude and retract go through `_CLIENT_LINEAR_MOVE`.

### ControlMixin (`src/components/mixins/control.ts`)

**Values:**

- `feedrateXY = gui.control.feedrateXY ?? 100` and `feedrateZ ?? 10`. The store defaults are 100 and 25. The `F` value sent is always feedrate × 60.
- `homedAxes = toolhead.homed_axes ?? ''`. `x/y/zAxisHomed` test `homedAxes.includes(axis)`.
- `existsClientLinearMoveMacro` = `'_CLIENT_LINEAR_MOVE' in printer.gcode.commands`.

**Config-presence getters** (`src/store/printer/getters.ts:736-786`):

- `existsQGL`: `quad_gantry_level` in configfile.settings.
- `existsZtilt`: `Z_TILT_ADJUST` in gcode.commands, falling back to `z_tilt` in settings.
- `existsBedTilt` (`bed_tilt`), `existsBedScrews` (`bed_screws`), `existsDeltaCalibrate` (`delta_calibrate`), `existsScrewsTilt` (`screws_tilt_adjust`), `existsFirmwareRetraction` (`firmware_retraction`).

**Button colours:**

- `colorQuadGantryLevel`: primary if `quad_gantry_level.applied ?? true`, otherwise warning.
- `colorZTilt`: checks `z_tilt.applied`, then Kalico's `z_tilt_ng.applied`; defaults to true.
- Home buttons: primary when the axis is homed, warning when not.

**Action button:**

- `defaultActionButton` (`gui/getDefaultControlActionButton`) is `qgl` if QGL exists, else `ztilt` if Z-tilt exists, else `m84`.
- `actionButton` = `gui.control.actionButton ?? default`, reverted to the default when the chosen one is not available (see Quirks 1).

**Commands:**

| method          | G-code                      | loading               |
| --------------- | --------------------------- | --------------------- |
| doHome          | `G28`                       | homeAll               |
| doHomeX / Y / Z | `G28 X` / `G28 Y` / `G28 Z` | homeX / homeY / homeZ |
| doHomeXY        | `G28 X Y`                   | homeXY                |
| doQGL           | `QUAD_GANTRY_LEVEL`         | qgl                   |
| doZtilt         | `Z_TILT_ADJUST`             | zTilt                 |
| doSend(g)       | g as given                  | none                  |

**`doSendMove(axisStr, feedrate)`**, where `axisStr` looks like `X-10`:

- With the macro: `_CLIENT_LINEAR_MOVE X=-10 F=6000`. Each token becomes `axis=parseFloat(rest)`. No ABSOLUTE parameter is sent.
- Fallback: `SAVE_GCODE_STATE NAME=_ui_movement\nG91\nG1 X-10 F6000\nRESTORE_GCODE_STATE NAME=_ui_movement`.

**`toolchangeMacros`:**

- Keys of `gcode.commands` matching `/^T\d+/`, sorted numerically.
- Fallback: printer objects `gcode_macro t\d+`.

## 1. ToolheadControlPanel (`src/components/panels/ToolheadControlPanel.vue`)

**Visibility.** Rendered only when `klipperReadyForGui`. The panel is collapsible. `controlStyle = gui.control.style ?? 'bars'`.

**Header 3-dot menu:**

- Shown when (style ≠ bars && (Z-tilt || QGL)) || bed_screws || bed_tilt || delta_calibrate || screws_tilt_adjust.
- The activator is disabled while printing.
- This panel's own `actionButton` getter skips the mixin's availability check.

| item                                                       | shown when                                      | sends                                                        |
| ---------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Motors off (`Settings.ControlTab.MotorsOff`, isDefault='') | style≠bars && actionButton≠m84                  | `M84`                                                        |
| "Z-Tilt Adjust"                                            | style≠bars && existsZtilt && actionButton≠ztilt | `Z_TILT_ADJUST` (zTilt)                                      |
| "Quad Gantry Level"                                        | style≠bars && existsQGL && actionButton≠qgl     | `QUAD_GANTRY_LEVEL` (qgl)                                    |
| BED TILT CALIBRATE                                         | bed_tilt                                        | `BED_TILT_CALIBRATE`                                         |
| BED SCREWS ADJUST                                          | bed_screws                                      | `BED_SCREWS_ADJUST`                                          |
| DELTA CALIBRATE                                            | delta_calibrate                                 | `DELTA_CALIBRATE`                                            |
| SCREWS TILT CALCULATE + sub-menu CW/CCW                    | screws_tilt_adjust                              | `SCREWS_TILT_CALCULATE`, `… DIRECTION=CW`, `… DIRECTION=CCW` |

**Cog settings menu** (`src/components/panels/ToolheadControls/ToolheadPanelSettings.vue`):

- Five checkboxes, each saved with `gui/saveSetting`, all defaulting to true.
- `view.toolhead.showPosition` (PositionOutput), `showCoordinates` (CoordinateFields), `showControl` (ControlButtons), `showZOffset` (ZOffset), `showSpeedFactor` (SpeedFactor).

**Body order:**

1. MoveToControl.
2. The axis control component `${style}-control`, shown when `showControl && !(printing && gui.control.hideDuringPrint)`.
3. ZoffsetControl, if `showZOffset`.
4. Speed factor slider, if `showSpeedFactor`.

### 1a. MoveToControl (`src/components/panels/ToolheadControls/MoveToControl.vue`)

The container renders only if showPosition or showCoordinates is on.

**Position row** (showPosition):

- Shows `Position: Absolute|Relative` from `gcode_move.absolute_coordinates ?? true`. The label is hidden when width ≤ 320.
- On the right, `bed_mesh.profile_name` with a grid icon, if it is non-empty.

**Coordinate fields** (showCoordinates; X, Y and Z use MoveToInput, `src/components/inputs/MoveToInput.vue`):

| aspect        | behaviour                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| value         | `gcode_move.gcode_position` with toFixed(2) for X/Y and toFixed(3) for Z; re-synced by a watcher on every change |
| label         | `[ live ]` from `motion_report.live_position`, same precision                                                    |
| suffix / step | axis letter; step 0.01 (Z 0.001)                                                                                 |
| readonly      | while printing                                                                                                   |
| disabled      | axis not homed                                                                                                   |
| focus         | selects the text (unless readonly)                                                                               |
| blur          | reverts to current position                                                                                      |
| Enter         | submits                                                                                                          |

**Submit (any field)** builds one script:

- Without the macro it starts with `SAVE_GCODE_STATE NAME=_ui_movement`, `G90`.
- If Z changed, the Z move goes first: `_CLIENT_LINEAR_MOVE Z={z} F={fZ*60} ABSOLUTE=1`, or `G1 Z{z} F{fZ*60}`.
- If X or Y changed, one line with only the changed axes: `_CLIENT_LINEAR_MOVE X={x} Y={y} F={fXY*60} ABSOLUTE=1`, or `G1 X{x} Y{y} F{fXY*60}`.
- Without the macro it ends with `RESTORE_GCODE_STATE NAME=_ui_movement`. Lines are joined with `\n`.
- "Changed" is a string comparison against the formatted current position.
- No loading key is used.

### 1b. Axis control styles

Gating differs by style:

|                       | Bars                                                    | Cross                                                                     | Circle                                                                               |
| --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| move buttons disabled | printing only (no homed check)                          | axis not homed, no step selected, or printing                             | axis not homed, or printing (CSS pointer-events)                                     |
| reverseX/Y/Z honoured | no                                                      | yes                                                                       | yes                                                                                  |
| step source           | `stepsXY`, `stepsZ` (defaults [100,10,1], [25,1,0.1])   | `stepsAll` (default [0.1,1,10,25,50,100]), one selected step for all axes | `stepsCircleXY` [1,10,50,100], `stepsCircleZ` [0.1,1,10,50]; ring index 0 = smallest |
| action button         | QGL and Z-tilt shown separately if they exist, plus M84 | one slot by `actionButton`: qgl / ztilt / M84                             | one slot by `actionButton`                                                           |
| XY home               | extra "XY" button if enableXYHoming                     | replaces the X and Y buttons with XY                                      | bottom-left wedge becomes XY, and Home All moves to a centre circle                  |

**Bars** (`src/components/panels/ToolheadControls/BarsControl.vue`):

- Top row: ALL (`G28`, homeAll, primary when 'xyz' is homed); optional XY (`G28 X Y`, but the button watches homeAll); QGL (`Panels.ToolheadControlPanel.QGL`); ZTilt (`.ZTilt`); M84 (primary if anything is homed).
- Each axis row: minus buttons in descending order (`–{s}`), the axis home button in the middle (`G28 X/Y/Z`), then plus buttons ascending.
- Each move calls `doSendMove('X-'+s, feedrateXY)`; Z uses feedrateZ.
- Everything is disabled only while printing.

**Cross** (`src/components/panels/ToolheadControls/CrossControl.vue`):

Direction buttons (r = reverse flag for that axis):

| button      | sends                |
| ----------- | -------------------- |
| Y up        | `Y{r?'-':'+'}{step}` |
| Y down      | the opposite sign    |
| X left      | `X{!r?'-':'+'}`      |
| X right     | `X{r?'-':'+'}`       |
| Z up / down | same pattern as Y    |

- **Home block** (moves below the pad when width ≤ 300):
  - Row 1: ALL, plus the action slot: QGL (qgl), Z-tilt (zTilt), or M84.
  - Row 2: X, Y, Z; or XY + Z when enableXYHoming (the XY button watches homeY).
- **Step toggle (mandatory):**
  - Items are the unique values of `stepsAll`, sorted ascending.
  - `gui.control.selectedCrossStep` stores an index into that list; default null. Every change is saved with saveSetting.
  - Disabled while printing.
- **Empty list:** if `stepsAll` is empty, a warning box shows `PleaseConfigureSteps` and a link to `/settings/interface` (`SettingsInterfaceControl`).

**Circle** (`src/components/panels/ToolheadControls/CircleControl.vue`):

- An SVG with four XY rings and two Z rings (four steps each); ring labels show the step value or `--`.
- The X, Y and Z home wedges are disabled only while printing.
- Bottom-left wedge: Home All (`G28`), or XY (`G28 X Y`) when enableXYHoming, with Home All moving to a centre circle.
- Right-side special button:
  - QGL button if existsQGL && actionButton=qgl.
  - Otherwise the Z-TILT button if existsZtilt && actionButton=ztilt.
  - Otherwise M84.
- The special button's click handler and colour always prefer QGL when QGL exists.
- No loading spinners.

### 1c. ZoffsetControl (`src/components/panels/ToolheadControls/ZoffsetControl.vue` + `src/components/mixins/zoffset.ts`)

**Header.** `ZoffsetPanel.Headline: {homing_origin[2].toFixed(3)}`.

**Clear** (shown when the rounded z offset ≠ 0):

- Sends `SET_GCODE_OFFSET Z=0` plus ` MOVE=1` when `homed_axes === 'xyz'`.
- Loading key babySteppingClear.

**Save** (shown when the offset ≠ 0 and the matching apply command exists):

- The endstop is a probe when the config `endstop_pin` of `stepper_z` (delta: `stepper_a`; generic_cartesian: `carriage carriage_z`) contains `probe:z_virtual_endstop`, ignoring spaces.
- Probe endstop: needs `Z_OFFSET_APPLY_PROBE` in commands. Otherwise: needs `Z_OFFSET_APPLY_ENDSTOP`.
- Sends `gui.control.offsetZSaveOption` if set, else the auto choice (PROBE if probe-endstop and the command exists, else ENDSTOP).
- Then opens a dialog:
  - Printing: SaveInfoDescriptionPrint with an Ok button.
  - Not printing: SaveInfoDescription with SaveConfig (`SAVE_CONFIG`, loading topbarSaveConfig) and Later.

**Baby-step buttons:**

- One per `gui.control.offsetsZ` value (default [0.005,0.01,0.025,0.05]).
- Up: `SET_GCODE_OFFSET Z_ADJUST=+{o} MOVE=1`; down: `Z_ADJUST=-{o}`.
- When not homed on xyz there is no MOVE, and the string keeps a trailing space.
- Loading keys babyStepUp / babyStepDown, never displayed.
- Never disabled, including while printing.
- Layout: when width > 510 the down group sits on the left with reversed order.

### 1d. Speed factor

- Uses ToolSlider with target `gcode_move.speed_factor ?? 1`, multiplier 100, min 1, max 200, step 5, dynamicRange, input field.
- Sends `M220 S{n}`.

### ToolSlider rules (`src/components/inputs/ToolSlider.vue`)

**Value and send:**

- value = round(target × multi).
- Send: `${command} ${attr}${(max(1,value)*attributeScale).toFixed(0)}`.

**Triggers:**

- Slider change is debounced 250 ms.
- The −/+ icons move by one step and send immediately.
- − is disabled at min.
- - is disabled at max unless dynamicRange is on.
- dynamicRange grows the max by floor(max/2) once the value reaches it.

**Input field and validation:**

- Enter submits. Blur reverts.
- Keys `e`, `E`, `+` are blocked; `-` too when min ≥ 0.
- Error keys: `App.NumberInput.NoEmptyAllowedError`, `GreaterOrEqualError`, `MustBeBetweenError` (the last only when not dynamicRange).
- Reset icon sets the value to defaultValue (100) and sends.

**Touch lock:**

- On touch devices, `uiSettings.lockSlidersOnTouchDevices` adds a lock toggle.
- After a send, it re-locks after `lockSlidersDelay` seconds.

## 2. ExtruderControlPanel (`src/components/panels/ExtruderControlPanel.vue`)

**Visibility.** `klipperReadyForGui && getExtruders.length > 0`.

**Header 3-dot menu** (shown if any macro below is found):

- Macros come from `printer/getMacros`, which excludes names starting with `_` and macros with `rename_existing`. Names are matched case-insensitively.

| item                       | macro names                                          | disabled when |
| -------------------------- | ---------------------------------------------------- | ------------- |
| Unload (`.UnloadFilament`) | UNLOAD_FILAMENT, FILAMENT_UNLOAD                     | !canExecute   |     | printing |
| Load (`.LoadFilament`)     | LOAD_FILAMENT, FILAMENT_LOAD                         | !canExecute   |     | printing |
| Purge (`.PurgeFilament`)   | PURGE_FILAMENT, FILAMENT_PURGE                       | !canExecute   |     | printing |
| CleanNozzle                | CLEAN_NOZZLE, NOZZLE_CLEAN, WIPE_NOZZLE, NOZZLE_WIPE | printing      |

- canExecute = `extrudePossible`, or the macro's gcode contains `printer.extruder.can_extrude`, `TEMPERATURE_WAIT` or `M109`.
- When a macro is blocked, a tooltip shows `ExtruderTempTooLow {min_extrude_temp ?? 170} °C`.
- Buttons are MacroButton (`src/components/inputs/MacroButton.vue`):
  - Click sends the macro name (loading `macro_{name}`).
  - If the macro has parameters not starting with `_`, a drop-down form sends `NAME P=v …`. Values with spaces are quoted. G/M-style macro names use `Pv` instead of `P=v`.

**Cog settings menu** (`src/components/panels/Extruder/ExtruderPanelSettings.vue`):

- Checkboxes for `view.extruder.showTools` (only if tool macros exist), `showExtrusionFactor`, `showPressureAdvance`, `showFirmwareRetraction` (only if firmware_retraction is configured), `showExtruderControl`.
- All default to true.

**Sections, in order:**

1. **Tools** (`src/components/panels/Extruder/ExtruderControlPanelTools.vue`, `ExtruderControlPanelToolsItem.vue`):
   - Shown if showTools and T-macros exist; rows of at most 6, balanced.
   - Button text is the uppercased name; click sends `T{n}`. Disabled while printing.
   - Active = `gcode_macro Tn.active`. Active background is primary if xyz is homed, warning otherwise.
   - Colour dot: Spoolman spool (`macro.spool_id` → `filament.color_hex`), otherwise the macro variable `color`/`colour` (empty or 'undefined' means no dot).

2. **Extrusion factor** (`src/components/panels/Extruder/ExtrusionFactorSettings.vue`):
   - ToolSlider with target `gcode_move.extrude_factor`, ×100, min 1, max 200, step 1, input field, no dynamic range.
   - Sends `M221 S{n}`.

3. **Pressure advance:**
   - No `extruder_stepper *` printer objects: `ExtruderPressureAdvanceSettings.vue`.
     - The extruder select appears only if more than one printer object starts with `extruder` (excluding `extruder_stepper`). Its label is `.PressureAdvanceSettings.Extruder`.
     - It follows `toolhead.extruder`. A reset icon appears when the selection differs from the active extruder.
   - Otherwise: one `ExtruderStepperPressureAdvanceSettings.vue` per stepper, sorted.
     - The heading is the capitalised name, plus `SyncedWithExtruder {extruder: motion_queue}` when set.
     - The main extruder's PA is not shown in this case.
   - Fields (`src/components/panels/Extruder/PressureAdvanceSettings.vue`):

     | field          | current               | default                                                      | min / max | step / spinner | dec |
     | -------------- | --------------------- | ------------------------------------------------------------ | --------- | -------------- | --- |
     | Advance (s)    | `pressure_advance`    | config `pressure_advance ?? 0`                               | 0 / none  | 0.001 ×1       | 3   |
     | SmoothTime (s) | `smooth_time ?? 0.04` | config `pressure_advance_smooth_time ?? smooth_time ?? 0.04` | 0 / 0.2   | 0.001 ×10      | 3   |

     Values are floored to three decimals.

   - Sends `SET_PRESSURE_ADVANCE EXTRUDER={name without "extruder_stepper "} ADVANCE={v}` or `SMOOTH_TIME={v}`, debounced 500 ms.

4. **Firmware retraction** (`src/components/panels/Extruder/FirmwareRetractionSettings.vue`):
   - Requires `firmware_retraction` in the config.
   - Current values come from the printer object; defaults from configfile.settings.

     | param                       | min | step / spinner | dec | current fallback |
     | --------------------------- | --- | -------------- | --- | ---------------- |
     | RETRACT_LENGTH (mm)         | 0   | 0.01 ×10       | 2   | 0                |
     | RETRACT_SPEED (mm/s)        | 1   | 1 ×5           | 0   | 20               |
     | UNRETRACT_EXTRA_LENGTH (mm) | 0   | 0.01 ×10       | 2   | 0                |
     | UNRETRACT_SPEED (mm/s)      | 1   | 1 ×5           | 0   | 10               |

     The default for UNRETRACT_SPEED falls back to 0 when not configured.

   - Sends `SET_RETRACTION {PARAM}={v}`, debounced 500 ms.

5. **Extruder control** (`src/components/panels/Extruder/ExtruderControlPanelControl.vue`):
   - **FilamentLength (mm):**
     - NumberInput on `gui.control.extruder.feedamount` (default 25): min 0.01, max = `max_extrude_only_distance ?? 50` of the active extruder, step 0.01 ×100, dec 2.
     - Quick buttons from `feedamounts` (default [50,25,10,5,1]), sorted descending.
     - Values are saved to gui settings only; nothing is sent to the printer.
     - A watcher clamps feedamount to that max when the max changes, for example on a tool change.
   - **ExtrusionFeedrate (mm/s):**
     - Field on `feedrate` (default 5): min 0.01, no max, step 0.01 ×100, dec 2.
     - Quick buttons from `feedrates` [10,5,2,1], sorted descending.
   - **Extrude / Retract buttons:**
     - Disabled when `!printer[toolhead.extruder].can_extrude`, or feedamount × extrude_factor > max, or printing.
     - `min_extrude_temp` is display-only, used in the tooltip.
     - Tooltip shows ExtruderTempTooLow, or TooLargeExtrusion with Requested and Allowed values.
   - **Extrude/retract G-code:**
     - With the macro: `_CLIENT_LINEAR_MOVE E={±len} F={feedrate*60}`.
     - Fallback: `SAVE_GCODE_STATE NAME=_ui_extrude\nM83\nG1 E{±len} F{feedrate*60}\nRESTORE_GCODE_STATE NAME=_ui_extrude`.
     - Loading keys btnExtrude / btnRetract.
   - **Estimate line** (`src/components/panels/Extruder/EstimatedExtrusionOutput.vue`):
     - Shown if `control.extruder.showEstimatedExtrusionInfo`.
     - Text: `EstimatedExtrusion ~ round(feedamount·extrudeFactor·fd²/nd²) mm @ round(π(fd/2)²·feedrate·speed_factor·10)/10 mm³/s - ⌀ nd mm`. fd defaults to 1.75 and nd to 0.4.
     - A warning tooltip lists the speed and extrusion factor % when either is ≠ 1.

## 3. MachineSettingsPanel (`src/components/panels/MachineSettingsPanel.vue`)

**Visibility.** `klipperReadyForGui`. Never disabled, including while printing. Current values come from `toolhead`; defaults (used by the reset icon) from configfile `printer`.

| field (i18n `MotionSettings.*`)                                     | param                  | current                              | default | min / max  | step / spinner | dec |
| ------------------------------------------------------------------- | ---------------------- | ------------------------------------ | ------- | ---------- | -------------- | --- |
| Velocity (mm/s)                                                     | VELOCITY               | trunc(max_velocity ?? 300)           | 300     | 1 / none   | 1 ×5           | 0   |
| SquareCornerVelocity                                                | SQUARE_CORNER_VELOCITY | floor1(square_corner_velocity ?? 8)  | 8       | 0.1 / none | 0.1 ×1         | 1   |
| Acceleration (mm/s²)                                                | ACCEL                  | trunc(max_accel ?? 3000)             | 3000    | 1 / none   | 1 ×100         | 0   |
| MaxAccelToDecel (only if `toolhead.minimum_cruise_ratio` is absent) | ACCEL_TO_DECEL         | trunc(max_accel_to_decel ?? accel/2) | 1500    | 1 / none   | 1 ×100         | 0   |
| MinimumCruiseRatio (%) (only if it exists)                          | MINIMUM_CRUISE_RATIO   | round(v×100)                         | 0.5→50  | 0 / 99     | 1 ×5           | 0   |

- Sends `SET_VELOCITY_LIMIT {PARAM}={v}`, debounced 500 ms.
- The cruise ratio is divided by 100 before sending.

## 4. NumberInput rules (`src/components/inputs/NumberInput.vue`)

- The text value mirrors `target` and re-syncs when target changes.
- Blur reverts to target, so typed text is lost unless submitted.
- Enter submits.
- Focus selects the text.
- Parsing accepts a comma as the decimal separator; empty parses as 0.
- Key filter is the same as ToolSlider.
- Errors (only when outputErrorMsg is set):
  - No max and value < min: `GreaterOrEqualError {min}`.
  - Max set and value out of range: `MustBeBetweenError {min,max}`.
  - An invalid value blocks submit.
- Spinner buttons:
  - ± (step × spinnerFactor), rounded to `dec`, clamped to min/max, and submitted immediately.
  - Up is disabled at max; down is disabled at min.
- Reset icon (when defaultValue is set and the value differs) sets the default and submits.
- Emits `{name: param, value}`.

## 5. Settings → Control tab (`src/components/settings/SettingsControlTab.vue`)

Keys live under `gui.control.*` (defaults in `src/store/gui/index.ts:39-64`).

**Toolhead options:**

- `style` (bars / circle / cross).
- `actionButton` (shown only for circle/cross with more than one option; m84 / qgl / ztilt, with an "IsDefault" label on the default).
- `hideDuringPrint`, `enableXYHoming`.
- `reverseX/Y/Z` (circle/cross only).
- `feedrateXY` and `feedrateZ`: must be > 0 (`ValueGreaterThan`); on blur, invalid values reset to 100 and 25.

**Step lists:**

- Values are stored as absolute numbers with duplicates removed.
- Allowed counts: `stepsAll` 1–9 (cross); `stepsCircleXY` and `stepsCircleZ` 1–4; `stepsXY` and `stepsZ` 1–3; `offsetsZ` 1–4.
- Extruder: `extruder.feedamounts` and `feedrates` 1–5.
- Error keys: `MinimumValues` / `MaximumValues(Visibility)`.

**Other:**

- `offsetZSaveOption`: null means Auto(…), or ENDSTOP / PROBE if those commands exist. Shown only when an endstop_pin is found.
- `extruder.showEstimatedExtrusionInfo`.

## 6. Quirks — replicate or fix?

1. `control.ts:80` calls the non-existent getter `printer/existsZTilt` (the real one is `existsZtilt`). As a result, an explicit `ztilt` choice in Cross/Circle always falls back to the default. If both QGL and Z-tilt exist, Z-tilt cannot be chosen.
2. `ToolheadControlPanel.vue:153` overrides `actionButton` without that check, so the 3-dot menu and the style component can disagree about which action is shown.
3. `CircleControl.vue:681-701`: the click handler and colour prefer QGL whenever QGL exists, regardless of the `actionButton` choice.
4. The XY home button watches the wrong loading key: Bars watches `homeAll` (`BarsControl.vue:18`), Cross watches `homeY` (`CrossControl.vue:190, 302`), but `doHomeXY` emits `homeXY`.
5. Bars has no homed gating on moves and ignores the reverse flags.
6. Circle uses `stepsZ.length >= 0 ? stepsZ[i] : 0`, which is always true. With fewer than four steps it can send `Z+undefined`.
7. Cross `selectedCrossStep` is an index (default null). Whether the mandatory toggle auto-selects the first step on mount needs a runtime check. If it does not, the direction buttons stay disabled until the user picks a step.
8. MoveTo: the `valid` flags are never updated. Submitting with nothing changed sends a bare SAVE/G90/RESTORE, or an empty script when the macro exists.
9. Z-offset baby-step G-code has a trailing space when not homed.
10. The single `@Debounce(500)` on sendCmd is shared across all fields of a component (pressure advance, firmware retraction, velocity limits). Edits to different fields within 500 ms drop all but the last.
11. `submit-on-blur` is passed to NumberInput (`ExtruderControlPanelControl.vue:20`) but is not a declared prop, so it does nothing.
12. The toolhead "printing" gate excludes `paused`. The extruder side uses `printerIsPrintingOnly`. Both treat a timelapse pause as printing.
13. When any `extruder_stepper` exists, the primary extruder's pressure advance UI is hidden.
14. The UNRETRACT_SPEED default falls back to 0, while the current-value fallback is 10.
15. The settings getters sort the stored step arrays in place, mutating state.
