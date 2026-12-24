#!/bin/sh
# Installs the Blood compiler this project is built with into ~/.blood, for machines without one.
set -eu
version=0.0.19
sha256=1ed9c1a22f26a5de04901a0cd2ac4e5dc86fc74dc1151231d30cc01f88a1b9c8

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
