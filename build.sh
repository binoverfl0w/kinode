#!/bin/sh
# Builds kinode into build/: the program, with its page and the licences beside it.
# With --install, also links it into ~/.local/bin.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
out=build

blood pkg fetch
mkdir -p "$out"
# Built aside and moved in, so a running copy is not disturbed.
blood build --release kinode.main -o "$out/.kinode.new" && mv -f "$out/.kinode.new" "$out/kinode"
for dir in web licenses; do
    rm -rf "${out:?}/$dir"
    cp -R "$dir" "$out/$dir"
done
echo "built $out/kinode"

if [ "${1:-}" = --install ]; then
    mkdir -p "$HOME/.local/bin"
    ln -sfn "$PWD/$out/kinode" "$HOME/.local/bin/kinode"
    echo "linked ~/.local/bin/kinode"
fi
