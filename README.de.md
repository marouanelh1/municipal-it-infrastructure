# Access Desk · Stadt Oujda

**Merouane Lahmar** · Arabisch, Englisch und Französisch

[English](README.md) · [العربية](README.ar.md) · [Français](README.fr.md)

Ich habe Access Desk als Proof of Concept (PoC) für die Stadt Oujda in Marokko entwickelt. Während meines IT-Praktikums bei der Stadt unterstützte ich die Beschäftigten bei technischen Problemen. Bei einer Versetzung wollte ich zwei Dinge prüfen. Kann die Person auf die neuen Ordner zugreifen? Kann sie im alten Ordner weiterhin Dateien ändern?

Access Desk vergleicht die geplanten Rechte mit den am Arbeitsplatz ermittelten Zugriffsrechten. Die öffentliche Version läuft offline mit 50 Testkonten in sechs Abteilungen, zwei CSV-Berichten und der Testdomäne `oujda.test`.

![Ämter und Rechner im Testnetz](docs/preview.png)

## Den Fehler nachvollziehen

1. [index.html](index.html) lokal öffnen und **Deutsch** auswählen.
2. Unter **Versetzung planen** das Konto `ojd-acc001` vom **Empfang** in die **IT** versetzen und die Änderung übernehmen.
3. Unter **Zugriffsprüfung** die Datei [after-transfer.csv](docs/transfer/after-transfer.csv) laden. Das Konto darf noch in `OJD-ACC` schreiben. Auf `OJD-IT` fehlt der Zugriff.
4. [after-recheck.csv](docs/transfer/after-recheck.csv) laden. Jetzt stimmen alle sieben Prüfungen für dieses Konto mit dem Plan überein. 343 weitere Kombinationen bleiben ungeprüft.

Beide Dateien enthalten Beispieldaten. Unter **Personal** lässt sich die letzte Änderung zurücknehmen. **JSON exportieren** speichert eine Kopie des Plans.

## Im Testnetz

**Start Lab.cmd** erstellt den Plan unter Windows im Ordner `build`. Für einen eigenen Plan die exportierte Datei als `config/lab.local.json` speichern. Mit `.\tests\Run.ps1` lassen sich die Offline-Tests ausführen.

Die [Fallbeschreibung](docs/transfer.md) erklärt, wie ich die Ursache eingrenze. Die [Anleitung für die virtuellen Maschinen](docs/deployment.md) und die [Prüfliste](docs/verification.md) zeigen, wie sich die Tests im isolierten Netz wiederholen lassen.

[MIT-Lizenz](LICENSE) · [Lizenzhinweise](THIRD_PARTY_NOTICES.md)
