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
