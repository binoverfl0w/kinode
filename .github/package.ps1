# Packs build\ for a release: dist\kinode-VERSION-windows-x86_64.zip
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$version = [regex]::Match((Get-Content -Raw package.blood), '(?m)^ *version: "(.*)"').Groups[1].Value
$name = "kinode-$version-windows-x86_64"

if (Test-Path dist) { Remove-Item -Recurse dist }
New-Item -ItemType Directory "dist\$name" | Out-Null
Copy-Item -Recurse build\kinode.exe, build\web, build\licenses, README.md, PROTOCOL.md, SECURITY.md, CHANGELOG.md, THIRD-PARTY.md, LICENSE "dist\$name"
# The program contains parts of Blood's standard library and packages.
$blood = Split-Path (Split-Path (Get-Command blood).Source)
New-Item -ItemType Directory "dist\$name\licenses\blood" | Out-Null
foreach ($f in 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'UNICODE-LICENSE.txt') { Copy-Item "$blood\$f" "dist\$name\licenses\blood" }
Compress-Archive "dist\$name" "dist\$name.zip"
Remove-Item -Recurse "dist\$name"
Get-ChildItem dist
