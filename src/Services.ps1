function Sync-LabNetwork($C,$Net,$Mark) {
    $fqdn="$($C.server).$($C.domain)"
    $records=@(Get-DnsServerResourceRecord -ZoneName $C.domain -RRType A | Where-Object HostName -eq $C.linux)
    if (!$records.Count) {
        Add-DnsServerResourceRecordA -ZoneName $C.domain -Name $C.linux -IPv4Address $Net.Linux
    } elseif ($records.Count -ne 1 -or $records[0].RecordData.IPv4Address.IPAddressToString -ne $Net.Linux) {
        throw 'Existing Linux DNS record conflicts with plan'
    }
    $scopes=@(Get-DhcpServerv4Scope)
    if ($scopes.Count -gt 1 -or ($scopes.Count -eq 1 -and
        ($scopes[0].Description -ne $Mark -or [string]$scopes[0].ScopeId -ne $Net.Scope -or
         [string]$scopes[0].StartRange -ne $Net.Start -or [string]$scopes[0].EndRange -ne $Net.End))) {
        throw 'Existing DHCP scope conflicts with lab. Use a fresh snapshot.'
    }
    $lease=New-TimeSpan -Hours $Net.Hours
    if (!$scopes.Count) {
        Add-DhcpServerv4Scope -Name "$($C.prefix)-Lab" -Description $Mark -StartRange $Net.Start -EndRange $Net.End -SubnetMask 255.255.255.0 -LeaseDuration $lease -State InActive
    }
    Set-DhcpServerv4OptionValue -ScopeId $Net.Scope -DnsServer $Net.Server -DnsDomain $C.domain
    if (!(Get-DhcpServerInDC | Where-Object { $_.DnsName -eq $fqdn -and [string]$_.IPAddress -eq $Net.Server })) {
        Add-DhcpServerInDC -DnsName $fqdn -IPAddress $Net.Server
    }
    Set-DhcpServerv4Scope -ScopeId $Net.Scope -LeaseDuration $lease -State Active
}

function Sync-LabPolicy($C,$DN,$Mark) {
    $name="$($C.prefix)-Lab-Lock"
    $ou="OU=Workstations,OU=$($C.prefix)-Lab,$DN"
    $gpo=Get-GPO -All | Where-Object DisplayName -eq $name
    if (!$gpo) { $gpo=New-GPO -Name $name -Comment $Mark }
    elseif ($gpo.Description -ne $Mark) { throw "Unmanaged policy $name" }
    Set-GPRegistryValue -Name $name -Key 'HKLM\Software\Microsoft\Windows\CurrentVersion\Policies\System' -ValueName InactivityTimeoutSecs -Type DWord -Value $C.lockSeconds | Out-Null
    if (!((Get-GPInheritance -Target $ou).GpoLinks | Where-Object DisplayName -eq $name)) {
        New-GPLink -Name $name -Target $ou | Out-Null
    }
}

function Sync-LabShares($C,$Domain,$Mark) {
    $prefix=$C.prefix
    $root=Join-Path $env:SystemDrive "$prefix-LabData"
    $netlogon=(Get-SmbShare -Name NETLOGON).Path
    $admin=[System.Security.Principal.SecurityIdentifier]::new('S-1-5-32-544')
    $system=[System.Security.Principal.SecurityIdentifier]::new('S-1-5-18')
    $adminName=$admin.Translate([System.Security.Principal.NTAccount]).Value
    foreach ($code in @($C.departments.code)+'Public') {
        $name="$prefix-$code"
        $path=Join-Path $root $code
        $group=Get-ADGroup -Identity "$prefix-D-$code" -Properties Description
        if ($group.Description -ne $Mark -or $group.DistinguishedName -ne "CN=$prefix-D-$code,OU=Groups,OU=$prefix-Lab,$($Domain.DistinguishedName)") {
            throw "Unexpected group $name"
        }
        $account="$($Domain.NetBIOSName)\$($group.SamAccountName)"
        $share=Get-SmbShare | Where-Object Name -eq $name
        if ($share -and ($share.Path -ne $path -or $share.Description -ne $Mark)) { throw "Unmanaged share $name" }
        foreach ($p in $root,$path) {
            if ((Test-Path -LiteralPath $p) -and ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw "Refusing redirected path $p"
            }
        }
        if (!$share) {
            if (Test-Path -LiteralPath $path) { throw "Refusing existing directory $path" }
            New-Item -Path $path -ItemType Directory -Force | Out-Null
        }
        $acl=[System.Security.AccessControl.DirectorySecurity]::new()
        $acl.SetAccessRuleProtection($true,$false)
        $rights=if ($code -eq 'Public') { 'ReadAndExecute' } else { 'Modify' }
        foreach ($sid in $admin,$system,$group.SID) {
            $permission=if ($sid.Value -eq $group.SID.Value) { $rights } else { 'FullControl' }
            $acl.AddAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new($sid,$permission,'ContainerInherit,ObjectInherit','None','Allow'))
        }
        Set-Acl -LiteralPath $path -AclObject $acl
        if (!$share) {
            $params=@{Name=$name;Path=$path;Description=$Mark;FullAccess=$adminName;FolderEnumerationMode='AccessBased'}
            if ($code -eq 'Public') { $params.ReadAccess=$account } else { $params.ChangeAccess=$account }
            New-SmbShare @params | Out-Null
        }
        if ($code -ne 'Public') {
            $file=Join-Path $netlogon "$name.cmd"
            $header="@rem $Mark"
            if ((Test-Path -LiteralPath $file) -and (Get-Content -LiteralPath $file -TotalCount 1) -ne $header) { throw "Unmanaged script $file" }
            $hostPath="\\$($C.server).$($C.domain)"
            @($header,'@echo off',"net use H: $hostPath\$name /persistent:no","net use P: $hostPath\$prefix-Public /persistent:no") |
                Set-Content -LiteralPath $file -Encoding ASCII
        }
    }
}
