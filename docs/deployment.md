# Reproduce the Oujda proof of concept

## 1. Offline mode on a Windows PC

Double-click **Start Lab.cmd** from the project folder. This runs the PowerShell plan and opens the generated file in your default browser. Alternatively, open **index.html** directly to use the included model without running any scripts. Both options work offline.

In a PowerShell terminal opened in this folder, the equivalent default commands are

```powershell
.\Invoke-Lab.ps1 -Task Plan
Start-Process .\build\index.html
.\tests\Run.ps1
```

Choose **Plan a transfer**. Pick the IT department and apply the move. Under **Access matrix**, look up `ojd-acc001`. The old ACC share should be unavailable and the IT share writable.

### Preserve a custom setup

Use **Customize** to update the visible fields or use its separate advanced JSON editor to replace the entire model. Apply the edit before choosing **Export JSON**. Save the export as `config/lab.local.json` in the project folder. The launcher prefers that file. Renaming it restores the original defaults. To use the same plan from the command line, pass `-ConfigPath .\config\lab.local.json` explicitly. Use synthetic identities only. The browser remembers applied changes when local storage is available. Export JSON to move between browsers. To return to the embedded plan, open Customize, select Restore original and validate the replacement.

A configuration includes an organization name, infrastructure settings, departments and an ordered changes array. The workstation, server and Linux host need distinct names, the domain must end in .test, and the private /24 network must keep both static addresses outside the DHCP pool. Use 2–20 department codes of 2–6 uppercase alphanumeric characters starting with a letter, each with 0–99 base employees and at least one account across the plan. Set these before deploying. For subsequent transfers, change only the event history. Example entries for the default configuration follow.

```json
"changes": [
  {"action":"join", "id":"ojd-demo01", "department":"ACC"},
  {"action":"move", "id":"ojd-acc001", "department":"IT"},
  {"action":"leave", "id":"ojd-rh001"}
]
```

Keep IDs stable and append changes. Removing rows from the model does not remove live accounts. An event list describes the desired final state. Apply one event at a time to demonstrate each transition. Export separate files for each stage if desired.

## 2. Optional VM deployment

These instructions are for a disposable test network. The offline app needs none of these VMs. The public configuration uses test accounts and a private network. Keep it separate from production systems. The automated tests use simulated directory and client commands. Validate the scripts inside the isolated VMs before relying on the results. Use the checklist in [verification.md](verification.md) to record actual outcomes.

Use a desktop hypervisor such as VMware Workstation or VirtualBox. Prepare licensed guest installation media, install updates and Linux packages before isolating the guests, and take snapshots. The following resources are suggested for this lab.

| Guest | Suggested RAM | OS | Network |
|---|---|---|---|
| DC01 | 4 GB | Windows Server 2022 or 2025, Desktop Experience | 192.168.56.10/24 |
| PC01 | 6 GB | Windows 11 Pro | DHCP |
| linux01 | 2 GB | Ubuntu Server | 192.168.56.20/24 |

Use a single **internal** virtual switch or LAN segment shared only by these VMs. Disable hypervisor DHCP, NAT and bridging on this segment. Do not connect it to your home LAN. Use no gateway. Set DC01 and linux01 to their static addresses and DNS server 192.168.56.10. Match clocks across the guests. Copy the project to the guests by local media. This configuration deliberately combines the DC, DNS, DHCP and file services in one VM.

### Prepare DC01

In the server VM, set the hostname to DC01 and reboot. In Server Manager install Active Directory Domain Services, DNS, DHCP, Group Policy Management and their management tools. Promote DC01 to a **new forest** named `oujda.test`. Set a lab-only directory recovery password through the wizard. Restart, sign in as the lab domain administrator, complete DHCP post-installation configuration and leave the scope list empty. Verify DNS, SYSVOL and NETLOGON are available. Take a clean snapshot.

Open **Windows PowerShell 5.1 as administrator inside DC01**, change to the project folder and run the following. These commands use the default configuration. If you have customized it, use the same configuration file for every command and update the host and domain settings first.

```powershell
$lab = @{ ConfigPath = '.\config\lab.json' }
.\Invoke-Lab.ps1 @lab -Task Plan
.\Invoke-Lab.ps1 @lab -Task All
$apply = @{ Apply = $true; IsolatedLab = $true; ConfirmDomain = 'oujda.test' }
.\Invoke-Lab.ps1 @lab @apply -Task All
.\Invoke-Lab.ps1 @lab -Task Audit
.\Invoke-Lab.ps1 @lab @apply -Task Activate -EmployeeId ojd-acc001
```

The second command previews the task name and scope. The first All with explicit apply creates OUs and groups, stages disabled users, sets up Linux DNS and the DHCP scope, provisions SMB and NTFS access, generates logon scripts and links a workstation lock policy. Activate prompts for a unique initial password and requires a change at first login. Use individual tasks Directory, Network, Shares or Policy to narrow a rerun. Check `build/operations.log` for completed stages. Actions are sequential and do not roll back automatically. Revert snapshots if provisioning fails or the base topology changes.

### Join PC01 and verify

1. In PC01, verify `ipconfig /all` shows a lease from .100 through .199 and the DC as DNS. Resolve `DC01.oujda.test`.
2. Name the Windows 11 Pro guest PC01. Join the lab domain through System Properties with a lab join account. Restart.
3. On DC01 in Active Directory Users and Computers, move **PC01** into **OJD-Lab → Workstations**. Restart PC01 to apply the computer policy.
4. Sign in as `ojd-acc001@oujda.test` and change the temporary password. Sign out and sign in again. H and P are dedicated to this lab. From the project folder run the client commands below.

```powershell
.\tools\Get-Inventory.ps1
.\tools\Test-Client.ps1
.\tools\Test-Client.ps1 -ProbeWrite
```

The optional write probe uses a random temporary filename and requests deletion on close. It checks read access to each share and attempts a temporary write only where listing succeeded. A missing server or share is an error. For a transfer, save an updated configuration, run Directory with explicit apply on DC01, run Audit, and use the same configuration on PC01. Sign out fully before the next test. After a departure, verify the disabled account and denied new sign-in on the DC and client.

### Ubuntu integration

Before isolating the guest, install the packages from Ubuntu's package manager.

```bash
sudo apt install realmd sssd-ad sssd-tools adcli libnss-sss libpam-sss samba-common-bin smbclient krb5-user
```

Set the host name to linux01, the static address to .20 and DNS to .10 as above. Copy the generated `build/lab.env` and `linux/client.sh` to this guest, keeping the folder structure. In the directory containing both folders, use the following commands. Replace `lab-join-user` with a delegated domain join account. The join changes the Ubuntu VM and registers its computer object. The final check uses an activated employee before transfer.

```bash
bash linux/client.sh check build/lab.env
bash linux/client.sh join build/lab.env oujda.test lab-join-user
bash linux/client.sh verify build/lab.env ojd-acc001 ACC
```

Use interactive prompts for credentials. Keep passwords outside all files. Confirm DNS and time synchronization first if discovery fails. The Linux client uses domain membership for identity lookup and an explicit SMB sign-in for the share check. Record the observed results in your private evidence copy.
