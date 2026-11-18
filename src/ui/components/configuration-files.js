/** Bind file commands once, after the matrix installs its historical listeners. */
export function bindConfigurationFiles(app, browser = globalThis) {
  const $ = (id) => document.getElementById(id);
  // Separate v3 file handling: includes the original v2 team data for portability.
  let saveButton = $("save");
  if (saveButton) {
    saveButton.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        app.UTGFiles.save();
      },
      true,
    );
  }
  let exportButton = $("export");
  if (exportButton) {
    exportButton.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        app.UTGFiles.save(true);
      },
      true,
    );
  }
  let imp = $("import");
  if (imp) {
    imp.addEventListener(
      "change",
      async (e) => {
        e.stopImmediatePropagation();
        let file = e.target.files?.[0];
        if (!file) return;
        try {
          let obj = JSON.parse(await file.text());
          if (obj.format !== "utg-le-complete" && obj.format !== "gever-art-v3")
            throw Error("Unbekanntes Konfigurationsformat");
          app.UTGStorage.validateBundle(obj);
          if (
            !(await app.UTGDialogs.confirm(
              "Aktuelle Konfiguration durch die importierte Datei ersetzen? " +
                obj.v2?.teams?.length +
                " Teams · " +
                obj.v3.products.length +
                " Produkte · " +
                obj.v3.services.length +
                " LE-Services." +
                (app.UTGPending?.has()
                  ? " " +
                    app.UTGPending.count() +
                    " nicht gespeicherte Eingaben werden nur bei erfolgreichem Import verworfen."
                  : ""),
            ))
          ) {
            e.target.value = "";
            return;
          }
          const incoming = app.UTGFlowUX.prepareImport(obj);
          app.UTGStorage.restore(incoming);
          app.UTGFlowUX.afterImport();
          app.UTGFeedback?.beforeReload("Konfiguration importiert");
          browser.location.reload();
        } catch (err) {
          app.UTGFeedback?.failure("Import fehlgeschlagen: " + err.message, {
            scope: "import",
            local: false,
          });
          $("status").textContent = "Import fehlgeschlagen: " + err.message;
          browser.alert("Import fehlgeschlagen: " + err.message);
        } finally {
          e.target.value = "";
        }
      },
      true,
    );
  }
}
