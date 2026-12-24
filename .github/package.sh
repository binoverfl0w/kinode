#!/bin/sh
# Packs build/ for a release: dist/kinode-VERSION-linux-x86_64.tar.gz and its checksum.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/^ *version: "\(.*\)"$/\1/p' package.blood)
name=kinode-$version-linux-x86_64

rm -rf dist
mkdir -p "dist/$name"
cp -R build/kinode build/web build/licenses start.sh README.md PROTOCOL.md SECURITY.md CHANGELOG.md THIRD-PARTY.md LICENSE "dist/$name/"
# The program contains parts of Blood's standard library and packages.
mkdir "dist/$name/licenses/blood"
for f in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do cp "$HOME/.blood/default/$f" "dist/$name/licenses/blood/"; done
tar -C dist --sort=name --owner=0 --group=0 --numeric-owner -czf "dist/$name.tar.gz" "$name"
rm -r "dist/$name"
(cd dist && sha256sum "$name.tar.gz" > SHA256SUMS)
cat dist/SHA256SUMS
