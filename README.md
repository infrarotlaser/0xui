<p align="center">
    <img src="public/img/icons/icon-192.png" alt="0xUI logo" width="96" height="96">
</p>

<h1 align="center">0xUI</h1>

<p align="center">
    A redesigned web interface for <a href="https://www.klipper3d.org/">Klipper</a>, based on
    <a href="https://github.com/mainsail-crew/mainsail">Mainsail</a>.<br>
    Dark, calm, smoothly animated, with all of Mainsail's features.
</p>

![0xUI dashboard while printing](docs/img/dashboard.png)

## What it is

0xUI is a fork of Mainsail with the whole interface rebuilt: new components, a new layout and spring-based motion.
Underneath it is still Mainsail. It talks to Moonraker the same way, reads and writes the same database namespace,
and keeps every feature, so it works as a drop-in replacement. Your dashboard layouts, presets and settings carry
over.

- **Dashboard**: cleaner panel headers with one menu each, a temperature panel with a live chart, a collapsible
  navigation rail, and default columns that stay balanced on tablets and desktops
- **Print card**: progress, times and filament at a glance, plus every live adjustment in one place while printing
  (speed factor, extrusion factor, Z offset, pressure advance and smooth time)
- **Pages**: redesigned heightmap, history (including maintenance), console, files, G-code viewer, machine and
  settings
- **Motion**: popovers grow out of the button that opened them, panels collapse smoothly, numbers roll, and
  sliders glide to their new value. The Animations setting (Settings > UI-Settings) follows the system's
  reduce-motion setting, or stays always on or reduced, per device
- **Phones**: menus and pickers become bottom sheets you can swipe away
- **Icons and type**: [Lucide](https://lucide.dev/) icons and bundled Inter (works offline)
- **Fixes**: Mainsail bugs found along the way are fixed, and each one is listed in
  [docs/redesign/FIXES.md](docs/redesign/FIXES.md)

0xUI is dark only. Mainsail's themes still set the logo and accent colors.

## Status

A personal project that runs daily on a Voron 2.4 (Klipper on a BTT CB1, Cartographer probe). All pages are tested
against a mock printer in every print state at phone, tablet and desktop widths. The insides of the AFC, MMU,
Spoolman and webcam-streamer panels are still mostly Mainsail's, and I can't test those on real hardware, so
reports from people who use them are very welcome.

## Install

0xUI replaces Mainsail in place: nginx keeps serving `~/mainsail`, which then holds 0xUI instead. Keep your
Mainsail folder as a backup to switch back any time.

### From a release (on the printer)

Over SSH on the printer, with the folder names of a standard MainsailOS or KIAUH install:

```sh
cd ~
mv mainsail mainsail-backup
mkdir mainsail
wget -qO /tmp/0xui.zip https://github.com/infrarotlaser/0xui/releases/latest/download/0xui.zip
unzip -q /tmp/0xui.zip -d mainsail && rm /tmp/0xui.zip
```

Then, in `~/printer_data/config/moonraker.conf`, comment out the `[update_manager mainsail]` section (otherwise an
"update Mainsail" would overwrite 0xUI) and add 0xUI's own entry:

```ini
[update_manager 0xui]
type: web
channel: stable
repo: infrarotlaser/0xui
path: ~/mainsail
```

Restart Moonraker (`sudo systemctl restart moonraker`, or from the power menu at the top right of 0xUI) and reload
the page.

### With the install script (from source)

You need Node.js 20.19+ or 22.12+, bash (on Windows, Git Bash works), and SSH key login to your printer
(`ssh-copy-id`, or append your public key to `~/.ssh/authorized_keys` on the printer).

```sh
git clone https://github.com/infrarotlaser/0xui.git
cd 0xui
npm ci
tools/deploy/install.sh pi@printer.local     # your user and host, e.g. biqu@192.168.1.50 on a CB1
```

The script builds 0xUI from your checkout and puts it in `~/mainsail`. The first time, it keeps Mainsail as
`~/mainsail-backup-<timestamp>`; after that, it keeps the build it replaces as `~/0xui-previous`. It also makes
the `moonraker.conf` changes above (with a backup) and restarts Moonraker if nothing is printing.

To go back to Mainsail, including the original `moonraker.conf`:

```sh
tools/deploy/install.sh pi@printer.local --rollback
```

### Updating

With the `[update_manager 0xui]` entry, new releases show up in the update list on the Machine page next to
Klipper and Moonraker, and update like they do. Releases are published from version tags by
[the release workflow](.github/workflows/release.yml).

## Development

```sh
npm ci
npm run mock          # a simulated Voron 2.4 on 127.0.0.1:7125 (see tools/mock-moonraker/README.md)
npm run serve         # http://localhost:8080
```

To point the dev server at the mock, or at your printer, put this in an untracked `.env.development.local`:

```ini
VUE_APP_HOSTNAME=127.0.0.1
VUE_APP_PORT=7125
```

| Command             | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `npm run test:unit` | Unit tests (vitest)                                                      |
| `npm run lint`      | ESLint                                                                   |
| `npm run format`    | Prettier                                                                 |
| `npm run icons`     | Renders the favicons and app icons from `src/components/ui/zeroxLogo.ts` |

The interface kit lives in `src/components/ss` (panels, menus, popovers, dialogs, fields, sliders). The design
plan and progress are in [docs/redesign/PLAN.md](docs/redesign/PLAN.md).

## License and credits

0xUI is released under the [GPLv3](LICENSE), like Mainsail, which it is derived from.

- [Mainsail](https://github.com/mainsail-crew/mainsail) by Stefan Dej and the mainsail-crew: the foundation of
  0xUI. All of its functionality comes from their work.
- [Klipper](https://github.com/Klipper3d/klipper) by Kevin O'Connor and [Moonraker](https://github.com/Arksine/moonraker)
  by Eric Callahan (Arksine)
- [Lucide](https://lucide.dev/) icons (ISC), [Inter](https://rsms.me/inter/) (OFL), and the x in the logo, drawn from
  [Space Grotesk](https://github.com/floriankarsten/space-grotesk) Bold (OFL)
- The [Voron Design](https://vorondesign.com/) community

0xUI is not affiliated with or endorsed by the Mainsail team. Please report problems with 0xUI here, not to
Mainsail.
