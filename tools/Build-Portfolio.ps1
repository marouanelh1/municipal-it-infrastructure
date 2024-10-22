param(
    [string]$ConfigPath,
    [string]$Destination
)
$ErrorActionPreference='Stop'
if (!$ConfigPath) { $ConfigPath=Join-Path $PSScriptRoot '../config/lab.json' }
if (!$Destination) { $Destination=Join-Path $PSScriptRoot '../index.html' }
. "$PSScriptRoot/../src/Model.ps1"
$c=Read-LabConfig $ConfigPath
$null=Get-LabRoster $c
function Read-Asset($name) {
    (Get-Content -LiteralPath "$PSScriptRoot/../web/$name" -Raw -Encoding UTF8).Trim()
}
$json=($c | ConvertTo-Json -Compress -Depth 10).Replace('<','\u003c')
$text=(Read-Asset 'shell.html').Replace('/*STYLE*/',(Read-Asset 'style.css')).Replace('/*PROGRAM*/',(Read-Asset 'lab.js')).Replace('/*CONFIG*/',$json)
[IO.File]::WriteAllText($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination),$text.Replace([string][char]13,''),[Text.UTF8Encoding]::new($false))
