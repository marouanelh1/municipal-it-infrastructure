# Scoped to a disposable, single-DC .test forest. Invoked only by Invoke-Lab.ps1.
function Assert-LabServer($C,$Net) {
    if ($env:COMPUTERNAME -ne $C.server) { throw 'Wrong host. Use the designated lab DC.' }
    $domain = Get-ADDomain -Current LocalComputer
    if ($domain.DNSRoot -ne $C.domain -or $domain.PDCEmulator -ne "$($C.server).$($C.domain)" -or
        $domain.ReplicaDirectoryServers.Count -ne 1) { throw 'Expected a single, matching lab domain controller.' }
    $nics = @(Get-NetAdapter | Where-Object Status -eq 'Up')
    if ($nics.Count -ne 1) { throw 'Expected one active isolated adapter.' }
    $ips = @(Get-NetIPAddress -InterfaceIndex $nics[0].ifIndex -AddressFamily IPv4)
    if ($ips.Count -ne 1 -or $ips[0].IPAddress -ne $Net.Server -or $ips[0].PrefixLength -ne 24 -or
        $ips[0].PrefixOrigin -ne 'Manual') { throw 'Verify static lab IPv4 address and /24 prefix.' }
    if (Get-NetRoute -InterfaceIndex $nics[0].ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue) {
        throw 'Disconnect external networks and remove the default route in the isolated VM first.'
    }
    return $domain
}
function Ensure-LabOU($Name,$Parent,$Mark) {
    $ou = Get-ADOrganizationalUnit -SearchBase $Parent -SearchScope OneLevel -Filter "Name -eq '$Name'" -Properties Description
    if (!$ou) {
        New-ADOrganizationalUnit -Path $Parent -Name $Name -Description $Mark -ProtectedFromAccidentalDeletion $true
    } elseif ($ou.Description -ne $Mark) { throw "Unmanaged OU: $Name" }
}
function Ensure-LabGroup($Name,$Scope,$Path,$Mark) {
    $g = Get-ADGroup -Filter "SamAccountName -eq '$Name'" -Properties Description
    if (!$g) {
        New-ADGroup -Name $Name -SamAccountName $Name -GroupScope $Scope -GroupCategory Security -Path $Path -Description $Mark
    } elseif ($g.Description -ne $Mark -or $g.DistinguishedName -ne "CN=$Name,$Path" -or
        $g.GroupScope -ne $Scope -or $g.GroupCategory -ne 'Security') { throw "Unmanaged group or scope mismatch: $Name" }
}
function Connect-LabGroup($Child,$Parent) {
    $g = Get-ADGroup -Identity $Child -Properties MemberOf
    $dest = Get-ADGroup -Identity $Parent
    if ($dest.DistinguishedName -notin $g.MemberOf) { Add-ADGroupMember -Identity $dest -Members $g }
}
function Get-LabPerson($Id,$Root,$Mark) {
    $u = Get-ADUser -Filter "SamAccountName -eq '$Id'" -Properties Description,MemberOf,Department,ScriptPath
    if ($u -and ($u.Description -ne $Mark -or !$u.DistinguishedName.EndsWith(",$Root",[StringComparison]::OrdinalIgnoreCase) -or $u.Name -ne $Id)) {
        throw "Refusing to modify unmanaged account $Id"
    }
    $u
}
function Sync-LabPerson($C,$Person,$Root,$Mark) {
    $id=$Person.Id
    $prefix=$C.prefix
    $target="OU=$($Person.Department),OU=People,$Root"
    $desired="$prefix-G-$($Person.Department)"
    $u=Get-LabPerson $id $Root $Mark
    if ($Person.State -eq 'Departed') {
        if (!$u) { return }
        if ($u.Enabled) { Disable-ADAccount -Identity $u }
        $target="OU=Departed,$Root"
        $desired=$null
    } elseif (!$u) {
        New-ADUser -SamAccountName $id -Name $id -UserPrincipalName "$id@$($C.domain)" -Path $target -Enabled $false -Description $Mark
        $u=Get-LabPerson $id $Root $Mark
    }
    # Revoke old rights before adding new ones. Never modify unrelated groups.
    $already=$false
    foreach ($membership in $u.MemberOf) {
        if ($membership -like "CN=$prefix-G-*,OU=Groups,$Root") {
            if ($desired -and $membership -eq "CN=$desired,OU=Groups,$Root") { $already=$true }
            else { Remove-ADGroupMember -Identity $membership -Members $u -Confirm:$false }
        }
    }
    if ($u.DistinguishedName -ne "CN=$id,$target") { Move-ADObject -Identity $u.ObjectGUID -TargetPath $target }
    if ($desired) {
        if (!$already) { Add-ADGroupMember -Identity $desired -Members $u.ObjectGUID }
        $scriptName="$prefix-$($Person.Department).cmd"
        if ($u.Department -ne $Person.Department -or $u.ScriptPath -ne $scriptName) {
            Set-ADUser -Identity $u.ObjectGUID -Department $Person.Department -ScriptPath $scriptName
        }
    } elseif ($u.ScriptPath) {
        Set-ADUser -Identity $u.ObjectGUID -Clear scriptPath
    }
}
function Sync-LabDirectory($C,$Roster,$DN,$Mark) {
    $prefix=$C.prefix
    $root="OU=$prefix-Lab,$DN"
    Ensure-LabOU "$prefix-Lab" $DN $Mark
    foreach ($ou in 'People','Groups','Workstations','Departed') { Ensure-LabOU $ou $root $Mark }
    $path="OU=Groups,$root"
    Ensure-LabGroup "$prefix-D-Public" DomainLocal $path $Mark
    foreach ($d in $C.departments) {
        $code=$d.code
        Ensure-LabOU $code "OU=People,$root" $Mark
        Ensure-LabGroup "$prefix-G-$code" Global $path $Mark
        Ensure-LabGroup "$prefix-D-$code" DomainLocal $path $Mark
        Connect-LabGroup "$prefix-G-$code" "$prefix-D-$code"
        Connect-LabGroup "$prefix-G-$code" "$prefix-D-Public"
    }
    foreach ($p in $Roster) { Sync-LabPerson $C $p $root $Mark }
}
function Enable-LabPerson($C,$Roster,$DN,$Mark,$Id) {
    if (!$Id -or $Id -cnotin @($Roster | Where-Object State -eq Assigned | ForEach-Object Id)) { throw 'Select an assigned ID' }
    $u=Get-LabPerson $Id "OU=$($C.prefix)-Lab,$DN" $Mark
    if (!$u -or $u.Enabled -or $u.DistinguishedName -like "*,OU=Departed,*") { throw 'Expected a staged, disabled lab user' }
    $assigned=@($Roster | Where-Object Id -eq $Id)
    if (!(Get-LabInventory $C $assigned $DN $Mark).Matches) { throw 'Reconcile the directory before activation.' }
    $secret=Read-Host "Enter a unique temporary password for $Id" -AsSecureString
    try {
        Set-ADAccountPassword -Identity $u -Reset -NewPassword $secret
        Set-ADUser -Identity $u -ChangePasswordAtLogon $true
        Enable-ADAccount -Identity $u
    } finally { $secret.Dispose() }
}
function Get-LabInventory($C,$Roster,$DN,$Mark) {
    $root="OU=$($C.prefix)-Lab,$DN"
    foreach ($p in $Roster) {
        $u=Get-LabPerson $p.Id $root $Mark
        $groups=@()
        $ok=$false
        if ($u) {
            $groups=@($u.MemberOf | Where-Object { $_ -like "CN=$($C.prefix)-G-*,OU=Groups,$root" })
            if ($p.State -eq 'Assigned') {
                $ok=$groups.Count -eq 1 -and $groups[0] -eq "CN=$($C.prefix)-G-$($p.Department),OU=Groups,$root" -and
                    $u.DistinguishedName -eq "CN=$($p.Id),OU=$($p.Department),OU=People,$root" -and
                    $u.ScriptPath -eq "$($C.prefix)-$($p.Department).cmd" -and $u.Department -eq $p.Department
            } else {
                $ok=!$u.Enabled -and $groups.Count -eq 0 -and $u.DistinguishedName -eq "CN=$($p.Id),OU=Departed,$root" -and !$u.ScriptPath
            }
        } elseif ($p.State -eq 'Departed') { $ok=$true }
        [pscustomobject]@{Id=$p.Id; Desired=$p.State; Present=[bool]$u; Enabled=[bool]($u -and $u.Enabled); GroupCount=$groups.Count; Matches=$ok}
    }
}
