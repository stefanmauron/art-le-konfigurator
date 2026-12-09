# ART-/LE-Konfigurator v3.16 RC8

Teams und Leistungserbringer halten Zuständigkeiten, Leistungsbeiträge und Regeln für den gemeinsamen Flow fest. Der Konfigurator läuft als einzelne HTML-Datei lokal im Browser.

**[Konfigurator RC8 herunterladen](https://github.com/stefanmauron/art-le-konfigurator/raw/refs/heads/main/dist/UTG-LE_Operating_Model_v3.16_RC8.html)** · [Datei auf GitHub](dist/UTG-LE_Operating_Model_v3.16_RC8.html)

Die HTML-Datei herunterladen und öffnen. Für die Nutzung sind weder Server noch Installation erforderlich. Im Teamdialog lassen sich die Mission und mehrere einzeln bearbeitbare Ziele erfassen. Die Ziele können umsortiert werden. In der Teamliste sind ausgefüllte Angaben aufklappbar. Der JSON-Austausch enthält Mission, Ziele und deren Reihenfolge. [Releasehinweise RC8](dokumentation/release-v3.16-rc8.md)

## Einen vorhandenen Arbeitsstand übernehmen

1. In der bisherigen App den Arbeitsstand als JSON exportieren.
2. RC8 öffnen und die JSON-Datei über «Konfiguration importieren» übernehmen.
3. Den übernommenen Stand prüfen. Bei Bedarf mit RC8 erneut exportieren.

RC8 verwendet den eigenen lokalen Speichernamensraum `utg-le-rc8:`. Der Import unterstützt die Exportformate 4 und 5 und ersetzt den gesamten lokalen RC8-Arbeitsstand. Falls in RC8 bereits ein Arbeitsstand besteht, diesen zuerst exportieren. Die importierte Datei und der getrennte Speicher der vorherigen App bleiben erhalten.

## Zwei Arbeitsstände zusammenführen

**[Zusammenführungswerkzeug v1.3.0 herunterladen](https://github.com/stefanmauron/art-le-konfigurator/raw/refs/heads/main/dist/UTG-LE_Konfiguration_zusammenfuehren_v1.3.0.html)** · [Bedienung und Regeln](merge-tool/README.md)

Das Werkzeug führt zwei kompatible JSON-Exporte von v3.16 RC3 bis RC8 zusammen. Es übernimmt Mehrfachbeiträge sowie Mission und Zielreihenfolge des gewählten Teamstands. Unterschiede verlangen eine Auswahl. Wenn dadurch Inhalte entfallen, wird die Importdatei erst nach ausdrücklicher Bestätigung zum Download freigegeben. [Archivierte v1.2.0](dist/UTG-LE_Konfiguration_zusammenfuehren_v1.2.0.html)

## Entwicklung und Prüfung

Voraussetzung ist Node.js ab Version 22. Im Repository-Hauptverzeichnis ausführen.

```sh
npm ci
npm run build
npm run build:merge
npm test
npm run lint
```

`release.json` führt Version, Exportdateiname und Speichernamensraum. `dist/build-manifest.json` und `merge-tool/build-manifest.json` enthalten die Prüfsummen der erzeugten HTML-Dateien.

Für die mitgelieferten Browserprüfungen werden Chrome und ein lokal verfügbares Playwright-Modul benötigt. Wenn Playwright ausserhalb dieses Repos installiert ist, `PLAYWRIGHT_MODULE` auf dessen Pfad setzen. Alternativ kann es im Repo für die lokale Prüfung mit `npm install --no-save --package-lock=false playwright` installiert werden.

```sh
npm run test:all
```

Der Runner nutzt bei Bedarf einen lokalen Testserver auf `127.0.0.1:8773` und legt die Ergebnisse unter `.test-output/all-rc8/` ab. Die Vergleichs-HTML-Dateien unter `tests/fixtures/reference/` dienen den automatisierten Regressionen. Die aktuellen Download-Dateien stehen unter `dist/`.
