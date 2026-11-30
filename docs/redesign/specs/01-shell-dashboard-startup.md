# Mainsail v2.19.0: functional spec for the app shell and dashboard

All paths are relative to `C:/Users/atlas/Documents/Coding Projects/0xui/src/`. Every claim comes from reading the source. Items marked "Vuetify" are framework behaviour, not repo code.

## 0. Breakpoints and shared getters

- Vuetify breakpoints are set in `plugins/vuetify.ts` with `mobileBreakpoint: 768`. The default thresholds give xs <600, sm <960, md <1264, lg <1904, xl ≥1904.
- Viewports come from `components/mixins/base.ts`:
  - mobile: under 768
  - tablet: smAndUp, not lg+ (768–1263)
  - desktop: lg (1264–1903)
  - widescreen: xl (1904 and up)
- Getters in `base.ts`:
  - `guiIsReady` = `socket.initializationList.length === 0`
  - `klippyIsConnected` = `server.klippy_connected`
  - `klipperState` = `'disconnected'` when Klippy is not connected, otherwise `server.klippy_state`
  - `klipperReadyForGui` = socket connected and state `'ready'`
  - `printer_state` = `print_stats.state`, falling back to `idle_timeout.state`. A `paused` state while `gcode_macro TIMELAPSE_TAKE_FRAME.is_paused` counts as `printing`.
  - `printerIsPrinting` = ready and state is printing or paused
  - `isPrinterPowerOff` = the power device named `uiSettings.powerDeviceName` (or the device named "printer") has status `off` and Klippy is not connected
- Sizes in `store/variables.ts`: topbar 48, panel toolbar 48, nav item 48, nav width 220.

## 1. `App.vue`

- **What renders:**
  - If `socket.isConnected && guiIsReady`: TheSidebar, TheTopbar, `v-main#content` (holding `v-container#page-container` and `<router-view>`), plus the global components below.
  - Otherwise, if `instancesDB !== 'moonraker'`: TheSelectPrinterDialog.
  - Otherwise: TheConnectingDialog.
  - **Consequence:** `printer/init` re-adds init modules on every Klippy ready or restart. `guiIsReady` goes false, so the whole shell unmounts and shows the "Initializing" dialog until the printer init modules clear.
- **Global components:**
  - **TheServiceWorker:** PWA "needs refresh" dialog (shown by `onNeedRefresh`).
  - **TheUpdateDialog:** open while `server.updateManager.updateResponse.application !== ''`. Close reloads the page if complete and the app is client, mainsail or full. Otherwise it resets and re-requests `machine.update.status {refresh:false}`.
  - **TheEditor.**
  - **TheTimelapseRenderingSnackbar:** shows while timelapse render status is `running`, then a 5 s success snackbar.
  - **TheFullscreenUpload:** a window drag of Files shows an overlay. A drop uploads each file through `files/uploadFile`:
    - G-code extensions go to root `gcodes`, using the current files path when on `/files`.
    - Everything else goes to root `config`, using the config path when on `/config`.
    - Upload is HTTP `POST /server/files/upload` (multipart: file, root, path).
  - **TheUploadSnackbar:** shows while `files.upload.show`.
  - **TheManualProbeDialog:** shows when `uiSettings.boolManualProbeDialog` (default true) and `printer.manual_probe.is_active`.
  - **TheBedScrewsDialog:** shows when `boolBedScrewsDialog` and `bed_screws.is_active` and `homed_axes` includes `xyz`.
  - **TheScrewsTiltAdjustDialog:** shows when `boolScrewsTiltAdjustDialog`, no `max_deviation`, and `screws_tilt_adjust` has an error or results.
  - **TheMacroPrompt:** parses `// action:prompt_*` console events. Close sends `RESPOND type="command" msg="action:prompt_end"`.
- **CSS variables on `v-app`:**
  - `--v-btn-text-primary`: #222 or #fff, chosen by luminance of the primary colour (threshold 0.7)
  - `--color-logo` = `uiSettings.logo`
  - `--color-primary` = `uiSettings.primary`
  - `--color-warning`
  - `--panel-toolbar-icon-btn-width`, `--panel-toolbar-text-btn-height`, `--topbar-icon-btn-width`, `--sidebar-menu-item-height` (all 48px)
  - `--app-height` = `innerHeight` on `documentElement`, updated on resize and orientationchange
- **Main style:**
  - Background image is `mainBgImage`: `config/.theme/main-background.*`, else the theme's image.
  - Left padding is 220px (`iconsAndText`) or 56px (`iconsOnly`), only when the drawer is open and the viewport is lg or wider.
  - The container gets class `fullscreen` on routes flagged `fullscreen`: webcam, files, viewer.
- **Watchers:**
  - `title` sets `document.title`. The text comes from `getters.getTitle` in `store/getters.ts`:
    - "Mainsail" when not connected
    - "ERROR" when Klippy is not ready
    - "Pause Print" when paused
    - "Complete - {file}"
    - "{p}% Printing - ETA: {eta} - {file}", or the same without ETA
    - " - printername" is appended when set
    - "Printer OFF" overrides everything when `isPrinterPowerOff`
  - `language` calls `setAndLoadLocale`.
  - `customStylesheet` (`.theme/custom.css`) manages `<link id=customStylesheet>`.
  - `themeCss` fetches `/css/themes/{name}.css` into `<style id=theme-css>`.
  - `print_stats.filename` change: if non-empty, sends `server.files.metadata {filename}` with action `files/getMetadataCurrentFile`, which stores the whole result as `printer.current_file`.
  - `primaryColor` sets the Vuetify primary colour.
  - `mode` toggles Vuetify dark mode and sets `html` class to `theme--dark` or `theme--light`.
  - `print_percent` (floor of `getPrintPercent` × 100) redraws the favicon and, if the `spoolman` component exists, dispatches `server/spoolman/refreshActiveSpool`.
- **Favicon** (redrawn on mount and on changes to percent, printing, custom favicons, `progressAsFavicon` or logo colour). First match wins:
  1. `progressAsFavicon` and printing: a 64px canvas pie (grey #ddd, progress filled in the logo colour).
  2. Custom favicons from `.theme`. Quirk: both lookups use the name `favicon-32x32` (png or svg).
  3. A theme SVG logo, re-coloured.
  4. The inline Mainsail SVG in the logo colour.
- **Print percent** follows `gui.general.calcPrintProgress`:
  - file-relative (default): `virtual_sdcard.file_position` against `current_file.gcode_start_byte`/`gcode_end_byte`, falling back to `virtual_sdcard.progress`
  - file-absolute: `virtual_sdcard.progress`
  - slicer: `display_status.progress`
  - filament: `print_stats.filament_used / current_file.filament_total`

## 2. `components/TheTopbar.vue`

Elements, left to right:

- **Nav icon:** toggles `naviDrawer` via `setNaviDrawer`, which also writes localStorage key `naviDrawer`.
- **Initial drawer state on mount**, from `uiSettings.defaultNavigationStateSetting`:
  - `alwaysClosed`: closed
  - `lastState`: localStorage value (default true)
  - default `alwaysOpen`: open when lg or wider
- **Logo:** links to `/`. Uses `.theme/sidebar-logo.*` (inline SVG if `.svg`), else the theme logo, else MainsailLogo in `uiSettings.logo` colour. Hidden on xs.
- **Title:** `gui.general.printername`, else `printer.hostname` (from `printer.info`).
- **PrinterSelector** (`ui/PrinterSelector.vue`), shown when `farm/countPrinters > 0`:
  - Chevron menu listing farm printers; entries are disabled unless the printer's socket is connected.
  - Click dispatches root `changePrinter`: resets files, gui, printer, server and socket, then calls `socket/setSocket`, which closes the socket and reconnects to `{proto}://host:port/path/websocket`.
- **SAVE_CONFIG button:**
  - Shown when `klipperReadyForGui` and `configfile.save_config_pending`.
  - If `uiSettings.hideSaveConfigForBedMash`, it is shown only when `save_config_pending_items` has keys other than `bed_mesh *`.
  - Disabled while printing. Hidden on xs; icon only below md.
  - Click: `server/addEvent {message:'SAVE_CONFIG', type:'command'}`, then `printer.gcode.script {script:'SAVE_CONFIG'}` (loading key `topbarSaveConfig`).
- **Upload & Print button:**
  - Shown when Klippy is connected, the `gcodes` root is registered, `printer_state` is standby, complete or cancelled, and `uiSettings.boolHideUploadAndPrintButton` is false.
  - Hidden on xs.
  - Opens a hidden file input (accept = valid G-code extensions; empty on iOS).
  - Each file goes to HTTP `POST {apiUrl}/server/files/upload` (multipart `file` and `print=true`) with a progress snackbar showing %, speed and a cancel button (axios cancel).
  - On finish: a success toast per file, then navigate to `/` if elsewhere.
- **Emergency stop:**
  - Shown when Klippy is connected. Icon only below md.
  - If `uiSettings.confirmOnEmergencyStop`, opens EmergencyStopDialog (No/Yes) first.
  - Sends `printer.emergency_stop {}` (loading key `topbarEmergencyStop`).
- **TheNotificationMenu** (`notifications/TheNotificationMenu.vue`):
  - Bell with a count badge (shows "9+" above 9), coloured by highest priority.
  - Entries come from `gui/notifications/getNotifications`, which aggregates announcements, `server.warnings`, `failed_components`, `failed_init_components`, `configfile.warnings`, throttling and others.
  - "Dismiss all" appears when there is more than one entry. Actions: `gui/notifications/close` and `dismiss` (announcements use `server.announcements.dismiss {entry_id[, wake_time]}`).
- **TheSettingsMenu:** cog button opening a 900px settings dialog (fullscreen on mobile), with vertical tabs (horizontal on mobile).
- **TheTopCornerMenu** (section 3).

## 3. `components/TheTopCornerMenu.vue`

Power icon menu. It does not close when its contents are clicked.

- **Klipper Control** (shown when `klipperState !== 'disconnected'`):
  - Restart: `printer.gcode.script {script:'RESTART'}`, plus an addEvent.
  - Firmware Restart: `printer.gcode.script {script:'FIRMWARE_RESTART'}`.
- **Service Control** (shown when `system_info.available_services` is non-empty):
  - The list excludes `klipper_mcu` and is sorted.
  - With `uiSettings.hideOtherInstances`, other `klipper*`/`moonraker*` instances are hidden except `system_info.instance_ids.klipper`/`.moonraker`.
  - Each row (`ui/TopCornerMenuService.vue`) shows `service_state[name].active_state (sub_state)`.
  - If inactive, a Start button sends `machine.services.start {service}`. Otherwise a Restart button sends `machine.services.restart {service}`.
  - Stop sends `machine.services.stop {service}`. It is disabled when inactive, and hidden and disabled for the Moonraker instance.
  - Restart and Stop ask for confirmation only while printing.
- **Power Devices** (shown when `server/power/getDevices` has devices not starting with `_`):
  - A row is disabled if `status==='error'`, or if `locked_while_printing` and the printer is printing or paused. The icon reflects on/off.
  - Click confirms first if `uiSettings.confirmOnPowerDeviceChange`.
  - Then sends `machine.device_power.on` (if currently off) or `machine.device_power.off`, params `{[device]: null}`, action `server/power/responseToggle`, which reads `{deviceName: status}`.
  - Quirk: KlippyStatePanel's power-on uses `machine.device_power.post_device {device, action:'on'}` instead.
- **Host Control** (always shown):
  - Reboot: `machine.reboot {}`.
  - Shutdown: `machine.shutdown {}`.
- **Confirmation rule:** Klipper restart, firmware restart, reboot and shutdown run immediately unless printing. While printing, a ConfirmationDialog appears with i18n keys `App.TopCornerMenu.ConfirmationDialog.{Title|Description}.{Klipper|Host|Service}{Action}`.

## 4. Sidebar (`components/TheSidebar.vue`, `ui/SidebarItem.vue`, `mixins/navigation.ts`, `store/gui/navigation/*`, `routes/index.ts`)

- **Drawer:**
  - `v-navigation-drawer`, `clipped`, width 220, re-keyed by `navigationStyle`. `mini-variant` when `iconsOnly`.
  - `temporary` when not mobile and md or smaller (768–1263). In that case it is offset `top: 48px` with `padding-bottom: 48px`.
  - On mobile (<768) the overlay drawer behaviour comes from Vuetify.
  - Main content is padded only at lg+ (see App).
- **Background:** `.theme/sidebar-background.*`, else the theme PNG, else `/img/sidebar-background(-light).svg`.
- **Mobile only:** a header item linking to `/`, height 48, showing the logo plus printer name (name hidden in `iconsOnly`).
- **Footer:** AboutDialog icon in the append slot.
- **Nav points:**
  1. If farm printers exist: "Printers" → `/allPrinters` at position 0. A divider is drawn under it.
  2. Routes with `showInNavi` that pass `showInNavi(route)`:

| Route         | Path         | Pos | Condition                                                                                                  |
| ------------- | ------------ | --- | ---------------------------------------------------------------------------------------------------------- |
| Dashboard     | `/`          | 10  | always                                                                                                     |
| Webcam        | `/cam`       | 20  | `gui/webcams/getWebcams.length > 0`                                                                        |
| Console       | `/console`   | 30  | `klippyIsConnected`                                                                                        |
| Heightmap     | `/heightmap` | 40  | `bed_mesh` in `configfile.settings`; hidden in shutdown, error or disconnected states (`alwaysShow:false`) |
| G-Code Files  | `/files`     | 50  | `gcodes` in `registered_directories`                                                                       |
| G-Code Viewer | `/viewer`    | 60  | always                                                                                                     |
| History       | `/history`   | 70  | `history` in `server.components`                                                                           |
| Timelapse     | `/timelapse` | 80  | `timelapse` in components                                                                                  |
| Machine       | `/config`    | 90  | always                                                                                                     |

3. Custom links come from `.theme/navi.json`. The file is fetched via HTTP from its `getThemeFileUrl`. It is an array of `{title, icon (svg path, default mdiLinkVariant), href (default '#'), target, position (default 999), visible}`.

- **Ordering and visibility:**
  - `gui.navigation.entries[]` holds `{type:'route'|'link', title (untranslated route title), visible, position}`. These override the defaults; items sort by position and only visible items render.
  - The mutations `updatePos` and `changeVisibility` are driven from settings.
  - `upload` saves via `server.database.post_item {namespace:'mainsail', key:'navigation.entries', value}`.
- **SidebarItem:**
  - Uses `to` (router) or `href` + `target`.
  - The active item (`$route.path === to`, excluding `_blank` targets) gets a 4px primary right border.
  - Tooltip shows the title only in `iconsOnly`. Titles are uppercase, 14px, weight 600.

## 5. Dashboard (`pages/Dashboard.vue`, `store/gui/getters.ts`, `store/gui/index.ts`, `mixins/dashboard.ts`)

- **Columns per viewport:**
  - mobile: one column (`mobileLayout`)
  - tablet: 6/6 (`tabletLayout1`, `tabletLayout2`)
  - desktop: 5/7 (`desktopLayout1`, `desktopLayout2`)
  - widescreen: 3/5/4 (`widescreenLayout1`, `2`, `3`)
  - StatusPanel is always first in column 1. It contains MinSettingsPanel (warns if `virtual_sdcard`, `pause_resume` or gcode_macro pause/resume/cancel_print are missing) and KlippyStatePanel (shown when state is not ready; Restart sends `printer.restart`, Firmware Restart sends `printer.firmware_restart`, plus log links `/server/files/klippy.log` and `/server/files/moonraker.log`).
- **Storage:**
  - `gui.dashboard.<layoutKey>` is an array of `{name, visible}`.
  - Names: `afc`, `toolhead-control`, `extruder-control`, `macros`, `led-effects`, `machine-settings`, `miniconsole`, `miscellaneous`, `spoolman`, `mmu`, `temperature`, `webcam`, `macrogroup_<id>`.
  - A name renders as component `<name before '_'>-panel` with prop `panel-id` set to the part after `_`.
  - Saved through `gui/saveSetting` → `server.database.post_item {namespace:'mainsail', key:'dashboard.<layoutKey>', value}`.
  - Reset restores the defaults in `store/gui/index.ts`.
- **`getPanels(viewport, column, onlyVisible)`:**
  - Take the stored array and drop nulls.
  - For column 0 or 1, append any possible panel missing from every column of that viewport, as visible.
  - Apply the visibility filter.
  - Macro mode `simple`: drop `macrogroup_*`. Otherwise drop `macros` and any macrogroup whose id no longer exists.
  - Finally intersect with `getAllPossiblePanels`. That set starts from `allDashboardPanels`; in expert mode it adds `macrogroup_<id>` and removes `macros`. It also removes:
    - toolhead and machine-settings if kinematics is `none`
    - extruder-control if there are no extruders
    - temperature if `heaters.available_sensors` is empty
    - webcam if there are no webcams
    - spoolman if the component is missing
    - afc if `printer.AFC` is missing
    - mmu if `printer.mmu` is missing
    - led-effects if there is no `led_effect *` object
- **Collapse state:**
  - `gui.dashboard.nonExpandPanels.{mobile|tablet|desktop|widescreen}` lists the `cardClass` names that are collapsed.
  - `getPanelExpand(name, viewport)` is true unless the name is listed.
  - `saveExpandPanel` saves via `server.database.post_item key 'dashboard.nonExpandPanels.<viewport>'`.
- **Panel titles and icons:** `getPanelName` and `convertPanelnameToIcon` in `mixins/dashboard.ts`. Macrogroups use the group name and the `mdiCodeTags` icon.
- **`ui/Panel.vue` props:**
  - `icon`, `title` (required), `collapsible` (false), `cardClass` (required; also the collapse-persistence key), `toolbarColor`, `toolbarClass`, `loading`, `marginBottom` (true), `hideButtonsOnCollapse` (false).
  - Slots: `buttons-left`, `icon` (replaces the icon prop), `buttons-title`, `buttons` (right side; hidden when collapsed if `hideButtonsOnCollapse`), and the default body.
  - The collapse chevron rotates 90° when collapsed. The body is shown when expanded or when not collapsible.
  - Expand state is stored per viewport (above). In light mode the toolbar gets a bottom border.
- **`ui/SubPanel.vue` props:** `title`, `subPanelClass` (persistence key, same store and viewport mechanism), `iconExpanded`, `iconCollapsed`. It is a small toggle button plus a divider over a collapsible slot.

## 6. Connection UX

- **Boot (`main.ts`):**
  - `fetch(BASE_URL + 'config.json')` feeds `importConfigJson`: `instancesDB` (moonraker, browser or json), `hostname`, `port`, `path`, `defaultLocale`, `defaultMode`, and `instances` for json mode.
  - Default socket target: `window.location` hostname and port, protocol `wss` if https.
  - The WebSocket URL is `{ws|wss}://host[:port]/path/websocket` (port omitted when 80).
  - The plugin connects immediately only when `instancesDB === 'moonraker'`.
- **WebSocket client (`plugins/webSocketClient.ts`):**
  - Up to 5 reconnects, with backoff 1 s × 2^n capped at 30 s. During backoff the state is `{isConnected:false, isConnecting:true}`.
  - After 5 failures it dispatches `socket/onClose`, which sets `connectingFailed=true`.
  - Heartbeat: 10 s without any inbound message drops the socket and reconnects.
  - Becoming visible again or going back online reconnects if auto-reconnect is on.
  - `reconnect()` resets the counter and clears `connectingFailed`.
- **TheConnectingDialog** (moonraker mode): persistent, 400px. Title by state:
  - Failed: "Failed {host}". Shows ConnectionStatus, "Cannot connect to {host}", and `connectionFailedMessage` if set.
    - After more than 2 retries it shows a hint to check `~/printer_data/logs/moonraker.log`.
    - A Help button appears when a message exists (`https://docs.mainsail.xyz/faq/mainsail_errors/connection-{msg}`).
    - "Try again" calls `$socket.reconnect()`.
  - Connecting: "Connecting {host}" with an indeterminate progress bar.
  - Connected but `guiIsReady` false: "Initializing" with a progress bar.
- **TheSelectPrinterDialog** (browser or json mode):
  - The list comes from `gui/remoteprinters` (`initFromLocalstorage`). Each row has a status icon (spinner, green or red) and the farm printer name.
  - Clicking a row sets socket host, port and path, then `setUrl` and `reconnect`.
  - Edit (not in json mode) offers host (required; `http:`/`https:` not allowed), port (required), optional path (must start with `/`) and name, plus Delete.
  - Add uses default port 7125, or 7130 when wss. Store actions: `gui/remoteprinters/store`, `update`, `delete`.
  - The Sync button reconnects disconnected farm printers.
  - Failed view: "Change printer" closes the socket and clears `connectingFailed`; "Try again" reconnects.
  - Browser mode shows a CORS hint and the "Add printer" button. Json mode with no printers shows an "add to json" hint.
  - A `?printer=<name>` query auto-connects when exactly one printer matches.

## 7. Startup data flow (for the mock server)

**Transport**

- JSON-RPC 2.0 requests: `{"jsonrpc":"2.0","method","params","id"}`. Ids are numbers counting up from 0, and responses must echo them.
- The client accepts responses sent as arrays.
- `emitBatch` sends a JSON array; it is used for `server.files.metadata`, up to 100 per batch.
- Responses with no matching id go to `socket/onMessage` as notifications.
- An error response with a `message` and a pending wait drops the wait. It only removes the init module automatically when the action is `server/<initable>/...` (history, power, updateManager, timelapse, jobQueue, announcements, spoolman, sensor). That also marks the component failed and removes it from `server.components`.
- **Hang conditions:** any other missing or failed reply on the init path leaves the UI on "Initializing" forever. This includes `emitAndWait` rejections such as `printer.objects.list`.
- Result `"ok"` or any string becomes `{result: …}`. Action handlers receive `{...result, requestParams}`.
- Push something at least every 10 s (for example `notify_proc_stat_update`) or the client reconnects.
- HTTP calls use protocol-relative `//host[:port]/path` on the same origin.

**`initializationList` (starts as `['server']`; the GUI is ready when it is empty)**

| Init module                                                            | Request                                                                                                                                                                                                                         | Removed by                                                                                                                                                               | Response keys read                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server`                                                               | (removed at the end of `server/init`)                                                                                                                                                                                           | `server/init`                                                                                                                                                            | –                                                                                                                                                                                                                                         |
| `server/info`                                                          | `server.info {}`                                                                                                                                                                                                                | `initServerInfo`                                                                                                                                                         | `components[]`, `registered_directories[]`; everything is stored in `state.server` (`klippy_connected`, `klippy_state`, `failed_components`, `warnings`, `moonraker_version`, `websocket_count`…). `plugins`/`failed_plugins` are deleted |
| `server/config`                                                        | `server.config {}`                                                                                                                                                                                                              | `initServerConfig`                                                                                                                                                       | stored whole; later reads `config.config.{server.port, ssl_port, spoolman.server, timelapse}` and `config.orig.timelapse`                                                                                                                 |
| `server/systemInfo`                                                    | `machine.system_info {}`                                                                                                                                                                                                        | `initSystemInfo`                                                                                                                                                         | `system_info` → `{available_services[], instance_ids{klipper,moonraker}, service_state{name:{active_state,sub_state}}, cpu_info, distribution, network, canbus, python}`                                                                  |
| `server/procStats`                                                     | `machine.proc_stats {}`                                                                                                                                                                                                         | `initProcStats`                                                                                                                                                          | `throttled_state{bits,flags}` (not null), `system_uptime`                                                                                                                                                                                 |
| `server/databaseList`                                                  | `server.database.list {root:'config'}`                                                                                                                                                                                          | `checkDatabases`                                                                                                                                                         | `namespaces[]`                                                                                                                                                                                                                            |
| `gui/init`                                                             | `server.database.get_item {namespace:'mainsail'}` (only if the namespace exists)                                                                                                                                                | `gui/initStore`                                                                                                                                                          | `value` (whole GUI state, deep-merged; includes `remoteprinters.printers`, which only apply in moonraker mode and open extra farm sockets)                                                                                                |
| `gui/maintenance/init`                                                 | `server.database.get_item {namespace:'maintenance'}` (if it exists)                                                                                                                                                             | `gui/maintenance/initStore`                                                                                                                                              | `value`                                                                                                                                                                                                                                   |
| `gui/webcam/init`                                                      | `server.webcams.list {}`                                                                                                                                                                                                        | `gui/webcams/initStore`                                                                                                                                                  | `webcams[]`                                                                                                                                                                                                                               |
| `server/history/init`                                                  | `server.history.list {start:0,limit:50,max:100}` (pages again only if 50 jobs come back and `max > start+limit`) and `server.history.totals {}`                                                                                 | `loadHistoryNotes`: if `history_notes` is in `dbNamespaces`, `server.database.get_item {namespace:'history_notes'}` → `value{job_id:{text}}`, otherwise removed directly | list: `jobs[]` (`job_id`…); totals: `job_totals`, `auxiliary_totals[]`                                                                                                                                                                    |
| `server/power/init`                                                    | `machine.device_power.devices {}`                                                                                                                                                                                               | `getDevices`                                                                                                                                                             | `devices[{device,status,locked_while_printing,type}]`                                                                                                                                                                                     |
| `server/updateManager/init`                                            | `machine.update.status {}`                                                                                                                                                                                                      | `onUpdateStatus`                                                                                                                                                         | `version_info{name:{configured_type,…}, system:{…}}`; **required**, no guard                                                                                                                                                              |
| `server/timelapse/init`                                                | `machine.timelapse.get_settings {}` plus `machine.timelapse.lastframeinfo {}`                                                                                                                                                   | `initSettings`                                                                                                                                                           | settings object; lastframe: `framecount`, `lastframefile`                                                                                                                                                                                 |
| `server/jobQueue/init`                                                 | `server.job_queue.status {}`                                                                                                                                                                                                    | `getStatus`                                                                                                                                                              | `queued_jobs[]`, `queue_state`                                                                                                                                                                                                            |
| `server/announcements/init`                                            | `server.announcements.list {}`                                                                                                                                                                                                  | `getList`                                                                                                                                                                | `entries[{entry_id,date,date_dismissed,dismiss_wake,priority,…}]`, `feeds[]`                                                                                                                                                              |
| `server/spoolman/*` (getActiveSpoolId, getInfo, getHealth, getVendors) | `server.spoolman.get_spool_id {}` → `spool_id`; `server.spoolman.proxy {request_method:'GET', path:'/v1/info'│'/v1/health'│'/v1/vendor', use_v2_response:true}` → `{response, error}` (health reads `response.status`)          | each handler                                                                                                                                                             | also non-gating: `proxy /v1/spool` (no v2), and `/v1/spool/{id}` when `spool_id` is set                                                                                                                                                   |
| `server/sensor/init`                                                   | `server.sensors.list {}`                                                                                                                                                                                                        | `getSensors`                                                                                                                                                             | `sensors{}`                                                                                                                                                                                                                               |
| `printer/info`                                                         | `printer.info {}`                                                                                                                                                                                                               | `printer/getInfo`                                                                                                                                                        | `state`, `state_message`, `app`, `hostname`, `software_version`, `cpu_info`                                                                                                                                                               |
| `printer/initSubscripts`                                               | `printer.objects.list` (no params) → `objects[]`; then `printer.objects.subscribe {objects:{name:null…}}` for every object except `menu *` → `status{}` (+`eventtime`); then `server.temperature_store {include_monitors:true}` | `initSubscripts`                                                                                                                                                         | `status.webhooks.{state,state_message}` are moved into server state; `configfile.settings`, `toolhead.axis_*`, `bed_mesh.profiles` are special-cased                                                                                      |
| `printer/initTempHistory`                                              | (the temperature_store reply)                                                                                                                                                                                                   | `printer/tempHistory/init`                                                                                                                                               | `{objName:{temperatures[],targets[],powers[],speeds[]}}`, filtered to `heaters.available_sensors`/`available_monitors`                                                                                                                    |
| `server/gcode_store`                                                   | `server.gcode_store {}`                                                                                                                                                                                                         | `server/getGcodeStore`                                                                                                                                                   | `gcode_store[{message,time,type}]`                                                                                                                                                                                                        |

**Order of calls**

1. On open: `server.connection.identify {client_name:'mainsail', version, type:'web', url:'https://github.com/mainsail-crew/mainsail'}` via `emitAndWait`, reading `connection_id`.
   - Quirk: the error object is passed to `String()`, so the `'Unauthorized'` check never matches. On error, init returns early with `'server'` still in the list, and the UI hangs on "Initializing".
2. In parallel: `server.info`, `server.config`, `machine.system_info`, `machine.proc_stats`, `server.database.list`.
3. When the `server.info` reply arrives:
   - Each component in `components[]`, camelised (`update_manager` becomes `updateManager`, `job_queue` becomes `jobQueue`), gets its init.
   - Each `registered_directories` entry triggers `server.files.get_directory {path:'<root>'}`, recursing into subdirectories as `{path:'<root>/<sub>'}` and skipping `.git`.
   - Response keys read: `dirs[{dirname,modified,permissions}]`, `files[{filename,modified,size,permissions}]`, `disk_usage`, `root_info{name,permissions}`.
4. When the `server.database.list` reply arrives:
   - gui init, or `gui/initDb` if there is no `mainsail` namespace:
     - HTTP GET `/server/files/config/.theme/default.json?time=` — a missing file must return a JSON error body `{error:{code:404}}`, or `initDb` throws.
     - POST `/server/database/item {namespace,key,value}` for each key, then `initVersion`.
     - Then `gui/init`.
   - maintenance init, or `initDb` (GET `.theme/maintenance.json`; if there are no entries, `post_item` `{name:'MAINTENANCE_INIT'}` under a uuid key).
   - `server.webcams.list`.
   - Then `server.info` again with action `checkKlippyConnected`.
5. `checkKlippyConnected`:
   - If `!klippy_connected`, poll `server.info` every 2 s.
   - Otherwise `printer.objects.query {objects:{gcode:['commands']}}` (emitAndWait, reads `status`) and `checkKlippyState(klippy_state)`.
   - If the state is not `ready`, poll `printer.info` every 2 s (action `checkKlippyState`, reads `state`, `state_message`).
   - If `ready`, `printer/init`.
6. `printer/init`: `printer.info`, `server.gcode_store`, `printer.objects.list`, `printer.objects.subscribe`, then `server.temperature_store`.
   - About 200 ms after subscribe: `printer.objects.query {objects:{extruder:['can_extrude'],…}}`.
7. After the GUI is ready:
   - `server.files.metadata {filename}` for the current print file.
   - A batch of `server.files.metadata {filename}` (gcodes-relative) for the 5 newest gcodes in the Status panel files tab. `files/getMetadata` reads `filename` and the metadata fields.
8. HTTP migrations in `gui/initStore`: DELETE `/server/database/item?namespace=mainsail&key=…` (only for legacy keys).
9. Theme assets: GET `/server/files/config/.theme/<file>?timestamp=` for `navi.json`, `custom.css`, `sidebar-logo`, backgrounds and favicons.

**Notifications handled (`store/socket/actions.ts`; the payload is `params[0]`)**

- `notify_status_update` → `printer/getData` (merged into the printer state)
- `notify_gcode_response` → console event (string)
- `notify_klippy_ready` → `klippy_connected=true`, stop timers, `printer/init`
- `notify_klippy_disconnected` / `notify_klippy_shutdown` → set the state, poll `server.info`
- `notify_proc_stat_update` → reads `cpu_temp`, `moonraker_stats`, `network`, `system_cpu_usage`
- `notify_cpu_throttled` → `{bits,flags}`
- `notify_filelist_changed` → `{action, item, …}`
- `notify_metadata_update`
- `notify_power_changed` → `{device,status}`
- `notify_update_response` / `notify_update_refreshed`
- `notify_history_changed` → `{action:'added'|'finished', job}`, then re-fetch totals
- `notify_service_state_changed` → `{name:{active_state,sub_state}}`
- `notify_timelapse_event`
- `notify_job_queue_changed` → `{updated_queue, queue_state}`
- `notify_announcement_update` / `notify_announcement_dismissed` / `notify_announcement_wake`
- `notify_webcams_changed` → `{webcams}`
- `notify_active_spool_set` → `{spool_id}`
- `notify_sensor_update` → `{id: values}`

**Persistence calls used by the shell:** `server.database.post_item {namespace:'mainsail', key, value}` (settings, `navigation.entries`, `dashboard.*`, `dashboard.nonExpandPanels.<vp>`) and `server.database.delete_item`.
