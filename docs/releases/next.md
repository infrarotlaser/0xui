**0xUI next.** Firmware updates for the printer's boards, from the Machine page.

### New

- **Firmware updates:** with the [aldis](https://github.com/mjonuschat/aldis) agent installed on the printer, the
  Machine page gets a Firmware Updates panel. It lists every MCU Klipper is configured with (mainboard, toolboard,
  Beacon or Cartographer probe), shows which run older firmware than the Klipper host, and builds and flashes them one
  at a time or all together, with the agent's log in a progress dialog. Klipper is stopped for the update and started
  again afterwards, nothing can start while printing, and the bell tells you when new firmware is available. Without
  aldis nothing changes. This is a port of the pull request aldis' author wrote for Mainsail, so far tested against an
  emulation of the agent, not real boards.

### Fixes

- **Phone menu:** the version popup no longer opens by itself every time the More sheet opens; tap the `?` to see it.
- **PRINT_START status:** steps that ran before the page was opened show as done, not skipped.

### Update

With the `[update_manager 0xui]` entry from the [README](https://github.com/infrarotlaser/0xui#install), press refresh
in the update panel on the Machine page and update from there. New installs follow the README.
