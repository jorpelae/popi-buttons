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

$files = @(Get-ChildItem $src -File | Where-Object { $_.Extension -in '.mp3', '.wav' } | Sort-Object Name)
$files | Copy-Item -Destination $dst

$json = ConvertTo-Json -InputObject @($files | ForEach-Object { $_.Name })
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'sounds.json'), $json, (New-Object Text.UTF8Encoding $false))
Write-Host "Synced $($files.Count) sounds."
