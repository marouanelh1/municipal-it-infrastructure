[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [ValidateSet('Plan','Directory','Network','Shares','Policy','All','Activate','Audit')]
    [string]$Task='Plan',
    [string]$ConfigPath,
    [string]$OutputPath,
    [string]$EmployeeId,
    [switch]$Apply,
    [string]$ConfirmDomain,
    [switch]$IsolatedLab
)
$ErrorActionPreference='Stop'
if (!$ConfigPath) { $ConfigPath=Join-Path $PSScriptRoot 'config/lab.json' }
if (!$OutputPath) { $OutputPath=Join-Path $PSScriptRoot 'build' }
. "$PSScriptRoot/src/Model.ps1"
. "$PSScriptRoot/src/Directory.ps1"
. "$PSScriptRoot/src/Services.ps1"
$c=Read-LabConfig $ConfigPath
$roster=@(Get-LabRoster $c)
$net=Get-LabNetwork $c
$mark="MunicipalLab/$($c.prefix)/$($c.domain)"
if ($Task -eq 'Plan') {
    if (!$PSCmdlet.ShouldProcess($OutputPath,'Write offline lab plan')) { return }
    New-Item -Path $OutputPath -ItemType Directory -Force | Out-Null
    $roster | Export-Csv (Join-Path $OutputPath 'employees.csv') -NoTypeInformation -Encoding UTF8
    Get-LabAccess $c $roster | Export-Csv (Join-Path $OutputPath 'expected-access.csv') -NoTypeInformation -Encoding UTF8
    $net | ConvertTo-Json | Set-Content (Join-Path $OutputPath 'network.json') -Encoding UTF8
    $fqdn="$($c.server).$($c.domain)"
    @("DOMAIN=$($c.domain)","DC=$fqdn","DNS_IP=$($net.Server)","LINUX_HOST=$($c.linux.ToLowerInvariant())","LINUX_IP=$($net.Linux)","PREFIX=$($c.prefix)") |
        Set-Content (Join-Path $OutputPath 'lab.env') -Encoding ASCII
    $c | ConvertTo-Json -Depth 10 | Set-Content (Join-Path $OutputPath 'plan.json') -Encoding UTF8
    & "$PSScriptRoot/tools/Build-Portfolio.ps1" -ConfigPath $ConfigPath -Destination (Join-Path $OutputPath 'index.html')
    Write-Output "Plan only: $($roster.Count) people, $($c.departments.Count) departments. Open $OutputPath/index.html"
    return
}
if (!$Apply -and $Task -ne 'Audit') {
    Write-Output "Preview only: $Task / $mark / $($roster.Count) identities / $($net.Scope)/24. No changes."
    return
}
if ($Task -ne 'Audit' -and (!$IsolatedLab -or $ConfirmDomain -cne $c.domain)) {
    throw 'Apply requires -IsolatedLab and -ConfirmDomain matching the lab domain exactly.'
}
if ($Task -ne 'Audit' -and !$PSCmdlet.ShouldProcess($mark,$Task)) { return }
if ($PSVersionTable.PSEdition -ne 'Desktop') { throw 'Live tasks require Windows PowerShell 5.1 on the disposable DC.' }
Import-Module ActiveDirectory
$domain=Assert-LabServer $c $net
$dn=$domain.DistinguishedName
if ($Task -eq 'Audit') {
    $audit=@(Get-LabInventory $c $roster $dn $mark)
    $audit
    if (@($audit | Where-Object { !$_.Matches }).Count) { throw 'Directory drift found.' }
    return
}
if ($Task -eq 'Activate') { Enable-LabPerson $c $roster $dn $mark $EmployeeId; return }
foreach ($step in 'Directory','Network','Shares','Policy') {
    if ($Task -notin @('All',$step)) { continue }
    Write-Host "Running $step on $mark"
    switch ($step) {
        Directory { Sync-LabDirectory $c $roster $dn $mark }
        Network   { Sync-LabNetwork $c $net $mark }
        Shares    { Sync-LabShares $c $domain $mark }
        Policy    { Sync-LabPolicy $c $dn $mark }
    }
    New-Item -Path $OutputPath -ItemType Directory -Force | Out-Null
    "$([DateTime]::UtcNow.ToString('o')) $mark completed $step" | Add-Content -Path (Join-Path $OutputPath 'operations.log')
}
