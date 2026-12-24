#!/bin/sh
# Starts kinode in the background, with friends coming in through Tailscale Funnel if that leads here:
#   sudo tailscale funnel --bg --https=10000 http://127.0.0.1:8470      once; it stays on until
#   sudo tailscale funnel --https=10000 off
# With --port N it is that port instead of 8470, in the line above too. Anything else given is passed on as well, such as a film.
# Stop it with: systemctl --user stop kinode
set -e
here=$(cd "$(dirname "$0")" && pwd)
# Beside this script in a release, in build/ when built from source.
program=$here/kinode
[ -x "$program" ] || program=$here/build/kinode
# The port the friends come in at, if another than the usual one is given.
port=8470 before=
for word; do
    [ "$before" = --port ] && port=$word
    before=$word
done
systemctl --user stop kinode 2>/dev/null || true
address=$(tailscale serve status --json 2>/dev/null | python3 -c '
import json, sys
d = json.load(sys.stdin)
for name, on in (d.get("AllowFunnel") or {}).items():
    if on and any(h.get("Proxy") == "http://127.0.0.1:" + sys.argv[1] for h in d["Web"][name]["Handlers"].values()):
        print("https://" + name)
        break' "$port" 2>/dev/null || true)
[ -n "$address" ] && set -- --address "$address" "$@"
systemd-run --user --quiet --same-dir --unit=kinode --collect -p KillSignal=SIGINT "$program" "$@"
sleep 1
journalctl --user -u kinode -n 6 --no-pager -o cat | grep 'Your seat'
[ -n "$address" ] && echo "Friends come in through $address"
systemctl --user is-active --quiet kinode
