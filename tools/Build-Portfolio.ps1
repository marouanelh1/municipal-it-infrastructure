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
$messages = [ordered]@{}
foreach ($language in 'en','fr','ar','de') {
    $labels = Read-Asset "locales/$language.json" | ConvertFrom-Json
    if ($messages.Count) {
        $diff = Compare-Object @($messages.en.PSObject.Properties.Name) @($labels.PSObject.Properties.Name)
        if ($diff) { throw "Inconsistent labels in $language" }
    }
    $messages[$language] = $labels
}
$translations = ($messages | ConvertTo-Json -Compress -Depth 4).Replace('<','\u003c').Replace('&','\u0026')
$text=(Read-Asset 'shell.html').Replace('/*STYLE*/',(Read-Asset 'style.css')).Replace('/*PROGRAM*/',(Read-Asset 'lab.js')).Replace('/*MESSAGES*/',$translations).Replace('/*CONFIG*/',$json)
[IO.File]::WriteAllText($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination),$text.Replace([string][char]13,''),[Text.UTF8Encoding]::new($false))
