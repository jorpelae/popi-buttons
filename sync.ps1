# Copy the sounds from the Android project into ./sounds and regenerate sounds.json.
# Usage:  .\sync.ps1                       (Android project at ..\..\neko-buttons)
#         .\sync.ps1 -AndroidDir C:\path\to\neko-buttons
param([string]$AndroidDir = (Join-Path $PSScriptRoot '..\..\neko-buttons'))

$ErrorActionPreference = 'Stop'
$src = Join-Path $AndroidDir 'app\src\main\assets\sounds'
$dst = Join-Path $PSScriptRoot 'sounds'
if (-not (Test-Path $src)) { throw "Sounds folder not found: $src" }

New-Item -ItemType Directory -Force $dst | Out-Null
Get-ChildItem $dst -File | Remove-Item

# Natural order (M2 before M10): pad every run of digits to 10 digits for the sort key only.
$naturalKey = { [regex]::Replace($_.Name, '\d+', { param($m) $m.Value.PadLeft(10, '0') }) }
$files = @(Get-ChildItem $src -File | Where-Object { $_.Extension -in '.mp3', '.wav' } | Sort-Object $naturalKey)
$files | Copy-Item -Destination $dst

$json = ConvertTo-Json -InputObject @($files | ForEach-Object { $_.Name })
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'sounds.json'), $json, (New-Object Text.UTF8Encoding $false))
# Rename the service-worker cache whenever the sounds change (names or sizes), so phones that
# already have the app download the new set instead of keeping the old cache.
$sig = ($files | ForEach-Object { "$($_.Name):$($_.Length)" }) -join ','
$sha = [Security.Cryptography.SHA1]::Create()
$hash = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sig))[0..3] | ForEach-Object { $_.ToString('x2') })
$swPath = Join-Path $PSScriptRoot 'sw.js'
$sw = [IO.File]::ReadAllText($swPath)
$sw = [regex]::Replace($sw, "const CACHE = '[^']*';", "const CACHE = 'popi-$hash';")
[IO.File]::WriteAllText($swPath, $sw, (New-Object Text.UTF8Encoding $false))

Write-Host "Synced $($files.Count) sounds (cache popi-$hash)."
