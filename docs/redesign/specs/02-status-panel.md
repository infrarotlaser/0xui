# Dashboard status area: functional spec (Mainsail v2.19.0)

All paths are relative to `C:/Users/atlas/Documents/Coding Projects/0xui/src/`. Items tagged **quirk** are reproduced exactly as the code does them, so you can decide whether to keep them.

## 0. Shared base getters (`components/mixins/base.ts`)

- `socketIsConnected` = `socket.isConnected`. `klippyIsConnected` = `server.klippy_connected`.
- `klipperState` = `'disconnected'` if klippy is not connected, else `server.klippy_state`.
- `klipperReadyForGui` = socket connected && klipperState==='ready'.
- `printer_state` = `print_stats.state ?? idle_timeout.state ?? ''`. If it is `'paused'` and `printer['gcode_macro TIMELAPSE_TAKE_FRAME'].is_paused` is set, it reports `'printing'`.
- `printerIsPrinting` = ready && state in [printing, paused].
- `loadings` = `socket.loadings`. Buttons pass a `{loading:name}` emit option and show a spinner while that name is in the list.
- `isPrinterPowerOff` is true when all of these hold: power devices exist, the device named `printerPowerDevice` exists, its status==='off', and klippy is not connected.
- `printerPowerDevice` = `uiSettings.powerDeviceName`, else the device named "printer" (case-insensitive), else `'printer'`.
- Panels are collapsible. The expanded state is persisted with `gui/saveExpandPanel` and read with `gui/getPanelExpand(cardClass, viewport)`. Card classes: `status-panel`, `min-settings-panel`.

## 1. `components/panels/StatusPanel.vue`

Render order: MinSettingsPanel, KlippyStatePanel, then the main panel (`v-if klipperReadyForGui`), then the cancel ConfirmationDialog.

**Header**

- Title (`printerStateOutput`):
  - `''` → `Panels.StatusPanel.Unknown`
  - standby with `idle_timeout.state==='Printing'` → literal `"Busy"`
  - printing or paused → `"{printPercent}% Printing"` / `"{printPercent}% Paused"`
  - any other state → the state string with its first letter capitalized. These are hardcoded English strings, not i18n.
- Icon slot: when printing or paused, a circular progress showing `printPercent = floor(printer/getPrintPercent*100)`.

**Toolbar buttons**

| Button (i18n `Panels.StatusPanel.*`) | Visible when                                                                      | Action                                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| PausePrint (warning)                 | printing                                                                          | `printer.print.pause` {} loading `statusPrintPause`                                                                                  |
| ResumePrint (success)                | paused                                                                            | `printer.print.resume` loading `statusPrintResume`                                                                                   |
| CancelPrint (error)                  | paused; also printing if `uiSettings.displayCancelPrint` (default false)          | if `uiSettings.confirmOnCancelJob` (default false), open the confirm dialog; else `printer.print.cancel` loading `statusPrintCancel` |
| ExcludeObject.ExcludeObject          | printing/paused && `exclude_object.objects.length >= 2` && no multi-function menu | open the Exclude Object dialog                                                                                                       |
| PauseAtLayer.PauseAtLayer            | printing/paused && `displayPauseAtLayerButton` && no multi-function menu          | open the PauseAtLayer dialog                                                                                                         |
| ClearPrintStats (primary)            | error, complete, or cancelled                                                     | `printer.gcode.script` `SDCARD_RESET_FILE` loading `statusPrintClear`                                                                |
| ReprintJob (primary)                 | error, complete, or cancelled                                                     | `printer.print.start {filename: print_stats.filename}` loading `statusPrintReprint`                                                  |

- `displayPauseAtLayerButton` = `print_stats.info.total_layer !== null` && a macro `SET_PAUSE_AT_LAYER` or `SET_PAUSE_NEXT_LAYER` exists (`printer/getMacros`).
- Multi-function "⋮" menu: shown when printing/paused and **both** of these entries qualify: ExcludeObject (objects>1) and PauseAtLayer (displayPauseAtLayerButton). Each entry is a small full-width button running the same action. **Quirk:** each entry defines a `disabled()` function, but the template never binds it.

**Cancel confirm dialog**

- Strings: `CancelJobDialog.CancelJob` / `CancelJobDialog.AreYouSure`, buttons `Buttons.Yes` / `Buttons.No`.
- On confirm: `printer.print.cancel`.

**Body, in order**

1. Thumbnail/filename block (§2).
2. ExcludeObject current-object row (§4).
3. PauseAtLayer dialog.
4. `print_stats.message`, if truthy: a warning-icon line.
5. `display_status.message` (M117), if truthy: a message line with a close icon. The close icon sends `printer.gcode.script` `M117` (no argument, which clears the message).
6. Tabs:
   - **status**: shown only if `print_stats.filename` is non-empty.
   - **files**: shown if `uiSettings.dashboardFilesLimit` (default 5) > 0.
   - **history**: shown if `dashboardHistoryLimit` (default 5) > 0.
   - **jobqueue**: always shown. Its badge shows `server/jobQueue/getJobsCount` (the raw `queued_jobs.length`), colored primary when >0, grey otherwise.

**Active tab logic**

- Default is `files`.
- On mount, applied in sequence: filename present → `status`; then files tab hidden → `history`; then history tab hidden → `jobqueue`.
- Watching the filename: it becomes empty → `files`; it changes to a new name → `status`.

## 2. `Status/PrintstatusThumbnail.vue`

Shown when `print_stats.filename` is set. It uses `printer.current_file` (metadata).

- **Big thumbnail:** the first entry in `current_file.thumbnails` with width ≥128.
- **Small thumbnail:** the first entry with width and height both in 30..64.
- **URL:** `{apiUrl}/server/files/gcodes/{escapePath(dirOf(current_file.filename)+thumb.relative_path)}?timestamp={current_file.modified}`.
- **Big mode** applies when `uiSettings.boolBigThumbnail` (default true) and a big thumbnail exists. It shows a 200px-high image with the filename overlaid at the bottom (blurred bar).
  - With `uiSettings.printstatusThumbnailZoom` (default true), focusing the image (it has tabindex -1, so clicking focuses it) expands it to its native height scaled to the container width. A ResizeObserver recomputes this, debounced 200ms.
  - With zoom off, the height is 100%.
  - The background is `uiSettings.bigThumbnailBackground`, applied only if it differs from the default `#1e1e1e`.
- **Otherwise:** a filename line plus, if a small thumbnail exists, a 32px image. If a big thumbnail also exists, hovering the small one shows the big one at 250px in a tooltip.

## 3. Status tab (`Status/Printstatus.vue`)

- printing, paused, error, or cancelled → `PrintstatusPrinting`.
- complete → `PrintstatusComplete`.
- standby with a filename → the tab is empty.

### `PrintstatusPrinting.vue`

Two rows of 4 columns. Labels use `Panels.StatusPanel.*`.

**Row 1**

| Column                   | Main value                                         | Tooltip                                 |
| ------------------------ | -------------------------------------------------- | --------------------------------------- |
| Speed                    | `abs(motion_report.live_velocity.toFixed(0))` mm/s | `Requested: {req} mm/s`                 |
| Flow                     | live flow in mm³/s                                 | `Max: {session max flow} mm³/s` or `--` |
| Filament (or Toolchange) | filament used                                      | progress against the file total         |
| Layer                    | `"{current} of {max}"`                             | object height                           |

- **Speed requested value:** `req = gcode_move.speed/60*speed_factor`. It is capped at `toolhead.max_velocity`; when capped, the raw number is returned, otherwise `toFixed(0)`. If `live_velocity` is null, the main value shows `req` with no tooltip. **Quirk:** `Math.abs(undefined)` gives NaN, which never equals null, so a missing motion_report shows `NaN mm/s`.
- **Flow:** `π*(d/2)²*max(0, motion_report.live_extruder_velocity)`, where `d` = `configfile.settings.extruder.filament_diameter` (default 1.75), shown with `toFixed(1)`. The session maximum is a component-local value and resets on remount. **Quirk:** shows `null mm³/s` when there is no data.
- **Filament / Toolchange:**
  - The value is `print_stats.filament_used`: shown as `x.xx m` if ≥1000 mm, else `x.xx mm`.
  - The tooltip appears only if `current_file.filament_total` exists: `used/1000 (2dp) / total/1000 m = pct %`.
  - If AFC is present (`printer.AFC`), `current_file.filament_change_count > 10`, and `AFC.current_toolchange` is defined, the column is titled `Toolchange` and shows `"{current_toolchange} / {filament_change_count}"`.
- **Layer:** `current` = `printer/getPrintCurrentLayer`, `max` = `getPrintMaxLayers` (see §9). The tooltip shows `ObjectHeight: {current_file.object_height} mm` when it is >0.

**Row 2**

- **Estimate:** `getEstimatedTimeAvg`. Tooltip shows `File:` and `Filament:` estimates.
- **Slicer:** `getEstimatedTimeSlicer`.
- **Total:** `print_stats.total_duration`. Tooltip shows `Print:` (`print_duration`) and `Difference:` (total minus print).
- **ETA:** `getEstimatedTimeETAFormat`.
- Durations are formatted `h:mm:ss` (with a sign for negatives). A value of 0 or empty shows `--`.

### `PrintstatusComplete.vue`

One row:

- **Filament:** used, formatted as above.
- **Slicer:** `current_file.estimated_time`.
- **Print:** `print_duration`.
- **Total:** `total_duration`.

Formatted `h:mm:ss`, or `--`.

## 4. Exclude Object

**`Status/ExcludeObject.vue`**

- Renders only when printing/paused and `exclude_object.objects` is non-empty.
- Shows a nozzle icon, then `exclude_object.current_object` or `--`, then a remove icon (only when current_object is not null). The icon opens a confirmation.
- Confirmation strings: `Panels.StatusPanel.ExcludeObject.ExcludeObjectHeadline`, text `ExcludeObjectText {name}`, action button `ExcludeObject` (primary color).
- On confirm: `printer.gcode.script` `EXCLUDE_OBJECT NAME={name}`.
- It hosts the dialog below. The same confirmation is used from the dialog.

**`ExcludeObjectDialog.vue`**

- Persistent, 900px wide, fullscreen on mobile, with a close button.
- Layout: map on the left, list on the right (stacked on mobile).
- Hover name is shared: the list sets it, and the map highlights it.

**`ExcludeObjectDialogList.vue`**

- One row per object, showing its name.
- An excluded object (in `excluded_objects`) shows a chip `ExcludeObject.Excluded`; otherwise a close icon opens the confirmation.
- Hovering or clicking a row sets the hover name.

**`ExcludeObjectDialogMap.vue`**

- SVG viewBox spans `toolhead.axis_minimum`..`axis_maximum` for X and Y (defaults 0..200), with Y flipped.
- Grid lines every 50mm, plus X/Y arrows of length max/4.
- Draws objects that have a `polygon`, sorted by shoelace area, largest first so they sit at the back.
- Fill: primary color (`gui.theme.primary`) when hovered, `#6668` when excluded, `#bbb` otherwise.
- Stroke: primary for the current object, `#666` otherwise.
- Mouseover shows a floating name tooltip.
- Clicking opens the confirmation. **Quirk:** this also happens for objects that are already excluded.

## 5. Pause at layer (`Status/PauseAtLayerDialog.vue`)

- Persistent, 400px wide.
- **Type select** (`PauseAtLayer.Type`): `AtLayer` (if the `SET_PAUSE_AT_LAYER` macro exists) and `NextLayer` (if `SET_PAUSE_NEXT_LAYER` exists).
- **Layer field** (`PauseAtLayer.Layer`, atLayer only). It is a free text field with no validation.
- **Call select** (`PauseAtLayer.Call`): `PAUSE` or `M600`.
- **On open:** layer = `print_stats.info.current_layer + 1`; type = atLayer, falling back to nextLayer if the atLayer macro is missing.
- **When the type changes:** call is set from `printer['gcode_macro SET_PRINT_STATS_INFO'].pause_at_layer.call` or `.pause_next_layer.call` (default PAUSE).
- **Warning alerts:**
  - atLayer with `pause_at_layer.enable` → `DescriptionPauseAtLayerActive {layer, call}`.
  - nextLayer with `pause_next_layer.enable` → `DescriptionPauseNextLayerActive {call}`. **Quirk:** it passes `pause_at_layer.call`, not the next-layer call.
- **Buttons:** `Abort` closes. `Accept` adds a `server/addEvent {message, type:'command'}` console entry and sends `printer.gcode.script` with one of:
  - `SET_PAUSE_AT_LAYER ENABLE=1 LAYER={layer} MACRO={call}`
  - `SET_PAUSE_NEXT_LAYER ENABLE=1 MACRO={call}`

## 6. Files tab (`Status/Gcodefiles.vue`, `GcodefilesEntry.vue`)

**List source and filtering**

- Source: `files/getAllGcodes`, i.e. all gcode files under `gcodes/`, recursive, with hidden files (starting with `.` or named `thumbs`) excluded. Filenames are relative paths.
- Filter `uiSettings.dashboardFilesFilter` (default `['new','failed','completed']`) applies only when it has 1 or 2 entries:
  - `new` = `last_status === null`
  - `completed` = `last_status === 'completed'`
  - `failed` = any other non-null status
- Sorted by `modified`, newest first, then sliced to `dashboardFilesLimit`.
- Dispatches `files/requestMetadata` for visible files where neither metadataRequested nor metadataPulled is set.
- Empty state: `Panels.StatusPanel.EmptyGcodes`.

**Row contents**

- Thumbnail (`panels/Gcodefiles/GcodefilesThumbnail.vue`): same small/big rules as §2, URL timestamp from `modified.getTime()`, big image in the tooltip.
- Filename.
- When metadata has been pulled, a description: `Filament: {m or mm} / {g}` (`filament_total`, `filament_weight_total`), then `PrintTime: {formatPrintTime(estimated_time)}` (format `1d 2h 3m 4s`).
- Status icon from `last_status`:
  - in_progress: blue, progress-clock icon
  - completed: green, check icon
  - cancelled: red, close icon
  - anything else: orange, alert icon
  - Its tooltip is the status with `_` replaced by spaces.

**Row actions**

- Click opens StartPrintDialog (§8) with `currentPath=""`.
- Right-click or long-press (600ms) opens a context menu. Opening it emits the EventBus `CLOSE_CONTEXT_MENU` event, which closes any other open context menu.

**Context menu** (i18n `Files.*`)

- `PrintStart`: disabled if printing or not ready.
- `AddToQueue` (requires Moonraker component `job_queue`): `server/jobQueue/addToQueue [filename]`.
- `AddBatchToQueue` (requires `job_queue`): opens the batch dialog.
- `Preheat` (if `preheat_gcode !== null`; disabled in error, printing, or paused): sends `preheat_gcode` through ControlMixin `doSend`.
- `View3D`: router push `/viewer?filename=gcodes/{filename}`.
- `Download`: `window.open({apiUrl}/server/files/gcodes/{escaped})`.
- `EditFile`: `editor/openFile {root:'gcodes', path, filename, size, permissions}`.
- `Rename`: opens `dialogs/GcodefilesRenameFileDialog.vue`.
  - Validation: `Files.InvalidNameEmpty` and `Files.InvalidNameAlreadyExists`.
  - On submit: `server.files.move {source:'gcodes'+currentPath+'/'+item.filename, dest:...+'/'+name}`. **Quirk:** `currentPath` is the Files page's `gui.view.gcodefiles.currentPath`, not the dashboard's.
- `Delete`: confirmation `Files.DeleteSingleFileQuestion {name}`, action button `Buttons.Delete`. On confirm: `server.files.delete_file {path:'gcodes/'+filename}`.

## 7. History tab (`Status/History.vue`, `HistoryEntry.vue`)

**List source**

- `server.history.jobs` in store order. The store is loaded by `server.history.list` with start 0, limit 50, max 100, in Moonraker order (newest first). No sorting is applied.
- **Quirk:** live `added` events are appended at the end.

**Grouping**

- Consecutive jobs with the same `metadata.uuid` and the same `status` merge into one entry, with `count` incremented and `filament_used`, `print_duration`, and `total_duration` summed.
- The list stops at `dashboardHistoryLimit` entries.
- Empty state: `Panels.StatusPanel.EmptyHistory`.

**Entry contents**

- Thumbnail from `job.metadata.thumbnails`, same rules, timestamp `metadata.modified`. Falls back to a file icon.
- `"{count}x "` prefix when count > 1.
- Description: `Filament: {len}/{weight}`.
  - Length: `filament_used`, as `x.x m` (≥1000) or `x mm`.
  - Weight: `filament_used * (metadata weight_total / metadata filament_total)` in g. **Quirk:** the kg branch uses the global `length`.
  - Then `PrintTime: {print_duration}`, or if that is 0, `TotalTime: {total_duration}`.
- Status icon: disabled when `!job.exists`. Its tooltip is `History.StatusValues.{status}`, or the raw status with underscores replaced. **Quirk:** `statusColor` calls the icon helper, so the color is an icon path, which is invalid.

**Context menu**

- `History.Reprint`: shown if `job.exists` and the file is in the store; disabled while printing or not ready. Opens StartPrintDialog with `currentPath='/'+dir`.
- `Files.AddToQueue` (`exists` && `job_queue`): dispatches addToQueue and shows the toast `History.AddToQueueSuccessful {filename}`.
- `Files.AddBatchToQueue`: opens the batch dialog with `showToast`.
- `Buttons.Delete`: `server.history.delete_job {uid: job_id}`. There is **no confirmation**, and only the first job of a merged group is deleted.

## 8. Job queue tab (`Status/Jobqueue.vue`, `JobqueueEntry.vue`, `JobqueueEntryRest.vue`)

**List source and layout**

- `server/jobQueue/getJobs` collapses consecutive jobs with the same filename into one entry with `combinedIds`. It attaches `metadata` from `files/getFile`, and emits `server.files.metadata` for files whose metadata has not been pulled.
- If there are more than 5 entries, the first 4 are shown and the rest are summarized in a "Rest" row. Otherwise up to 5 are shown.
- Empty state: `Panels.StatusPanel.EmptyJobqueue`.

**Entry contents**

- Thumbnail.
- `"{n}x "` prefix when `combinedIds` is non-empty (n = combinedIds+1).
- Description, only when `metadata.metadataPulled`: `Filament: {filament_total m or mm}/{weight g}, PrintTime: {estimated_time as d h m s; seconds dropped when hours>0}`.
- The first entry has a green play button when not printing: `server/jobQueue/start` → `server.job_queue.start` loading `startJobqueue`.

**Context menu** (`JobQueue.*`)

- `StartPrint`: `startByJobId` moves the job to the front, then sends `server.job_queue.post_job {filenames (expanded by count), reset:true}`; once that succeeds, it dispatches `start`.
- `ChangeCount`: opens `dialogs/JobqueueEntryChangeCountDialog.vue`.
  - Label `JobQueue.Count`, initial value combinedIds+1, up/down spinners with a minimum of 1.
  - Validation: `InvalidCountEmpty` and `InvalidCountGreaterZero`.
  - Enter or the button dispatches `changeCount`, which resends the whole list with `post_job reset:true`.
- `RemoveFromQueue`: `server.job_queue.delete_job {job_ids: [...combinedIds, job_id]}`.
- **Quirk:** `printJob` does not check whether a print is already running.

**Rest row** (`JobqueueEntryRest.vue`)

- Headline: `$tc('Panels.StatusPanel.JobqueueMoreFiles', count, {count})`.
- Description: summed filament, weight, and time, each multiplied by the entry count.

`JobqueueEntrySum.vue` (totals plus queue ETA) is used only by `JobqueuePanel`, not on the dashboard.

## 9. Dialogs opened from the tabs

**StartPrintDialog** (`dialogs/StartPrintDialog.vue`)

- 400px wide. Shows the big thumbnail (`StartPrintDialogThumbnail`).
- Title `Dialogs.StartPrint.Headline`.
- Question: `DoYouWantToStartFilenameFilament` if a Spoolman active spool is set, else `DoYouWantToStartFilename {filename}`.
- Optional sections, in order:
  - Exactly one of these, by priority: AFC (if `printer.AFC`) → MMU (if `mmu.enabled` && gate !== -2; offers `Panels.MmuPanel.EditTtgMap`) → Spoolman (if the component exists; select/change spool and alerts `NoSpoolSelected`, `FilamentTypeMismatch`, `TooLessFilament`).
  - Then Timelapse, if the `timelapse` component exists: a switch that sends `machine.timelapse.post_settings {enabled}`.
- `Print` button: disabled while printing or not ready. It builds the path as `currentPath/filename` when the name has no slash, then strips a leading `/`, and sends `printer.print.start {filename}`; on success it navigates to `/` (`switchToDashboard`).
- Opening the dialog requests metadata if it is missing.

**AddBatchToQueueDialog** (`dialogs/AddBatchToQueueDialog.vue`)

- Count field `Files.Count`, default 1, with validation.
- Submit sends `server.job_queue.post_job {filenames: Array(count).fill(name)}`, with an optional toast.

## 10. Store computations (`store/printer/getters.ts`)

**Progress (`getPrintPercent`)**, selected by `gui.general.calcPrintProgress` (default `file-relative`):

- `file-relative`: `(virtual_sdcard.file_position - gcode_start_byte)/(gcode_end_byte - gcode_start_byte)`, clamped to 0..1. Applies only when `current_file.filename === print_stats.filename` and both byte offsets exist; otherwise falls back to `virtual_sdcard.progress`.
- `file-absolute`: `virtual_sdcard.progress`.
- `slicer`: `display_status.progress`.
- `filament`: `filament_used / current_file.filament_total`, capped at 1 (0 if total is 0). Falls back to `virtual_sdcard.progress`.

**Time estimates** (in seconds; 0 means unavailable)

- File: `print_duration/percent - print_duration`.
- Filament: `print_duration/(used/total) - print_duration`, only when total > used.
- Slicer: `current_file.estimated_time - print_duration`.
- All of the above require `print_duration > 0`.
- **Avg:** mean of the sources selected in `gui.general.calcEstimateTime` (default `['file','filament']`), skipping zeros.
- **ETA:** `now + mean of the sources in calcEtaTime` (default `['file','filament','slicer']`).
- **ETA format:** `HH:MM`, with ` AM/PM` if `gui/getHours12Format`, and ` +N` for each calendar day ahead. Shows `--` when the ETA is not in the future.

**Layers**

- Max layers: `print_stats.info.total_layer`, else `current_file.layer_count`, else `ceil((object_height - first_layer_height)/layer_height + 1)`.
- Current layer: `print_stats.info.current_layer`, else (when `print_duration > 0`) `ceil((gcode_move.gcode_position[2] - first_layer_height)/layer_height + 1)`, clamped to max layers, otherwise 0.

## 11. `components/panels/KlippyStatePanel.vue`

Renders only when `klipperState !== 'ready'` and the socket is connected. The first matching case wins:

| Case                                                  | Color/icon                                                                                                         | Content                                                                                                                                                              | Buttons                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| klippy connected (startup / shutdown / error / other) | startup = info, rocket icon; shutdown = warning, alert icon; error = error, alert icon; other = none, message icon | Title: `ServiceReports {service:'Klipper'}` + `": " + STATE`. Body: `server.klippy_message` (trimmed, pre-wrap). If the message is null, a spinner is shown instead. | `Restart` → `printer.restart` loading `restart`; `FirmwareRestart` → `printer.firmware_restart` loading `firmwareRestart`; `KlipperLog` / `MoonrakerLog` → `window.open({apiUrl}/server/files/klippy.log` or `moonraker.log)`. Buttons only appear with the message. |
| `isPrinterPowerOff`                                   | none                                                                                                               | `PrinterSwitchedOff`, `PrinterSwitchedOffDescription`                                                                                                                | `PowerOn` → `machine.device_power.post_device {device: printerPowerDevice, action:'on'}`, response action `server/power/responseToggle`. No confirmation.                                                                                                            |
| state `disconnected`                                  | connection icon                                                                                                    | `ServiceReports {service:'Moonraker'}: DISCONNECTED`, ConnectionStatus graphic (Moonraker OK, Klipper not), `MoonrakerCannotConnect`, `CheckKlippyAndUdsAddress`     | none                                                                                                                                                                                                                                                                 |

All keys above are under `Panels.KlippyStatePanel.*`.

## 12. `components/panels/MinSettingsPanel.vue`

- Shown when klipperState === 'ready', `printer/existPrinterConfig` is true (`configfile.config` has keys), and `printer/checkNecessaryConfig` is non-empty.
- Modules checked (case-insensitive against `configfile.config` keys), from `store/variables.ts` `checkKlipperConfigModules`: `virtual_sdcard`, `pause_resume`, `gcode_macro pause`, `gcode_macro resume`, `gcode_macro cancel_print`.
- Additionally, `display_status` is listed as missing if neither `display` nor `display_status` is configured.
- Each missing module is listed as `<code>{module}</code> {IsNotDefinedInConfig}`.
- If a config-root file `mainsail.cfg` exists (`files/checkConfigFile`), an extra line `IncludeMainsailCfg` is shown.
- Button `MoreInformation` links to `https://docs.mainsail.xyz/setup/configuration` (opens in a new tab).
- Title: `MissingConfiguration`, orange toolbar. i18n prefix: `Panels.MinSettingsPanel.*`.

## i18n prefixes

`Panels.StatusPanel.*` (including `.ExcludeObject.*` and `.PauseAtLayer.*`), `Panels.KlippyStatePanel.*`, `Panels.MinSettingsPanel.*`, `CancelJobDialog.*`, `Files.*`, `History.*` (Reprint, AddToQueueSuccessful, StatusValues.*), `JobQueue.*`, `Dialogs.StartPrint.*`, `Panels.SpoolmanPanel.*`, `Panels.MmuPanel.*`, `Buttons.*`.
