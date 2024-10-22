# Run as the assigned user, after changing their initial password and signing in again.
[CmdletBinding()]
param([string]$ConfigPath,[switch]$ProbeWrite,[string]$ReportPath)
$ErrorActionPreference='Stop'
if ($ReportPath -and !$ProbeWrite) { throw 'ReportPath requires ProbeWrite to distinguish Read from Modify.' }
if ($ReportPath -and [IO.Path]::GetExtension($ReportPath) -ne '.csv') { throw 'Choose a .csv report path.' }
if (!$ConfigPath) { $ConfigPath=Join-Path $PSScriptRoot '../config/lab.json' }
. "$PSScriptRoot/../src/Model.ps1"
$c=Read-LabConfig $ConfigPath
$people=@(Get-LabRoster $c)
$me=@($people | Where-Object { $_.Id -eq $env:USERNAME -and $_.State -eq 'Assigned' })
if ($env:COMPUTERNAME -ne $c.client -or $env:USERDNSDOMAIN -ne $c.domain -or $me.Count -ne 1) {
    throw 'Sign in on the configured Windows client with an assigned domain employee.'
}
$fqdn="$($c.server).$($c.domain)"
$net=Get-LabNetwork $c
$addresses=@(Resolve-DnsName $fqdn -Type A | Where-Object Type -eq A | ForEach-Object IPAddress)
if ($net.Server -notin $addresses) { throw 'DC DNS mismatch' }
$bad=0
$report = @()
foreach ($item in (Get-LabAccess $c $me)) {
    $location="\\$fqdn\$($item.Share)"
    $read=$false
    $write=$null
    try {
        $null=[IO.Directory]::GetFileSystemEntries($location)
        $read=$true
    } catch [UnauthorizedAccessException] { $read=$false }
    if ($ProbeWrite -and $read) {
        # CreateNew and DeleteOnClose touch a fresh random test file only.
        $file=Join-Path $location ("probe-"+[guid]::NewGuid().ToString('N')+'.tmp')
        try {
            $handle=[IO.FileStream]::new($file,'CreateNew','Write','None',4096,'DeleteOnClose')
            try { $handle.WriteByte(1); $write=$true } finally { $handle.Dispose() }
        } catch [UnauthorizedAccessException] { $write=$false }
    }
    $match=($read -eq ($item.Expected -ne 'None')) -and
        (!$ProbeWrite -or !$read -or $write -eq ($item.Expected -eq 'Modify'))
    if (!$match) { $bad++ }
    if ($ReportPath) {
        $observed = if (!$read) { 'None' } elseif ($write) { 'Modify' } else { 'Read' }
        $report += [pscustomobject]@{Id=$me[0].Id;Share=$item.Share;Observed=$observed}
    }
    [pscustomobject]@{Share=$item.Share; Expected=$item.Expected; Read=$read; Write=$write; Matches=$match}
}
if ($ReportPath) { $report | Export-Csv -LiteralPath $ReportPath -NoTypeInformation -Encoding UTF8 -NoClobber }
if ($bad) { throw "$bad unexpected access results" }
