#!/usr/bin/env bash
# Installs the current build of 0xUI in place of Mainsail on a Klipper host, over SSH (key auth).
#
#   tools/deploy/install.sh biqu@192.168.2.50            # build, upload, switch
#   tools/deploy/install.sh biqu@192.168.2.50 --rollback # back to the Mainsail backup
#
# On the host, nginx keeps serving ~/mainsail; that path becomes a link to ~/0xui-<timestamp>,
# and the original Mainsail folder is kept as ~/mainsail-backup-<timestamp>. Moonraker's
# [update_manager mainsail] section is commented out (with a backup of moonraker.conf), or an
# "update Mainsail" click would overwrite 0xUI. Moonraker is only restarted when nothing prints.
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
[ -L mainsail ] && rm mainsail
mv "$backup" mainsail
conf="$(ls -t printer_data/config/moonraker.conf.0xui-backup-* 2>/dev/null | head -1 || true)"
[ -n "$conf" ] && cp "$conf" printer_data/config/moonraker.conf && echo "restored $conf"
echo "Mainsail is back from $backup; restart Moonraker (or reboot) to re-enable its updates"
REMOTE
    exit 0
fi

echo "== building"
(cd "$ROOT" && npx vite build >/dev/null)

echo "== uploading to ~/0xui-$STAMP"
"${SSH[@]}" "mkdir -p ~/0xui-$STAMP"
tar -C "$ROOT/dist" -cf - . | "${SSH[@]}" "tar -C ~/0xui-$STAMP -xf -"

echo "== switching"
"${SSH[@]}" STAMP="$STAMP" bash -s <<'REMOTE'
set -euo pipefail
cd ~
if [ -L mainsail ]; then
    rm mainsail                                   # an earlier 0xUI install: just relink
elif [ -d mainsail ]; then
    mv mainsail "mainsail-backup-$STAMP"          # first install: keep Mainsail
    echo "Mainsail kept as ~/mainsail-backup-$STAMP"
fi
ln -s "0xui-$STAMP" mainsail
# keep this build and the one before it (for a quick manual relink); never touches mainsail-backup-*
ls -d 0xui-[0-9]* 2>/dev/null | sort | head -n -2 | xargs -r rm -rf

conf=printer_data/config/moonraker.conf
if [ -f "$conf" ] && grep -q '^\[update_manager mainsail\]' "$conf"; then
    cp "$conf" "$conf.0xui-backup-$STAMP"
    # comment out the section header and its lines up to the next section
    awk 'BEGIN{c=0} /^\[/{c=($0=="[update_manager mainsail]")} {print (c ? "# 0xui: " $0 : $0)}' \
        "$conf.0xui-backup-$STAMP" > "$conf"
    echo "commented out [update_manager mainsail] (backup: $conf.0xui-backup-$STAMP)"
    state="$(curl -s localhost:7125/printer/objects/query?print_stats | grep -o '"state": *"[a-z]*"' | grep -o '[a-z]*"$' | tr -d '"' || true)"
    if [ "$state" = "printing" ] || [ "$state" = "paused" ]; then
        echo "printer is $state: restart Moonraker later to apply the moonraker.conf change"
    else
        sudo -n systemctl restart moonraker 2>/dev/null && echo "Moonraker restarted" \
            || echo "restart Moonraker yourself (sudo systemctl restart moonraker) to apply the change"
    fi
fi
echo "0xUI is live: ~/mainsail -> ~/0xui-$STAMP"
REMOTE
