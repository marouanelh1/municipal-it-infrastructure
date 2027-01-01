# No module installation and no network access required.
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
. "$root/src/Model.ps1"
. "$root/src/Directory.ps1"
$script:passed=0
function Confirm-Test($Result,$Title) {
    if (!$Result) { throw "FAILED: $Title" }
    $script:passed++
}
function Confirm-Rejected([scriptblock]$Run,$Message) {
    try { & $Run | Out-Null } catch {
        Confirm-Test ($_.Exception.Message -like "*$Message*") "Expected '$Message', got $_"
        return
    }
    throw "Accepted invalid input: $Message"
}
Get-ChildItem -LiteralPath $root -Filter '*.ps1' -Recurse | ForEach-Object {
    $syntax=$null
    $null=[System.Management.Automation.Language.Parser]::ParseFile($_.FullName,[ref]$null,[ref]$syntax)
    Confirm-Test (!$syntax) "Parse $($_.Name): $syntax"
}
$build=Join-Path $root 'build/test'
$null=& "$root/Invoke-Lab.ps1" -OutputPath $build
$path="$root/config/lab.json"
$cfg=Read-LabConfig $path
Confirm-Test ($cfg.city -ceq 'Oujda' -and $cfg.domain -ceq 'oujda.test' -and $cfg.prefix -ceq 'OJD') 'Oujda proof of concept'
$roster=@(Get-LabRoster $cfg)
$matrix=@(Import-Csv "$build/expected-access.csv")
Confirm-Test ($roster.Count -eq 50 -and $matrix.Count -eq 350) '50 x 7 default model'
Confirm-Test (@($matrix | Where-Object Expected -eq Modify).Count -eq 50) 'one Modify per account'
Confirm-Test (@($matrix | Where-Object Expected -eq Read).Count -eq 50) 'public read'
Confirm-Test (@($matrix | Where-Object Expected -eq None).Count -eq 250) 'no other grants'
Confirm-Test ((Get-LabNetwork $cfg).Server -eq '192.168.56.10') 'network'
Confirm-Test ((Get-Content "$build/index.html" -Raw -Encoding UTF8).Contains($cfg.city)) 'organization exported'
Confirm-Test ((Get-Content "$build/index.html" -Raw -Encoding UTF8).Replace([string][char]13,'') -eq (Get-Content "$root/index.html" -Raw -Encoding UTF8).Replace([string][char]13,'')) 'checked-in app is current'
$cfg.changes=@(@{action='join';id='ojd-demo';department='IT'},@{action='move';id='ojd-demo';department='RH'})
$person=Get-LabRoster $cfg | Where-Object Id -eq ojd-demo
Confirm-Test ($person.Department -eq 'RH') 'join and move'
Confirm-Test ((Get-LabAccess $cfg $person | Where-Object Share -eq OJD-IT).Expected -eq 'None') 'no stale IT grant'
$cfg.changes+=@{action='leave';id='ojd-demo'}
$person=Get-LabRoster $cfg | Where-Object Id -eq ojd-demo
Confirm-Test (@(Get-LabAccess $cfg $person | Where-Object Expected -ne None).Count -eq 0) 'leaver has no access'
$cfg.changes+=@{action='move';id='ojd-demo';department='IT'}
Confirm-Rejected { Get-LabRoster $cfg } 'departed'
$cfg.changes=@(@{action='join';id='ojd-it001';department='IT'})
Confirm-Rejected { Get-LabRoster $cfg } 'duplicate ID'
$cfg.changes=@(@{action='move';id='ojd-it001';department='BAD'})
Confirm-Rejected { Get-LabRoster $cfg } 'unknown department'
function Test-InvalidPlan($Mutator,$Expected) {
    $v=Read-LabConfig $path
    & $Mutator $v
    $v | ConvertTo-Json -Depth 10 | Set-Content "$build/invalid.local.json" -Encoding UTF8
    Confirm-Rejected { Read-LabConfig "$build/invalid.local.json" } $Expected
}
Test-InvalidPlan { param($v) $v.domain='office.example.com' } 'domain'
Test-InvalidPlan { param($v) $v.network.linuxHost=150 } 'overlaps'
Test-InvalidPlan { param($v) $v.network.subnet='172.32.42' } 'private'
Test-InvalidPlan { param($v) $v.departments[1].code='ACC' } 'unique'
Test-InvalidPlan { param($v) $v.departments[0].code='../' } 'department code'
Test-InvalidPlan { param($v) $v.linux=$v.server } 'computer names'
Confirm-Rejected { & "$root/Invoke-Lab.ps1" -Task All -Apply -IsolatedLab -ConfirmDomain wrong.test } 'requires'
Confirm-Test ((& "$root/Invoke-Lab.ps1" -Task All) -like 'Preview only*') 'dry run'
# Small AD test double. No AD module is called in these tests.
$cfg=Read-LabConfig $path
$dn='DC=oujda,DC=test'
$base="OU=OJD-Lab,$dn"
$marker="MunicipalLab/OJD/$($cfg.domain)"
$script:fake=$null
$script:writes=0
function Get-ADUser { param($Filter,$Properties) $script:fake }
function New-ADUser {
    param($SamAccountName,$Name,$UserPrincipalName,$Path,$Enabled,$Description)
    $script:writes++
    $script:fake=[pscustomobject]@{Name=$Name;Enabled=$Enabled;Description=$Description;MemberOf=@();Department='';ScriptPath='';ObjectGUID=[guid]::NewGuid();DistinguishedName="CN=$Name,$Path"}
}
function Set-ADUser {
    param($Identity,$Department,$ScriptPath,$Clear)
    $script:writes++
    if ($Clear) { $script:fake.ScriptPath=$null }
    else { $script:fake.Department=$Department; $script:fake.ScriptPath=$ScriptPath }
}
function Move-ADObject { param($Identity,$TargetPath) $script:writes++; $script:fake.DistinguishedName="CN=$($script:fake.Name),$TargetPath" }
function Add-ADGroupMember { param($Identity,$Members) $script:writes++; $script:fake.MemberOf+= "CN=$Identity,OU=Groups,$base" }
function Remove-ADGroupMember { param($Identity,$Members,$Confirm) $script:writes++; $script:fake.MemberOf=@($script:fake.MemberOf | Where-Object {$_ -ne $Identity}) }
function Disable-ADAccount { param($Identity) $script:writes++; $script:fake.Enabled=$false }
$who=$roster[0]
Sync-LabPerson $cfg $who $base $marker
Confirm-Test (!$fake.Enabled -and $fake.ScriptPath -eq 'OJD-ACC.cmd') 'disabled staging'
$before=$writes
Sync-LabPerson $cfg $who $base $marker
Confirm-Test ($before -eq $writes) 'repeat skips account changes'
$fake.Enabled=$true
$who.Department='IT'
Sync-LabPerson $cfg $who $base $marker
Confirm-Test ($fake.MemberOf.Count -eq 1 -and $fake.MemberOf[0] -eq "CN=OJD-G-IT,OU=Groups,$base") 'transfer revokes former group'
Confirm-Test ((Get-LabInventory $cfg @($who) $dn $marker).Matches) 'audit transfer'
$who.State='Departed'
Sync-LabPerson $cfg $who $base $marker
Confirm-Test (!$fake.Enabled -and !$fake.MemberOf.Count -and !$fake.ScriptPath) 'offboard'
Confirm-Test ((Get-LabInventory $cfg @($who) $dn $marker).Matches) 'audit offboard'
$fake.Description='other'
Confirm-Rejected { Sync-LabPerson $cfg $who $base $marker } 'unmanaged'
$legacy=Read-LabConfig $path
$legacy | Add-Member NoteProperty profile ([pscustomobject]@{name='LegacyOwnerTest'})
$legacy | ConvertTo-Json -Depth 10 | Set-Content "$build/legacy.local.json" -Encoding UTF8
$null=& "$root/Invoke-Lab.ps1" -ConfigPath "$build/legacy.local.json" -OutputPath "$build/legacy"
foreach ($file in 'index.html','plan.json') {
    Confirm-Test (!(Get-Content "$build/legacy/$file" -Raw -Encoding UTF8).Contains('LegacyOwnerTest')) "Discard legacy data in $file"
}
Confirm-Rejected { & "$root/tools/Test-Client.ps1" -ReportPath "$build/read.csv" } 'requires ProbeWrite'
Confirm-Rejected { & "$root/tools/Test-Client.ps1" -ProbeWrite -ReportPath "$build/bad.txt" } '.csv report'
Write-Output "PASS: $passed offline checks, including simulated AD lifecycle. No live infrastructure tested."
