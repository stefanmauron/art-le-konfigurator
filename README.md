# ART-/LE-Konfigurator v3.16 RC7

Teams und Leistungserbringer halten Zuständigkeiten, Leistungsbeiträge und Regeln für den gemeinsamen Flow fest. Der Konfigurator läuft als einzelne HTML-Datei lokal im Browser.

**[Konfigurator RC7 herunterladen](https://github.com/stefanmauron/art-le-konfigurator/raw/refs/heads/main/dist/UTG-LE_Operating_Model_v3.16_RC7.html)** · [Datei auf GitHub](dist/UTG-LE_Operating_Model_v3.16_RC7.html)

Die HTML-Datei herunterladen und öffnen. Für die Nutzung sind weder Server noch Installation erforderlich. RC7 behält die Leistungsbeiträge mehrerer Einheiten je Tätigkeit und den JPEG-Export des Operating Models aus RC6 bei. Das Release überarbeitet gezielt die interne Prüf-, Matrix- und Dateilogik. [Releasehinweise RC7](dokumentation/release-v3.16-rc7.md)

## Einen vorhandenen Arbeitsstand übernehmen

1. In der bisherigen App den Arbeitsstand als JSON exportieren.
2. RC7 öffnen und die JSON-Datei über «Konfiguration importieren» übernehmen.
3. Den übernommenen Stand prüfen. Bei Bedarf mit RC7 erneut exportieren.

RC7 verwendet den eigenen lokalen Speichernamensraum `utg-le-rc7:`. Der Import unterstützt die Exportformate 4 und 5 und ersetzt den gesamten lokalen RC7-Arbeitsstand. Falls in RC7 bereits ein Arbeitsstand besteht, diesen zuerst exportieren. Die importierte Datei und der getrennte Speicher der vorherigen App bleiben erhalten.

## Zwei Arbeitsstände zusammenführen

**[Zusammenführungswerkzeug v1.2.0 herunterladen](https://github.com/stefanmauron/art-le-konfigurator/raw/refs/heads/main/dist/UTG-LE_Konfiguration_zusammenfuehren_v1.2.0.html)** · [Bedienung und Regeln](merge-tool/README.md)

Das Werkzeug führt zwei JSON-Exporte ab v3.16 RC3 zusammen, einschliesslich RC6 und RC7 mit Mehrfachbeiträgen. Bei unterschiedlichen Inhalten entscheidet die nutzende Person, welchen Stand sie übernimmt. Der Download der Importdatei wird erst nach ausdrücklicher Bestätigung erkannter Inhaltsrückgänge freigegeben.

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

Der Runner nutzt bei Bedarf einen lokalen Testserver auf `127.0.0.1:8773` und legt die Ergebnisse unter `.test-output/all-rc7/` ab. Die Vergleichs-HTML-Dateien unter `tests/fixtures/reference/` dienen den automatisierten Regressionen. Die aktuellen Download-Dateien stehen unter `dist/`.
