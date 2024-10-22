# Access Desk

**Merouane Lahmar** · Arabic, English and French

[العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md)

During my IT internship at the Municipality of Oujda, I worked on user support. I built Access Desk to practice a specific support ticket. An employee moves to IT, still has access to the old department’s files and can’t open the new folder.

I use a fictional town, Stadt Falkenbrück, with 50 accounts across six departments. The app runs offline. It compares the permissions I expect with the ones I record on a workstation.

![Access Desk showing the six departments and three computers in the lab](docs/preview.png)

## Reproduce the ticket

Open [index.html](index.html) locally in a browser. The page includes everything it needs. Keep the two [sample reports](docs/transfer) handy.

1. Choose **Plan a transfer**. Move `fb-bue001` from **Bürgerbüro** to **Informationstechnik** and apply the change.
2. Open **Access review** and load [after-transfer.csv](docs/transfer/after-transfer.csv). Two rows stand out. The account can still modify `FB-BUE` and has no access to `FB-IT`.
3. Load [after-recheck.csv](docs/transfer/after-recheck.csv). All seven checks for this account now match. The other 343 account and share combinations are still unchecked.

Both reports contain sample data. To repeat the exercise, use **Undo last** in **Employees**. Use **Export JSON** to keep a copy of the plan.

## Run the lab

The browser only changes the local plan. On Windows, double-click **Start Lab.cmd** or run these commands from the project folder.

```powershell
.\Invoke-Lab.ps1
.\tests\Run.ps1
```

The first command writes the app, roster, expected permissions and network settings to `build/`. The second checks the model offline. To reuse an exported plan, save it as `config/lab.local.json` and use the launcher.

I keep the domain controller, Windows workstation and Ubuntu client on an isolated virtual network. The [network diagram](docs/architecture.md), [VM setup](docs/deployment.md) and [workstation tests](docs/verification.md) cover that part of the project. The live VM checklist is still open.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
