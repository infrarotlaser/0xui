<p align="center">
    <img src="docs/img/banner.png" alt="0xUI: a calmer, smoother interface for Klipper" width="100%">
</p>

<p align="center">
    <a href="https://github.com/infrarotlaser/0xui/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/infrarotlaser/0xui?style=flat-square&color=3b82f6&label=release"></a>
    <a href="LICENSE"><img alt="License: GPLv3" src="https://img.shields.io/github/license/infrarotlaser/0xui?style=flat-square&color=3f3f46"></a>
    <a href="https://github.com/infrarotlaser/0xui/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/infrarotlaser/0xui/ci.yml?branch=main&style=flat-square&label=CI"></a>
    <a href="https://www.klipper3d.org/"><img alt="For Klipper and Moonraker" src="https://img.shields.io/badge/for-Klipper%20%2B%20Moonraker-3f3f46?style=flat-square"></a>
</p>

<p align="center">
    <b>Everything Mainsail does, with a new face.</b><br>
    0xUI is a ground-up redesign of <a href="https://github.com/mainsail-crew/mainsail">Mainsail</a>: dark, quiet, and
    animated with spring physics.<br>
    It drops in where Mainsail is installed, and your layouts and settings come along.
</p>

<p align="center">
    <a href="#install"><b>Install</b></a> ·
    <a href="#whats-inside"><b>What's inside</b></a> ·
    <a href="#screenshots"><b>Screenshots</b></a> ·
    <a href="CONTRIBUTING.md"><b>Contributing</b></a>
</p>

<br>

![0xUI in action: dashboard, heightmap and the config editor during a print](docs/img/showcase.gif)

## What's inside

<table>
<tr>
<td width="50%" valign="top">

**Know what PRINT_START is doing**<br>
Between pressing print and the first layer, the print card reads your start macro and shows each step as it
happens: heating the bed to 98 of 105 °C, leveling pass 2, meshing, purging, with how far along it is.

</td>
<td width="50%" valign="top">

**Heaters that tell you when they're unsteady**<br>
A heater that swings around its target gets a badge. One click runs a guided PID calibration at the temperature you
print at, shows the new values next to the old ones and saves them only when you say so.

</td>
</tr>
<tr>
<td valign="top">

**Config history with undo**<br>
Every config save keeps the old file. See what changed between any two versions as a diff, and restore one
(the version you replace is kept too, so a restore can be undone).

</td>
<td valign="top">

**Glance mode**<br>
A full-screen view for the tablet next to the printer: progress, temperatures and time left in large type,
dimmed at night and when idle. Open it from the top bar.

</td>
</tr>
<tr>
<td valign="top">

**AFC, MMU and Spoolman, restyled**<br>
Box Turtle lanes, Happy Hare gates and the tool-to-gate map, and your active spool, all rebuilt in the same style,
sending exactly the same commands as before.

</td>
<td valign="top">

**In your language**<br>
Everything new is translated into all 21 languages Mainsail ships with, and switching from Mainsail greets you
with what came along, what is new and how to switch back.

</td>
</tr>
<tr>
<td colspan="2" valign="top">

**Firmware updates for every board**<br>
With the [aldis](https://github.com/mjonuschat/aldis) agent installed, the Machine page lists each MCU (mainboard,
toolboard, probe), shows which ones run older firmware than Klipper, and builds and flashes them with one click while
you watch the log. Klipper is stopped for the update and started again afterwards. Without aldis, the panel shows the
one command that installs it.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**A print card that has it all**<br>
Progress, times, flow and layers at a glance. While printing, every live adjustment sits right there: speed and
extrusion factor, Z offset, pressure advance and smooth time.

</td>
<td width="50%" valign="top">

**Motion that feels right**<br>
Menus grow out of the button you pressed, panels fold away smoothly, numbers count up and down, and sliders glide on springs.
Settings > Animations follows your system, or keeps it always on or reduced.

</td>
</tr>
<tr>
<td valign="top">

**A calmer dashboard**<br>
One menu per panel, a temperature panel with a live chart, a collapsible navigation rail, and columns that stay
balanced from tablet to widescreen.

</td>
<td valign="top">

**Made for your phone too**<br>
A bottom tab bar, touch-sized controls, and menus and pickers that slide up as sheets you can swipe away.

</td>
</tr>
<tr>
<td valign="top">

**Every page redone**<br>
Heightmap, history with maintenance reminders, console, files, G-code viewer, machine and settings, all rebuilt in
the same style with [Lucide](https://lucide.dev/) icons and Inter (bundled, works offline).

</td>
<td valign="top">

**Still Mainsail underneath**<br>
Same Moonraker API, same database, same features. Bugs found along the way are fixed and listed in
[FIXES.md](docs/redesign/FIXES.md).

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="31%" valign="top"><img src="docs/img/phone.png" alt="0xUI on a phone during a print"></td>
<td valign="top">
<img src="docs/img/heightmap.png" alt="The heightmap page"><br><br>
<img src="docs/img/history.png" alt="The history page with statistics and maintenance">
</td>
</tr>
</table>

### Next to Mainsail

The same printer, the same print, the same moment: Mainsail 2.19 and 0xUI.

![Mainsail and 0xUI showing the same print, with a slider wiping from one to the other](docs/img/compare.gif)

## Install

0xUI takes Mainsail's place: nginx keeps serving `~/mainsail`, which then holds 0xUI. Keep your Mainsail folder and
you can switch back any time.

**1. Put the latest release in place** (over SSH on the printer, standard MainsailOS / KIAUH folders):

```sh
cd ~
mv mainsail mainsail-backup
mkdir mainsail
wget -qO /tmp/0xui.zip https://github.com/infrarotlaser/0xui/releases/latest/download/0xui.zip
unzip -q /tmp/0xui.zip -d mainsail && rm /tmp/0xui.zip
```

**2. Let Moonraker update it.** In `~/printer_data/config/moonraker.conf`, comment out the `[update_manager mainsail]`
section (or an "update Mainsail" would overwrite 0xUI), and add:

```ini
[update_manager 0xui]
type: web
channel: stable
repo: infrarotlaser/0xui
path: ~/mainsail
```

**3. Restart Moonraker** (`sudo systemctl restart moonraker`, or from the power menu) and reload the page.

New releases now show up on the Machine page next to Klipper and Moonraker, and update with one click.

<details>
<summary><b>Install from source with the script</b></summary>

<br>

You need Node.js 20.19+ or 22.12+, bash (Git Bash works on Windows) and SSH key login to the printer.

```sh
git clone https://github.com/infrarotlaser/0xui.git && cd 0xui
npm ci
tools/deploy/install.sh pi@printer.local     # your user and host, e.g. biqu@192.168.1.50 on a CB1
```

The script builds your checkout and puts it in `~/mainsail`. The first time it keeps Mainsail as
`~/mainsail-backup-<timestamp>`; after that it keeps the build it replaces as `~/0xui-previous`. It makes the
`moonraker.conf` changes from step 2 (with a backup) and restarts Moonraker when nothing is printing.

</details>

<details>
<summary><b>Switch back to Mainsail</b></summary>

<br>

With the script, `tools/deploy/install.sh pi@printer.local --rollback` restores Mainsail and the original
`moonraker.conf`. By hand:

```sh
rm -rf ~/mainsail && mv ~/mainsail-backup ~/mainsail
```

Then remove `[update_manager 0xui]`, uncomment `[update_manager mainsail]` and restart Moonraker.

</details>

## Status

0xUI runs every day on a Voron 2.4 (Klipper on a BTT CB1, Cartographer probe), and every page is tested against a
simulated printer in all print states at phone, tablet and desktop sizes. The AFC (Box Turtle), MMU (Happy Hare),
Spoolman panels are tested against an emulation in the simulated printer, not real hardware, and the webcam panels
are still mostly Mainsail's inside. Firmware updates (aldis) are tested against an emulation and on that Voron, where a
Cartographer V3 was updated from the panel; Klipper mainboards and toolboards have only been updated in the emulation
so far. If you run any of those, [reports](https://github.com/infrarotlaser/0xui/issues)
are very welcome.

## Development

```sh
npm ci
npm run mock      # a simulated Voron 2.4 on 127.0.0.1:7125, see tools/mock-moonraker
npm run serve     # http://localhost:8080
```

The mock can add optional hardware: `npm run mock -- --flags afc,spoolman,mmu` (see
[the add-ons](tools/mock-moonraker/addons/README.md) for every flag and scenario).

Point the dev server at the mock (or a printer) with an untracked `.env.development.local`:

```ini
VUE_APP_HOSTNAME=127.0.0.1
VUE_APP_PORT=7125
```

`npm run test:unit`, `npm run lint` and `npm run format` keep things in shape, and `npm run icons` renders the app
icons from the logo in `src/components/ui/zeroxLogo.ts`. The interface kit lives in `src/components/ss`. See
[CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Credits and license

0xUI is released under the [GPLv3](LICENSE), like [Mainsail](https://github.com/mainsail-crew/mainsail), which it
is built on. All of its features come from Stefan Dej and the mainsail-crew, and the many people who contribute to
Mainsail.

Thanks also to [Klipper](https://github.com/Klipper3d/klipper) by Kevin O'Connor,
[Moonraker](https://github.com/Arksine/moonraker) by Eric Callahan, [Lucide](https://lucide.dev/) (ISC),
[Inter](https://rsms.me/inter/) and [Space Grotesk](https://github.com/floriankarsten/space-grotesk) (OFL, the x in
the logo), and the [Voron Design](https://vorondesign.com/) community.

Firmware updates are a port of the pull request mjonuschat, the author of aldis, wrote for Mainsail.

0xUI is not affiliated with or endorsed by the Mainsail team. Please report problems with 0xUI here, not to Mainsail.
