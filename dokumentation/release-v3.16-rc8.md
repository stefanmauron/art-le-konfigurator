# UTG-LE v3.16 RC8 · Mission und Ziele pro Team

In **Teams und Produkte verwalten → Bearbeiten** kann jedes Team eine mehrzeilige Mission und mehrere Freitextziele erfassen. Ziele sind einzeln bearbeitbar, entfernbar und per Tastatur umsortierbar. Die Angaben sind freiwillig. Ausgefüllte Missionen und Ziele lassen sich in der Teamliste aufklappen.

## Arbeitsstand übernehmen

1. In RC7 den Arbeitsstand als JSON exportieren.
2. Die [Offline-App RC8](../dist/UTG-LE_Operating_Model_v3.16_RC8.html) öffnen und die Datei importieren.

RC8 speichert lokal im Namensraum `utg-le-rc8:`. Der Import ersetzt den aktuellen RC8-Arbeitsstand. Das JSON-Format bleibt bei Version 5 und enthält optional `mission` und die geordnete Liste `goals` je Team. Das [Zusammenführungswerkzeug v1.3.0](../dist/UTG-LE_Konfiguration_zusammenfuehren_v1.3.0.html) übernimmt die Teammission und die Reihenfolge der Ziele aus der gewählten Teamfassung.

## Prüfung

`npm test` prüft die Basisregressionen und die Reproduzierbarkeit des Builds. `npm run test:team-profile` prüft mit einem synthetischen RC7-Export das Anlegen und Bearbeiten, die aufklappbare Anzeige, das Sortieren, den JSON-Rundlauf und die Zurückweisung falscher Datentypen. Der Rundlauf prüft Zielreihenfolge, Sonderzeichen und den Erhalt importierter Zeilenenden. Der Download wird aus dem Quellcode dieses Repositories erzeugt. Seine Prüfsumme steht im [Buildmanifest](../dist/build-manifest.json).
