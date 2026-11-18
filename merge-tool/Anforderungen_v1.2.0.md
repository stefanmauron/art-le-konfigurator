# Bestätigte Anforderungen · v1.2.0

Die folgenden Entscheidungen wurden vor der Umsetzung im Chat bestätigt: Refactoring mit Korrekturen und Verlusthinweisen; Folgen entfallener oder geleerter Inhalte anzeigen und ausdrücklich bestätigen lassen; Teams weiterhin vollständig aus A oder B übernehmen; höchste geprüfte App-Version der Quellen ausweisen; den Zeitpunkt der Zusammenführung verwenden und beide Quellzeitpunkte im Bericht erhalten. Eine vollständig erhaltene Umstellung von Einzelzuordnungen auf Leistungsbeiträge gilt nicht als Verlust.

## Auswahl und Bestätigung

Ein Team bleibt eine Einheit aus Matrix, Kriterien, Rollen und Vereinbarungen. Es gibt keinen automatischen Abgleich einzelner Teamfelder und keinen besonderen Team-Update-Modus. Ein fehlendes eigenständiges Objekt wird aus der anderen Quelle ergänzt. Innerhalb einer ausdrücklich gewählten Teamfassung können dagegen Inhalte der verworfenen Fassung entfallen.

Entfallene Matrizen, Tätigkeiten, Beiträge, Kriterien und Produktzuordnungen sowie geleerte Angaben werden vor dem Download angezeigt. Auch der Wechsel von einer ausgefüllten Angabe zu einem bekannten offenen Wert wie «Noch zu klären» verlangt eine Bestätigung. Beliebige andere Textänderungen werden als Unterschiede angezeigt; ihre fachliche Qualität kann das Werkzeug nicht beurteilen. Technische IDs, Zeitstempel und bestehende Bestätigungssignaturen werden nicht als fachlicher Verlust bewertet.

Jede betroffene Auswahl verlangt eine eigene Bestätigung. Teilbestätigungen reichen nicht. Änderungen an Quellen oder Entscheidungen verwerfen die Bestätigungen; ein Widerruf sperrt den JSON-Download wieder. Der Bericht dokumentiert Auswahl, Folgen und Bestätigungszeitpunkt. Diese Bestätigung anerkennt die Übernahmefolgen und ersetzt keine fachliche Freigabe.

## Metadaten und Auslieferung

Bekannte Exportformate bleiben Voraussetzung. Die höchste geprüfte Quellversion aus RC3 bis RC7 bestimmt die App-Kennzeichnung; Format 5 benötigt mindestens RC6. Eine alleinige unbekannte Versionskennzeichnung begründet keine geprüfte Zielversion und sperrt die Ausgabe. Der Zusammenführungszeitpunkt wird je Entscheidungsstand erzeugt und für JSON und Bericht gemeinsam verwendet. Die ursprünglichen Exportzeitpunkte bleiben im Bericht sichtbar.

Auslieferung als einzelne offline nutzbare HTML-Datei. Die Eingaben und v1.1.0 bleiben unverändert. Kein Speichern der Konfigurationen in localStorage. Ungeklärte Konflikte, ungültige Referenzen oder fehlende Verlustbestätigungen sperren den JSON-Download. Ein Bericht darf auch einen gesperrten Zwischenstand dokumentieren.

## Abnahme

Alle acht A/B-Kombinationen der drei konfigurierten Teams mit den beiden realen Quellen prüfen; Bestätigungen einschliesslich Widerruf und Quellenwechsel testen; erhaltene Beitragsmigration ohne Fehlalarm prüfen; Rollen und Kriterien mit Inhaltsrückgang in RC7 importieren; gemeinsame Serviceverwendungen in Beiträgen anzeigen; echte JSON-Downloads und wiederholte RC7-Import-/Exportzyklen ausführen. Desktop, Mobilbreite und Tastaturbedienung gehören zur Browserprüfung.
