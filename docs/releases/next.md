**New in this release:** see what your start macro is doing, catch an unsteady heater, undo a config change, and
a view for the tablet next to the printer. AFC, MMU and Spoolman are rebuilt in 0xUI's style, and everything new is
translated into all 21 languages.

### Highlights

- **Print start status:** between pressing print and the first layer, the print card reads your PRINT_START macro
  and shows each step as it runs (heating the bed to 98 of 105 °C, leveling pass 2 of up to 10, meshing, purging),
  with a progress bar where there is something to measure and the steps still to come.
- **Heater health and PID tuning:** a heater that swings around its target gets an "Unsteady" badge with what was
  seen. A guided PID calibration runs at the temperature you print at, shows the new values next to the old ones,
  and saves to `printer.cfg` only when you confirm.
- **Config history:** every save keeps the old file. Compare any two versions as a diff and restore one; the version
  you replace is kept too, so a restore can be undone.
- **Glance mode:** a full-screen view for a tablet or a spare phone: progress, temperatures and time left in large
  type, dimmed at night and when the printer is idle. Open it from the top bar.
- **AFC, MMU and Spoolman restyled:** Box Turtle lanes, Happy Hare gates, the tool-to-gate map, the maintenance and
  recovery dialogs, the spool picker and their parts of the start print dialog, all rebuilt with the kit. They send
  the same commands as before; one deliberate change: the AFC filament dialog now sends only the values you changed.
  These were tested against an emulation of the hardware, not real units, so
  [reports](https://github.com/infrarotlaser/0xui/issues) from owners are very welcome.
- **Translations:** all of 0xUI's own text is now in every language Mainsail ships with.
- **Welcome:** switching from Mainsail shows once what came along, what is new and how to switch back.
- **Smoother on small boards:** fewer layout passes for the counting numbers and no hidden animations running in
  the background.
- **Fixes:** listed in [FIXES.md](https://github.com/infrarotlaser/0xui/blob/main/docs/redesign/FIXES.md).

### Update

With the `[update_manager 0xui]` entry from the [README](https://github.com/infrarotlaser/0xui#install), press refresh
in the update panel on the Machine page and update from there. New installs follow the README.
