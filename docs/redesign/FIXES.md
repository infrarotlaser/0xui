# Behaviour changes and fixes

Everything the redesign does differently from Mainsail v2.19.0 on purpose, so it can be reviewed.
Commands, RPC methods and settings keys stay the same unless listed here.

## App shell (step 4)

| Area                                  | Mainsail                                                                                                                                              | Stageshow                                                                | Why                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Desktop navigation, drawer closed     | Navigation hidden                                                                                                                                     | Icon rail stays visible                                                  | Navigation always reachable; the toggle still uses `naviDrawer` and `defaultNavigationStateSetting` |
| Tablet navigation (768-1263 px)       | Temporary drawer, hidden by default                                                                                                                   | Icon rail; the drawer toggle opens the full sidebar over the content     | Same toggle, plus an always-visible rail                                                            |
| Phone navigation (< 768 px)           | Drawer behind a menu button                                                                                                                           | Bottom tab bar; with more than five destinations the fifth tab is "More" | Thumb reach; order and visibility settings still apply                                              |
| Icon rail labels                      | Text under icons (Mainsail `iconsOnly` shows none)                                                                                                    | Icons only, name in tooltip and accessible label                         | Labels did not fit 76 px                                                                            |
| Top bar title                         | Printer name                                                                                                                                          | Page title; the printer name moves to the sidebar (phone: top bar)       | The sidebar already names the printer                                                               |
| Upload & print progress               | Snackbar                                                                                                                                              | Floating progress card with the same file, percent, speed and cancel     | Stageshow surface                                                                                   |
| Background images, themes, light mode | Loaded per settings                                                                                                                                   | Not loaded (dark only); `custom.css` still loads                         | Appearance decision                                                                                 |
| Old shell components                  | `TheTopbar`, `TheSidebar`, `TheTopCornerMenu`, `TheNotificationMenu`, `PrinterSelector`, `EmergencyStopDialog`, `SidebarItem`, `TopCornerMenuService` | Replaced by `src/components/shell/*` and removed                         | Parity checked against the mock                                                                     |

Parity checked against the mock (logged commands identical to Mainsail's source):
emergency stop (`printer.emergency_stop`, with and without `confirmOnEmergencyStop`), Save config
(`SAVE_CONFIG`, hidden when not pending), Upload & print (`POST /server/files/upload` with `print=true`),
Klipper restart / firmware restart (`RESTART` / `FIRMWARE_RESTART`, confirmed only while printing),
service restart (`machine.services.restart`), interface settings dialog, navigation on all four widths.

## Dashboard layout and status panel (step 5)

| Area                              | Mainsail                                                         | Stageshow                                                                                                                                             | Why                                                 |
| --------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Dashboard columns                 | Vuetify grid with per-panel bottom margins                       | CSS grid, same per-viewport columns and ratios (1, 6/6, 5/7, 3/5/4), 12 px gaps                                                                       | Even spacing; stored order and visibility unchanged |
| Status "status" tab               | A tab with speed, flow, filament, layer and estimates            | The card body itself, above the tabs; tabs are files, history and job queue                                                                           | The print is the card's subject; nothing removed    |
| Status title                      | "42% Printing" as the panel title                                | Title "Status", state as a badge, percent shown large in the body                                                                                     | Say the state once                                  |
| Toolbar actions                   | Icon buttons in the header                                       | Labeled buttons in the body; exclude object and pause at layer in a "more" menu                                                                       | Clearer targets                                     |
| Thumbnail                         | Large inline image, zoom on focus                                | 92 px tile, tap for a 320 px preview; `boolBigThumbnail` and background setting honored                                                               | Compact card                                        |
| Live speed without motion_report  | Showed "NaN mm/s"                                                | Falls back to the requested speed                                                                                                                     | Bug fix                                             |
| Live flow without data            | Showed "null mm³/s"                                              | Shows "--"                                                                                                                                            | Bug fix                                             |
| Layer "x of y"                    | Hardcoded English "of"                                           | Translatable (`Ss.Status.LayerOf`)                                                                                                                    | i18n fix                                            |
| Tune row (new)                    | Speed factor in Toolhead, flow in Extruder, Z offset in Toolhead | Also in the print card while printing or paused, honoring the same show settings; same commands (`M220 S…`, `M221 S…`, `SET_GCODE_OFFSET Z_ADJUST=…`) | User decision                                       |
| Z offset baby step when not homed | Trailing space in the G-code                                     | No trailing space                                                                                                                                     | Cleanup                                             |

Parity checked against the mock: pause (`printer.print.pause`), resume, cancel visibility per
`displayCancelPrint`, clear (`SDCARD_RESET_FILE`), exclude object dialog from the menu, tune row commands.

### Klipper state, missing config and the status lists (step 5)

| Area                            | Mainsail                                                       | Stageshow                                                                                          | Why                             |
| ------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------- |
| Klipper state card              | Vuetify alert per state                                        | Kit card with a tone stripe; Firmware restart is the primary button on shutdown                    | Same states, RPCs and log links |
| History status icon color       | `statusColor` returned the icon path, so the icon was untinted | Tinted by result (success, danger, accent, warning); dimmed when the file no longer exists         | Bug fix                         |
| History weight of 1 kg and up   | Divided `window.length` (0), so it showed "0.0 kg"             | Divides the weight                                                                                 | Bug fix                         |
| Job queue weight of 1 kg and up | Same `window.length` slip                                      | Divides the weight                                                                                 | Bug fix                         |
| Recent files row width          | Width measured with a ResizeObserver to truncate names         | CSS truncation (`min-width: 0`)                                                                    | Simpler, no resize work         |
| Context menus                   | Vuetify menu at the cursor                                     | Kit menu at the cursor (right-click, long-press, or the keyboard menu key); bottom sheet on phones | Keyboard and touch              |

Parity checked against the mock: Restart (`printer.restart`), Firmware restart
(`printer.firmware_restart`), log links, the disconnected and startup cards; Add to queue
(`server.job_queue.post_job`), Remove from queue (`server.job_queue.delete_job`), the file, history and
queue menus show the same items under the same conditions.

### Status dialogs (step 5)

| Area                      | Mainsail                                                                                                                                                                    | Stageshow                                                                                                                   | Why                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Rename from the dashboard | Joined the Files page's current folder with the row's filename, so with the Files page in a subfolder the move targeted the wrong path; the name check used that folder too | Dashboard rows pass `from-root`; the dialog uses the file's own folder and checks names there; the field shows the basename | Bug fix                |
| Change count              | Sent `changeCount` even when the field said the count was empty or 0                                                                                                        | Change count is disabled until the count is valid                                                                           | Bug fix                |
| Pause at layer: call      | The macro's configured call (PAUSE / M600) was only picked when the type changed, not on open                                                                               | Preselected on open                                                                                                         | Bug fix                |
| Pause at layer: layer     | Free text, sent as `LAYER=abc`                                                                                                                                              | Whole numbers only; shows "current of total" as a hint                                                                      | Bug fix                |
| Pause next layer warning  | Showed the at-layer macro's call                                                                                                                                            | Shows the next-layer macro's call                                                                                           | Bug fix                |
| Exclude object map color  | Read `gui.theme.primary`, which doesn't exist, so it ignored the primary color setting                                                                                      | Uses the accent token (follows the primary color)                                                                           | Bug fix                |
| Exclude object map size   | viewBox width \|min\|+\|max\|, wrong when an axis minimum is positive                                                                                                       | max − min                                                                                                                   | Bug fix                |
| Exclude object map hover  | Highlight went from list to map only                                                                                                                                        | Both ways                                                                                                                   | Consistency            |
| Selects in pause at layer | Two Vuetify selects                                                                                                                                                         | Two segmented controls (two options each)                                                                                   | Fewer taps             |
| Lowercase locale strings  | Vuetify uppercased button text ("print")                                                                                                                                    | Kit buttons and segmented options capitalize the first letter                                                               | Same strings, readable |

Parity checked against the mock: start print (`printer.print.start` with a root-relative filename),
exclude object (`EXCLUDE_OBJECT NAME=…` after confirm), pause at layer
(`SET_PAUSE_AT_LAYER ENABLE=1 LAYER=15 MACRO=M600`), rename (`server.files.move`), add batch
(`server.job_queue.post_job` with the file n times), change count (`post_job` with `reset: true`).
