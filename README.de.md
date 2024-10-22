# Access Desk

**Merouane Lahmar** · Arabisch, Englisch und Französisch

[English](README.md) · [العربية](README.ar.md) · [Français](README.fr.md)

Während meines IT-Praktikums bei der Gemeinde Oujda habe ich Beschäftigte bei technischen Problemen unterstützt. Mit Access Desk übe ich einen typischen Fall aus dem Support. Nach einem Wechsel in die IT kann jemand noch im alten Ordner schreiben, aber der neue Ordner fehlt.

Für mein Beispiel habe ich 50 fiktive Konten auf sechs Ämter der Stadt Falkenbrück verteilt. Die Anwendung läuft lokal im Browser.

![Ämter und Rechner im Testnetz](docs/preview.png)

## Den Fehler nachvollziehen

1. [index.html](index.html) lokal öffnen und **Deutsch** auswählen.
2. Unter **Versetzung planen** das Konto `fb-bue001` vom Bürgerbüro zur **Informationstechnik** versetzen und die Änderung übernehmen.
3. Unter **Zugriffsprüfung** die Datei [after-transfer.csv](docs/transfer/after-transfer.csv) laden. Das Konto darf noch in `FB-BUE` schreiben. Auf `FB-IT` fehlt der Zugriff.
4. [after-recheck.csv](docs/transfer/after-recheck.csv) laden. Jetzt stimmen alle sieben Prüfungen für dieses Konto mit dem Plan überein. 343 weitere Kombinationen bleiben ungeprüft.

Beide Dateien enthalten Beispieldaten. Unter **Personal** lässt sich die letzte Änderung zurücknehmen. **JSON exportieren** speichert eine Kopie des Plans.

## Im Testnetz

**Start Lab.cmd** erstellt den Plan unter Windows im Ordner `build`. Für einen eigenen Plan die exportierte Datei als `config/lab.local.json` speichern. Mit `.\tests\Run.ps1` lassen sich die Offline-Tests ausführen.

Die [Fallbeschreibung](docs/transfer.md) erklärt, wie ich die Ursache eingrenze. Die [Anleitung für die virtuellen Maschinen](docs/deployment.md) und die [Prüfliste](docs/verification.md) beschreiben die noch ausstehenden Tests im isolierten Netz.

[MIT-Lizenz](LICENSE) · [Lizenzhinweise](THIRD_PARTY_NOTICES.md)
