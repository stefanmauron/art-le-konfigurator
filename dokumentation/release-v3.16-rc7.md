# v3.16 RC7 – gezieltes Refactoring

Stand: 18.11.2026. RC7 führt die technische Überarbeitung der geprüften RC6 fort. Die fachlichen Regeln, Texte ausserhalb der Releaseangaben, Bedienabläufe und gespeicherten Nutzdaten bleiben erhalten. Die zusätzliche Erkennung von Platzhaltern wie «?» ist nicht Bestandteil dieses Releases.

[RC7 als einzelne Offline-HTML-Datei](https://github.com/stefanmauron/art-le-konfigurator/blob/a22bb84dc885b4b3a74d5927c12983bb949caab1/dist/UTG-LE_Operating_Model_v3.16_RC7.html) · [Build und Prüfaufrufe](../README.md#entwicklung-und-prüfung).

## Änderungen

| Bereich | Änderung | Wirkung für die Weiterentwicklung |
| --- | --- | --- |
| Prüfregeln | `src/domain/review-values.js` führt die bestehenden Regeln für erfasste und ungeklärte Werte zusammen. Die bisher unterschiedlichen Prüfkontexte bleiben ausdrücklich getrennt. | Anpassungen können gezielt geprüft werden, ohne unbeabsichtigt die Bedeutung einer anderen Kennzahl zu ändern. |
| Konfigurationsprüfung | `src/domain/configuration-review.js` berechnet Teamkennzahlen und sammelt Befunde ohne DOM-Zugriff. `integrated-quality.js` stellt die Ergebnisse dar. | Fachliche Berechnung und Darstellung lassen sich unabhängig prüfen. |
| Leistungsmatrix | `src/ui/components/matrix-rows.js` erzeugt die Matrixzeilen; `configuration-files.js` bindet Import, Export und Dateispeicherung. | Der Seitencontroller enthält weniger Darstellungs- und Dateilogik. Zeitpunkt, Reihenfolge und Fehlerverhalten der Listener bleiben erhalten. |
| Migrationen | `src/infrastructure/migrations/legacy-catalog.js` enthält die bisherigen historischen Tätigkeitskorrekturen und die Migrationspipeline. Der Aufbau erfolgt über die bestehende Initialisierung. | Das aktuelle Modell bleibt überschaubar; Provenienzprüfung, Kollisionserkennung, individuelle Texte und Migrationsreihenfolge bleiben erhalten. |
| Tests | Aktive Testtreiber wählen die Zielversion über `release.json`. Zusätzliche Prüfungen vergleichen die ausgelagerte Logik, Bedienabläufe und Darstellung direkt mit RC6. | Ein Versionswechsel lässt sich prüfen, ohne einzelne Kandidatenpfade von Hand nachzuführen. |

`models.js` sinkt von 749 auf 267 Zeilen, `matrix.js` von 816 auf 674 und `integrated-quality.js` von 256 auf 206. Die ausgelagerten Implementierungen bleiben Teil der App. Die Zeilenzahlen belegen die Trennung der Zuständigkeiten, keine automatische Qualitäts- oder Geschwindigkeitssteigerung.

## Arbeitsstände übernehmen

1. Den gewünschten Stand in RC6 als JSON exportieren.
2. RC7 öffnen und diese JSON-Datei importieren.
3. Den übernommenen Stand bei Bedarf mit RC7 erneut exportieren.

RC7 verwendet `utg-le-rc7:` statt `utg-le-rc6:`. Es liest oder überschreibt den gespeicherten RC6-Arbeitsstand nicht. Ein Import ersetzt den gesamten lokalen RC7-Arbeitsstand; es handelt sich weiterhin nicht um einen Teilimport oder Merge.

Konfigurationsformat `utg-le-complete`, Version 5, und Datenschema 3 bleiben gleich. Bestehende Version-4-Exporte bleiben importierbar. RC7 exportiert `UTG-LE_Konfiguration_v3.16_RC7.json` mit Releasekennzeichnung RC7. Format-5-Daten bleiben mit RC6 kompatibel; ältere Apps, die Version 5 ablehnen, werden durch dieses Refactoring nicht kompatibel.

## Abgrenzung

Offene Verantwortlichkeiten, ungeklärte Ausführungen und fehlende Vereinbarungen bleiben nach einem Import in der Fachprüfung sichtbar. Insbesondere gilt ein Rollenfeld mit «?» weiterhin als befüllt. Neue fachliche Prüfregeln benötigen eine eigene Festlegung und Abnahme.

Die Auslieferung bleibt eine einzelne HTML-Datei ohne Server, Installation oder externe Laufzeitressourcen. Quellcode und Prüftreiber für die eigenständige Auslieferung liegen im Repository.
