# UTG-LE-Konfigurationen zusammenführen · v1.3.0

Die [HTML-Datei v1.3.0](../dist/UTG-LE_Konfiguration_zusammenfuehren_v1.3.0.html) lokal im Browser öffnen. Sie benötigt keine Installation und keine Internetverbindung. Konfigurationsdaten werden weder übertragen noch in localStorage gespeichert.

## Bedienung

1. Bestehenden Export als Datei A und den zweiten Stand als Datei B auswählen.
2. Unterschiede prüfen und A, B oder – wo angeboten – «Beide behalten» wählen. Ein Team wird vollständig mit Mission, geordneten Zielen, Matrix, Kriterien, Rollen und Vereinbarungen übernommen.
3. Hinweise auf entfallene oder geleerte Inhalte prüfen und die Folgen der jeweiligen Auswahl ausdrücklich bestätigen. Bis alle Konflikte und Bestätigungen erledigt sind, bleibt der JSON-Download gesperrt.
4. Gemeinsame Importdatei und Zusammenführungsbericht herunterladen.
5. Vor dem Import den aktuellen Konfiguratorstand exportieren. Die Importfunktion ersetzt diesen Stand durch das zusammengeführte Ergebnis.

Änderungen an Quellen oder Entscheidungen verwerfen bisherige Verlustbestätigungen. Der Bericht enthält Quellprüfsummen, Originalzeitpunkte, Entscheidungen, Umbenennungen und bestätigte Inhaltsrückgänge. Ein Bericht kann auch einen noch gesperrten Zwischenstand dokumentieren; dafür steht `ready` auf `false`.

## Regeln und Grenzen

Identische Objekte werden einmal übernommen. Fehlende eigenständige Objekte werden ergänzt. Innerhalb einer gewählten Teamfassung werden keine Felder aus der anderen Fassung automatisch zurückgeholt. Eine vollständig erhaltene Umstellung auf Leistungsbeiträge gilt nicht als Verlust. Beliebige Textänderungen können fachlich relevant sein und sind zusätzlich in den Unterschieden zu prüfen.

Gleiche IDs mit unterschiedlichen Inhalten verlangen eine Entscheidung. Bei «Beide behalten» erhält B eine neue ID; strukturierte Referenzen werden angepasst, Freitext nicht. Namenskonflikte verlangen eindeutige Namen. Ein Produkt darf nur ein verantwortliches Team haben. Globale Policies und Kriterien benötigen bei Widersprüchen ebenfalls eine ausdrückliche Auswahl. Historische Organisationsarchive schränken «Beide behalten» ein, wenn ihre Identitätsbezüge nicht sicher angepasst werden können.

Unterstützt werden `utg-le-complete`, Exportversion 4 oder 5, Daten-Schema 3, `seven-states-v1` und Flow-Kriterienversion 1. Unbekannte Felder, Schemas und gebrochene Verweise sperren den Download. Legacy-Produktmatrizen und nicht leere Legacy-Team-Assignments werden abgelehnt. Pro Datei gelten 30 MB. Die höchste geprüfte Quellversion RC3 bis RC8 bestimmt die App-Kennzeichnung; Format 5 benötigt mindestens RC6, Teamprofile benötigen RC8. JSON und Bericht verwenden denselben neuen Zusammenführungszeitpunkt. Bestehende Bestätigungssignaturen werden erhalten und nicht als neue fachliche Bestätigung berechnet.

[Bestätigte Anforderungen](Anforderungen_v1.2.0.md).

## Entwicklung und Prüfung

Im übergeordneten Konfiguratorverzeichnis:

```sh
npm run build:merge
npm run lint
npm run test:merge
```

Die Releaseangaben stammen aus `merge-tool/release.json`. Der Build erzeugt eine einzelne HTML-Datei und eine SHA-256-Prüfsumme in `build-manifest.json`. Die Module unter `src/` trennen Schema, Referenzen, Unterschiede, Verlustbewertung, Metadaten, Bericht und Oberfläche. Die Validatoren stammen aus dem Konfigurator.

Der Testlauf baut das Werkzeug und prüft es mit synthetischen Eingaben. Die Browserprüfungen verwenden isolierte Chrome-Kontexte, einen kurzlebigen lokalen Testserver und den aktuellen RC8-Konfigurator. Playwright wird aus dem lokalen Modul oder über `PLAYWRIGHT_MODULE` geladen.

Die [synthetischen Laptop-Exporte](tests/fixtures/Laptop-1.json) und [zweite Testdatei](tests/fixtures/Laptop-2.json) bleiben verfügbar.

[Archivierte HTML-Datei v1.2.0](../dist/UTG-LE_Konfiguration_zusammenfuehren_v1.2.0.html).
