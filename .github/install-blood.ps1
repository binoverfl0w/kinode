# Installs the Blood compiler this project is built with into ~\.blood, for machines without one.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$version = '0.0.22'
$sha256 = '52292dd17861f8f33edab7b8f395e52487d184c5da01c6e2392d2cb2132cfbff'

$zip = Join-Path ([IO.Path]::GetTempPath()) "blood-$version.zip"
curl.exe -fsSL --retry 3 -o $zip "https://github.com/anomalyco/blood/releases/download/v$version/blood-$version-windows-x86_64.zip"
if ((Get-FileHash $zip).Hash -ne $sha256) { throw 'This is not the Blood that was expected.' }
$there = "$HOME\.blood\toolchains\v$version"
New-Item -ItemType Directory -Force $there | Out-Null
# Not Expand-Archive, which takes minutes for so many files.
& "$env:SystemRoot\System32\tar.exe" -xf $zip -C $there
Remove-Item $zip
if ($env:GITHUB_PATH) { "$there\bin" >> $env:GITHUB_PATH }
& "$there\bin\blood.exe" --version
