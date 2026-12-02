# Testeingaben für den ART-/LE-Konfigurator

Diese Dateien sind aktive Testabhängigkeiten der aktuellen Version, keine zusätzlich auszuliefernden Apps.

| Datei | Verwendung |
|---|---|
| `reference/UTG-LE_Operating_Model_v3.16_RC2.html` und `reference/manifest.json` | Eine einzige unveränderte Vergleichsreferenz mit gesicherter Prüfsumme für Fach-, Browser-, Import-/Export- und Leistungsprüfungen. Die vom Nutzer gelöschte Kopie im Hauptverzeichnis ist nicht erforderlich. |
| `reference/UTG-LE_Operating_Model_v3.16_RC5.html` | Unveränderte Vergleichsreferenz für die erwartete Ablehnung von Exportformat 5 in RC5. |
| `reference/UTG-LE_Operating_Model_v3.16_RC6.html` | Unveränderte Referenz für den visuellen RC7-Vergleich bei zwei Fensterbreiten. |
| `import-compatibility.json` und zugehörige Provenienz | Bytegleich übernommene Importkonfiguration für Kompatibilität und reproduzierbare Lastdaten. |
| `migration-criteria.json` | Aus den früheren Kriterienmodellen abgeleitete Datensätze, ein Teamprofil und eine historische Signatur als unabhängige Regressionseingaben. Herkunfts-Commit und Quellprüfsummen sind eingebettet. Alte HTML-Anwendungen werden dafür nicht geladen. |

**Herkunft von `team-profile-rc7.json`** Die veröffentlichte RC7-App aus Commit `a22bb84` importierte zwei synthetische Teams und zwei Produkte aus `tests/helpers/generate-load-config.cjs` und exportierte sie als JSON im Format 5. Der RC8-Profiltest importiert diese Datei über die normale Dateiauswahl.

Die Daten sind synthetisch. Die Referenzdatei und die Herkunft bestehender Fixtures dürfen nicht durch neu generierte aktuelle Daten ersetzt werden, nur um einen Test grün zu machen. Die früheren 18 Flow-Gruppen und 68 Randfälle bleiben mit diesen Eingaben erhalten.
