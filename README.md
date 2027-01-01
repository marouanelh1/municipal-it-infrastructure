# Access Desk · Municipality of Oujda

**Merouane Lahmar** · Arabic, English and French

[العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md)

I built Access Desk as a proof of concept (PoC) for the Municipality of Oujda, Morocco. During my IT internship there, I worked on user support. I wanted to check both sides of a department transfer. Can the employee open the new team’s files? Can they still change files in the old folder?

Access Desk compares the planned permissions with a report from a workstation. You can run the public version offline using 50 test accounts across six departments, two CSV reports and the isolated domain `oujda.test`.

![Access Desk showing the six departments and three computers in the lab](docs/preview.png)

## Check a transfer

Open [index.html](index.html) locally in a browser. The page includes everything it needs. Keep the two [sample reports](docs/transfer) handy.

1. Choose **Plan a transfer**. Move `ojd-acc001` from **Reception** to **IT** and apply the change.
2. Open **Access review** and load [after-transfer.csv](docs/transfer/after-transfer.csv). Two rows stand out. The account can still modify `OJD-ACC` and has no access to `OJD-IT`.
3. Load [after-recheck.csv](docs/transfer/after-recheck.csv). All seven checks for this account now match. The other 343 account and share combinations are still unchecked.

To repeat the exercise, use **Undo last** in **Employees**. Use **Export JSON** to keep a copy of the plan.

## Run the proof of concept

The browser only changes the local plan. On Windows, double-click **Start Lab.cmd** or run these commands from the project folder.

```powershell
.\Invoke-Lab.ps1
.\tests\Run.ps1
```

The first command writes the app, roster, expected permissions and network settings to `build/`. The second checks the model offline. To reuse an exported plan, save it as `config/lab.local.json` and use the launcher.

To reproduce the network setup, use an isolated virtual network for the domain controller, Windows workstation and Ubuntu client. The [network diagram](docs/architecture.md), [VM setup](docs/deployment.md) and [workstation tests](docs/verification.md) cover that part of the project. The VM checklist is a blank record for your own tests.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
