# Verifying the Oujda proof of concept

I use the browser to plan rights and the Windows client to measure them. The [transfer example](transfer.md) includes two CSV files for repeating the comparison offline.

## Offline checks

From the repository root, run `./tests/Run.ps1`. The suite checks parsing, defaults, input rejection, preview safety, deterministic export, join/move/leave and an in-memory AD test double. The included sample configuration is the regression fixture. Use a separate `*.local.json` for personal variants.

For UI tests with Chrome and Node.js installed, install Playwright locally with `npm install --no-save --ignore-scripts playwright@1.56.1` then run `node tests/browser.cjs`. For Bash checks, first generate the default plan, then run `bash -n linux/client.sh` and `bash tests/linux.sh`. The Linux test uses fake commands, never a live realm. CI runs only offline checks.

## Troubleshooting

| Ticket | Investigate | Resolve and verify |
|---|---|---|
| H drive missing, P still works | Check the account, group membership, AD logon script and `net use`. Test the UNC directly. | Compare the desired change history, reconcile Directory and Shares, sign out, then verify both mappings. |
| Former team drive remains after transfer | Check current logon time and direct group membership. Distinguish the existing session from a new login. | Close the old session, log in again and verify the old share denies access. |
| PC01 cannot find the domain | Check `ipconfig /all`, the DNS suffix and DC address. | Remove competing virtual DHCP in the test network. Renew the lease and resolve the DC again. |
| Ubuntu cannot discover the realm | Check the client's static address, configured resolver, date and DNS records. | Match the exported plan and run the Linux check again before joining. |
| Screen remains unlocked | Check workstation OU, GPO link and `gpresult /r /scope computer` as administrator. | Apply policy on PC01, restart, observe the configured inactivity interval. |
| Unexpected access to another department | Check the correct test identity, SMB share grants, NTFS and nested groups. | Stop the demo if permissions differ. Revert to a clean snapshot and retest. Never grant broad access to silence a ticket. |

## Example reply in German

> Guten Tag, ich prüfe zuerst, ob nur Ihr Laufwerk fehlt oder ob auch andere Personen betroffen sind. Bitte speichern Sie Ihre Arbeit. Nach der Änderung melden Sie sich einmal vollständig ab und wieder an. Können Sie jetzt auf die Unterlagen Ihres neuen Amtes zugreifen?

## VM acceptance record template

Copy this table to an ignored evidence file and enter the actual machine, date, expected and observed behavior, plus a redacted screenshot for each step. Leave untested cases open.

| Check | Expected | Observed |
|---|---|---|
| Lease and DNS | PC01 gets a pool address, DC resolves to .10 | Pending |
| Staged identities | All 50 initially disabled | Pending |
| Activated user | H writable, P readable, RH inaccessible for a ACC employee | Pending |
| Move ACC to IT | New login loses ACC access and gains IT access | Pending |
| Offboard | Disabled, no lab memberships, new sign-in rejected | Pending |
| Linux | DNS discovery, domain join and assigned SMB share visible | Pending |
| Workstation policy | PC locks after 600 seconds | Pending |

## Compare a workstation report

Open **Access review** in the HTML app. Download the template and keep only rows you have checked. The CSV header is `Id,Share,Observed`. One row might read `ojd-acc001,OJD-IT,None`. Use the same plan and sign-in session for all checks in a file. Each pair of account and share must be unique.

In the isolated Windows client VM, use the same plan as the dashboard and run the following command as the assigned user after signing in again.

```powershell
.\tools\Test-Client.ps1 -ConfigPath .\config\lab.json -ProbeWrite -ReportPath .\observed.local.csv
```

Use a fresh filename for each run. The probe tries to list a directory and, where permitted, create a temporary file with deletion on close. The report uses `None` for denied listing, `Read` for listing without a successful write probe and `Modify` for a successful probe. This is a practical test of these operations only. The report is written before the script raises a mismatch. A network or DNS failure stops the check.

Import that CSV to compare observations with the current plan. Excess rights appear first. Missing rights follow. Unchecked pairs do not count as matches. Select an account to see its assignment. **Export differences** saves just the discrepancies. Editing the plan recalculates the comparison using the same observations. Clear the report before a fresh test. The browser does not persist reports across reloads.

## Replace the sample roster

In **Customize**, download a roster with the columns `Id,Department`. Each ID must begin with the configured lowercase prefix and hyphen, followed by a letter and 1–13 more lowercase letters or digits. Use the configured department codes. Replacing the roster resets generated counts to zero and records a join for each row. Back up the current plan first. Keep at least one account. Export a JSON copy for use with PowerShell. Use this workflow for a new plan. Removing IDs from a plan does not disable deployed accounts.
