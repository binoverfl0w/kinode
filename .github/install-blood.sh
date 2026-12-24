#!/bin/sh
# Installs the Blood compiler this project is built with into ~/.blood, for machines without one.
set -eu
version=0.0.22
sha256=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --retry 3 -o "$tmp/blood.tar.gz" \
    "https://github.com/anomalyco/blood/releases/download/v$version/blood-$version-linux-x86_64.tar.gz"
echo "$sha256  $tmp/blood.tar.gz" | sha256sum -c --quiet
mkdir -p "$HOME/.blood/toolchains/v$version" "$HOME/.blood/bin"
tar -xzf "$tmp/blood.tar.gz" -C "$HOME/.blood/toolchains/v$version"
ln -sfn "toolchains/v$version" "$HOME/.blood/default"
ln -sfn ../default/blood "$HOME/.blood/bin/blood"
"$HOME/.blood/bin/blood" --version
