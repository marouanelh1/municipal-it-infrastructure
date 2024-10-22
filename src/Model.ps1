Set-StrictMode -Version Latest

function Assert-LabValue($Condition, [string]$Label) {
    if (!$Condition) { throw "Invalid lab configuration: $Label" }
}
function Test-LabInteger($Value, $Min, $Max) {
    return (($Value -is [int] -or $Value -is [long]) -and $Value -ge $Min -and $Value -le $Max)
}
function Read-LabConfig([string]$Path) {
    $config = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json
    Assert-LabValue ($config.domain -cmatch '^[a-z][a-z0-9-]{0,12}[a-z0-9]\.test$') 'domain must be a lowercase two-label .test name'
    Assert-LabValue ($config.prefix -cmatch '^[A-Z][A-Z0-9]{1,3}$') 'prefix'
    Assert-LabValue ($config.lockSeconds -ge 60 -and (Test-LabInteger $config.lockSeconds 60 3600)) 'lockSeconds'
    $machines = @($config.server, $config.client, $config.linux)
    foreach ($machine in $machines) {
        Assert-LabValue ($machine -cmatch '^[A-Z][A-Z0-9-]{0,12}[A-Z0-9]$') 'computer name'
    }
    Assert-LabValue (@($machines | Sort-Object -Unique).Count -eq 3) 'unique computer names'
    $n = $config.network
    Assert-LabValue ($n.subnet -match '^(10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\.[0-9]{1,3}$') 'private /24 subnet'
    foreach ($o in $n.subnet.Split('.')) {
        Assert-LabValue ([int]$o -le 255 -and [string][int]$o -eq $o) 'subnet octet'
    }
    foreach ($value in @($n.serverHost, $n.linuxHost, $n.dhcpFirst, $n.dhcpLast)) {
        Assert-LabValue (Test-LabInteger $value 1 254) 'host number'
    }
    Assert-LabValue (Test-LabInteger $n.leaseHours 1 168) 'leaseHours'
    Assert-LabValue ($n.serverHost -ne $n.linuxHost -and $n.dhcpFirst -lt $n.dhcpLast) 'address plan'
    foreach ($v in @($n.serverHost,$n.linuxHost)) {
        Assert-LabValue ($v -lt $n.dhcpFirst -or $v -gt $n.dhcpLast) 'static address overlaps DHCP'
    }
    # Drop legacy applicant data before generating HTML or exporting a plan.
    $config.PSObject.Properties.Remove('profile')
    Assert-LabValue ($config.city -is [string] -and $config.city.Trim().Length -gt 0) 'organization'
    Assert-LabValue ($config.departments -is [array] -and $config.departments.Count -ge 2 -and $config.departments.Count -le 20) '2-20 departments'
    $codes = @()
    foreach ($dep in $config.departments) {
        Assert-LabValue ($dep.code -cmatch '^[A-Z][A-Z0-9]{1,5}$' -and $dep.code -notin @('ALL','PUBLIC','AUX','NUL','PRN','CON') -and $dep.code -notmatch '^(COM|LPT)\d$') 'department code'
        Assert-LabValue ($dep.code -notin $codes -and $dep.name -is [string] -and $dep.name.Trim().Length -gt 0) 'unique department code and label'
        Assert-LabValue (Test-LabInteger $dep.count 0 99) 'department count 0-99'
        $codes += $dep.code
    }
    Assert-LabValue ($config.changes -is [array]) 'changes array'
    return $config
}

function Get-LabRoster($Config) {
    # Stable synthetic IDs: moving an employee keeps their original ID.
    $people = [ordered]@{}
    $prefix = $Config.prefix.ToLowerInvariant()
    foreach ($dep in $Config.departments) {
        for ($i=1; $i -le $dep.count; $i++) {
            $id = '{0}-{1}{2:000}' -f $prefix,$dep.code.ToLowerInvariant(),$i
            $people[$id] = [pscustomobject]@{Id=$id; Department=$dep.code; State='Assigned'}
        }
    }
    foreach ($e in $Config.changes) {
        Assert-LabValue ($e.id -cmatch "^$prefix-[a-z][a-z0-9]{1,13}$") 'employee ID'
        if ($e.action -cin 'join','move') {
            Assert-LabValue ($e.department -cin $Config.departments.code) 'unknown department'
        }
        if ($e.action -ceq 'join') {
            Assert-LabValue (!$people.Contains($e.id)) "duplicate ID $($e.id)"
            $people[$e.id] = [pscustomobject]@{Id=$e.id; Department=$e.department; State='Assigned'}
        } else {
            Assert-LabValue ($people.Contains($e.id) -and $people[$e.id].State -eq 'Assigned') "unknown or departed employee $($e.id)"
            switch -CaseSensitive ($e.action) {
                'move' { $people[$e.id].Department = $e.department }
                'leave' { $people[$e.id].State = 'Departed' }
                default { throw "Unsupported change: $($e.action)" }
            }
        }
    }
    Assert-LabValue ($people.Count -gt 0) 'at least one account'
    $people.Values
}

function Get-LabAccess($Config,$Roster) {
    foreach ($u in $Roster) {
        foreach ($d in @($Config.departments.code) + 'Public') {
            $right = 'None'
            if ($u.State -eq 'Assigned') {
                if ($d -eq 'Public') { $right = 'Read' }
                elseif ($d -eq $u.Department) { $right = 'Modify' }
            }
            [pscustomobject]@{Id=$u.Id; Share="$($Config.prefix)-$d"; Expected=$right}
        }
    }
}

function Get-LabNetwork($Config) {
    $n=$Config.network
    [pscustomobject]@{
        Scope="$($n.subnet).0"; Server="$($n.subnet).$($n.serverHost)"
        Linux="$($n.subnet).$($n.linuxHost)"
        Start="$($n.subnet).$($n.dhcpFirst)"; End="$($n.subnet).$($n.dhcpLast)"
        Suffix=$Config.domain; Hours=$n.leaseHours
    }
}
