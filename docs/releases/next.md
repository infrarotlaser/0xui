**0xUI next.** Firmware updates for the printer's boards, from the Machine page.

### New

- **Firmware updates:** with the [aldis](https://github.com/mjonuschat/aldis) agent installed on the printer, the
  Machine page gets a Firmware Updates panel. It lists every MCU Klipper is configured with (mainboard, toolboard,
  Beacon or Cartographer probe), shows which run older firmware than the Klipper host, and builds and flashes them one
  at a time or all together, with the agent's log in a progress dialog. Klipper is stopped for the update and started
  again afterwards, nothing can start while printing, and the bell tells you when new firmware is available. Without
  aldis the panel shows how to install it: the one command to run over SSH, and what the boards need (Hide puts it
  away, the interface settings bring it back). This is a port of the pull request aldis' author wrote for Mainsail. It
  is tested against an emulation of the agent and on a Voron 2.4, where a Cartographer V3 went from 5.1.0 to 6.1.0
  from the panel. Klipper boards have only been updated in the emulation so far.
- **Boards running older firmware:** aldis can only update boards that run Klipper v0.13.0-753 or newer (Kalico
  v2026.09.00-3 or newer). Boards flashed before that show as too old with the agent's reason, and need one update
  by hand first.

### Fixes

- **Phone menu:** the version popup no longer opens by itself every time the More sheet opens; tap the `?` to see it.
- **PRINT_START status:** steps that ran before the page was opened show as done, not skipped.

### Update

With the `[update_manager 0xui]` entry from the [README](https://github.com/infrarotlaser/0xui#install), press refresh
in the update panel on the Machine page and update from there. New installs follow the README.
