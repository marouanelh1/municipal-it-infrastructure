[CmdletBinding()]
param([string]$ConfigPath)
$ErrorActionPreference='Stop'
if (!$ConfigPath) { $ConfigPath=Join-Path $PSScriptRoot '../config/lab.json' }
. "$PSScriptRoot/../src/Model.ps1"
$c=Read-LabConfig $ConfigPath
if ($env:COMPUTERNAME -notin @($c.server,$c.client)) { throw 'Inventory is only for the configured lab machines.' }
$os=Get-CimInstance Win32_OperatingSystem
$system=Get-CimInstance Win32_ComputerSystem
$disk=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$($env:SystemDrive)'"
[pscustomobject]@{
    Computer=$env:COMPUTERNAME; OperatingSystem=$os.Caption; Build=$os.BuildNumber
    DomainJoined=$system.PartOfDomain; LogicalCPU=$system.NumberOfLogicalProcessors
    MemoryGiB=[math]::Round($system.TotalPhysicalMemory/1GB,1)
    DiskGiB=[math]::Round($disk.Size/1GB,1); FreeGiB=[math]::Round($disk.FreeSpace/1GB,1)
}
