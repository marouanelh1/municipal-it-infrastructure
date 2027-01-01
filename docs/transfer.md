# Stadt Oujda · Versetzung vom Empfang in die IT

## Fehlermeldung

Nach der Versetzung kann ich im alten Ordner noch Dateien ändern. Der neue IT-Ordner fehlt.

## Soll und Ist vergleichen

Ich öffne [Access Desk](../index.html) lokal und wähle **Deutsch**. Falls ich vorher einen anderen Plan verwendet habe, sichere ich ihn über **JSON exportieren**. Unter **Anpassen → Original laden → Prüfen und übernehmen** stelle ich die 50 Testkonten wieder her.

Unter **Personal** wähle ich `ojd-acc001`, dann **Versetzen → IT → Änderung übernehmen**. Die Kennung bleibt gleich. Unter **Zugriffsprüfung** lade ich [after-transfer.csv](transfer/after-transfer.csv).

| Freigabe | Soll | Ist |
|---|---|---|
| OJD-ACC | Kein Zugriff | Ändern |
| OJD-IT | Ändern | Kein Zugriff |
| OJD-Public | Lesen | Lesen |

## Ursache eingrenzen

1. Ich prüfe, ob das Konto zu `OJD-G-IT` gehört und aus `OJD-G-ACC` entfernt wurde.
2. Ich kontrolliere die verschachtelten Gruppen sowie die Freigabe- und NTFS-Rechte. Wenn der direkte Zugriff auf die neue Freigabe funktioniert, prüfe ich die Zuordnung von Laufwerk H im Anmeldeskript.
3. Nach einer vollständigen Abmeldung und erneuten Anmeldung teste ich beide Ordner. Eine offene Sitzung kann noch alte Rechte enthalten.

Die zweite Beispieldatei [after-recheck.csv](transfer/after-recheck.csv) zeigt sieben passende Ergebnisse für dieses Konto. Die übrigen 343 Kombinationen sind offen. Für eigene Messungen verwende ich den [Windows-Client](verification.md).
