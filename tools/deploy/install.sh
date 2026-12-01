#!/usr/bin/env bash
# Installs the current build of 0xUI in place of Mainsail on a Klipper host, over SSH (key auth).
#
#   tools/deploy/install.sh biqu@192.168.2.50            # build, upload, switch
#   tools/deploy/install.sh biqu@192.168.2.50 --rollback # back to the Mainsail backup
#
# On the host, nginx keeps serving ~/mainsail, which holds the 0xUI build (a real folder, so
# Moonraker's update manager can replace it). The first install keeps Mainsail as
# ~/mainsail-backup-<timestamp>; later installs keep the build they replace as ~/0xui-previous.
#
# moonraker.conf (backed up first): [update_manager mainsail] is commented out, or an
# "update Mainsail" would overwrite 0xUI, and an [update_manager 0xui] entry is added, so 0xUI
# updates from its GitHub releases in the Machine page like any other component. Moonraker
# is restarted only when nothing prints.
set -euo pipefail

TARGET="${1:?usage: install.sh user@host [--rollback]}"
MODE="${2:-}"
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=8 "$TARGET")
STAMP="$(date +%Y%m%d-%H%M%S)"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

"${SSH[@]}" true || { echo "SSH key login to $TARGET failed (set up the key first)"; exit 1; }

if [ "$MODE" = "--rollback" ]; then
    "${SSH[@]}" bash -s <<'REMOTE'
set -euo pipefail
cd ~
backup="$(ls -d mainsail-backup-* 2>/dev/null | sort | tail -1)"
[ -n "$backup" ] || { echo "no mainsail-backup-* folder found"; exit 1; }
if [ -L mainsail ]; then rm mainsail; elif [ -d mainsail ]; then rm -rf 0xui-previous && mv mainsail 0xui-previous; fi
mv "$backup" mainsail
# the oldest backup is the moonraker.conf from before 0xUI was first installed
conf="$(ls printer_data/config/moonraker.conf.0xui-backup-* 2>/dev/null | sort | head -1 || true)"
[ -n "$conf" ] && cp "$conf" printer_data/config/moonraker.conf && echo "restored $conf"
curl -s -X POST "localhost:7125/machine/services/restart?service=moonraker" >/dev/null \
    && echo "Moonraker restarted" || echo "restart Moonraker yourself to apply moonraker.conf"
echo "Mainsail is back from $backup (0xUI kept as ~/0xui-previous)"
REMOTE
    exit 0
fi

echo "== building"
(cd "$ROOT" && npx vite build >/dev/null)

echo "== uploading to ~/0xui-incoming"
"${SSH[@]}" "rm -rf ~/0xui-incoming && mkdir -p ~/0xui-incoming"
tar -C "$ROOT/dist" -cf - . | "${SSH[@]}" "tar -C ~/0xui-incoming -xf -"

echo "== switching"
"${SSH[@]}" STAMP="$STAMP" bash -s <<'REMOTE'
set -euo pipefail
cd ~
if [ -L mainsail ]; then
    # an install from the earlier script: ~/mainsail linked to ~/0xui-<timestamp>
    old="$(readlink -f mainsail)"
    rm mainsail
    rm -rf 0xui-previous && mv "$old" 0xui-previous
elif [ -d mainsail ] && grep -q '"project_name": *"0xui"' mainsail/release_info.json 2>/dev/null; then
    rm -rf 0xui-previous && mv mainsail 0xui-previous
elif [ -d mainsail ]; then
    mv mainsail "mainsail-backup-$STAMP"
    echo "Mainsail kept as ~/mainsail-backup-$STAMP"
fi
mv 0xui-incoming mainsail
# builds left over from the earlier, symlink-based script
ls -d 0xui-20* 2>/dev/null | xargs -r rm -rf || true

conf=printer_data/config/moonraker.conf
changed=0
if [ -f "$conf" ]; then
    cp "$conf" "$conf.0xui-backup-$STAMP"
    if grep -q '^\[update_manager mainsail\]' "$conf"; then
        # comment out the section header and its lines up to the next section
        awk 'BEGIN{c=0} /^\[/{c=($0=="[update_manager mainsail]")} {print (c ? "# 0xui: " $0 : $0)}' \
            "$conf.0xui-backup-$STAMP" > "$conf"
        echo "commented out [update_manager mainsail]"
        changed=1
    fi
    if ! grep -q '^\[update_manager 0xui\]' "$conf"; then
        printf '\n[update_manager 0xui]\ntype: web\nchannel: stable\nrepo: infrarotlaser/0xui\npath: ~/mainsail\n' >> "$conf"
        echo "added [update_manager 0xui]"
        changed=1
    fi
    if [ "$changed" = 1 ]; then
        echo "moonraker.conf backup: $conf.0xui-backup-$STAMP"
    else
        rm "$conf.0xui-backup-$STAMP"
    fi
fi
if [ "$changed" = 1 ]; then
    state="$(curl -s localhost:7125/printer/objects/query?print_stats | grep -o '"state": *"[a-z]*"' | grep -o '[a-z]*"$' | tr -d '"' || true)"
    if [ "$state" = "printing" ] || [ "$state" = "paused" ]; then
        echo "printer is $state: restart Moonraker later to apply the moonraker.conf change"
    else
        curl -s -X POST "localhost:7125/machine/services/restart?service=moonraker" >/dev/null \
            && echo "Moonraker restarted" || echo "restart Moonraker yourself to apply the change"
    fi
fi
echo "0xUI $(grep -o '"version": *"[^"]*"' mainsail/release_info.json | grep -o 'v[0-9][^"]*') is live in ~/mainsail"
REMOTE
