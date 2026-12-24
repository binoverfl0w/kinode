# Builds kinode into build\ on Windows: the program, with its page and the licences beside it.
# Needs PowerShell 7, Blood, LLVM 16 or newer, and Visual Studio's C++ tools.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $PSScriptRoot
$out = Join-Path $PWD 'build'
$ir = Join-Path $out 'ir'
if (Test-Path $ir) { Remove-Item -Recurse $ir }
New-Item -ItemType Directory -Force $out | Out-Null

blood pkg fetch
# `blood build` alone makes a program that needs VCRUNTIME140.dll, which Windows does not come with
# (https://github.com/anomalyco/blood/issues/1470). So Blood only goes as far as LLVM's language, and Clang does the rest.
blood build --release --emit ir kinode.main -o $ir
$flags = @(((Get-Content "$ir\MANIFEST.txt") -match '^cflags: ')[0].Substring(8) -split ' ' | Where-Object { $_ -notlike '-fms-runtime-lib=*' }) + '-fms-runtime-lib=static'
Get-ChildItem "$ir\*.ll" | ForEach-Object -ThrottleLimit ([Environment]::ProcessorCount) -Parallel {
    $PSNativeCommandUseErrorActionPreference = $true
    $ErrorActionPreference = 'Stop'
    clang -c @using:flags $_.FullName -o ($_.FullName -replace '\.ll$', '.obj')
}
# In place of Blood's own, which calls every program built this way `blood0`.
$version = [regex]::Match((Get-Content -Raw package.blood), '(?m)^ *version: "(.*)"').Groups[1].Value
(Get-Content -Raw windows\kinode.rc).Replace('0,0,0,0', $version.Replace('.', ',') + ',0').Replace('0.0.0', $version) | Set-Content "$ir\kinode.rc"
llvm-rc /I windows /FO "$ir\kinode.res" "$ir\kinode.rc"
$parts = @(Get-ChildItem "$ir\*.obj", "$ir\kinode.res" | ForEach-Object { '"' + $_.FullName.Replace('\', '/') + '"' })
Set-Content "$ir\parts.txt" $parts
$libs = 'kernel32', 'synchronization', 'bcrypt', 'ws2_32', 'legacy_stdio_definitions' | ForEach-Object { "-l$_" }
clang --target=x86_64-pc-windows-msvc -fuse-ld=lld -fms-runtime-lib=static "@$ir\parts.txt" @libs `
    '-Wl,/SUBSYSTEM:CONSOLE,/STACK:8388608,/OPT:REF,/Brepro' -o "$out\kinode.exe"
Remove-Item -Recurse $ir

foreach ($dir in 'web', 'licenses') {
    if (Test-Path "$out\$dir") { Remove-Item -Recurse "$out\$dir" }
    Copy-Item -Recurse $dir "$out\$dir"
}
"built $out\kinode.exe"
