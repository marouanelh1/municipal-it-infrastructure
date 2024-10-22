# Versetzung vom Bürgerbüro in die IT

## Fehlermeldung

Nach der Versetzung kann ich im alten Ordner noch Dateien ändern. Der neue IT-Ordner fehlt.

## Soll und Ist vergleichen

Ich öffne [Access Desk](../index.html) lokal und wähle **Deutsch**. Falls ich vorher einen anderen Plan verwendet habe, sichere ich ihn über **JSON exportieren**. Unter **Anpassen → Original laden → Prüfen und übernehmen** stelle ich die 50 Testkonten wieder her.

Unter **Personal** wähle ich `fb-bue001`, dann **Versetzen → Informationstechnik → Änderung übernehmen**. Die Kennung bleibt gleich. Unter **Zugriffsprüfung** lade ich [after-transfer.csv](transfer/after-transfer.csv).

| Freigabe | Soll | Ist |
|---|---|---|
| FB-BUE | Kein Zugriff | Ändern |
| FB-IT | Ändern | Kein Zugriff |
| FB-Public | Lesen | Lesen |

## Ursache eingrenzen

1. Ich prüfe, ob das Konto zu `FB-G-IT` gehört und aus `FB-G-BUE` entfernt wurde.
2. Ich kontrolliere die verschachtelten Gruppen sowie die Freigabe- und NTFS-Rechte. Wenn der direkte Zugriff auf die neue Freigabe funktioniert, prüfe ich die Zuordnung von Laufwerk H im Anmeldeskript.
3. Nach einer vollständigen Abmeldung und erneuten Anmeldung teste ich beide Ordner. Eine offene Sitzung kann noch alte Rechte enthalten.

Die zweite Beispieldatei [after-recheck.csv](transfer/after-recheck.csv) zeigt sieben passende Ergebnisse für dieses Konto. Die übrigen 343 Kombinationen sind offen. Beide Berichte sind fiktiv. Für eigene Messungen verwende ich den [Windows-Client](verification.md).
