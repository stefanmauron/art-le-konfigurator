export function openContributions(
  app,
  browser,
  { team, activity, entry, seed, wasPresent, trigger, onSaved },
) {
  if (app.UTGPending?.has()) {
    app.UTGFeedback?.failure(
      "Bitte zuerst nicht gespeicherte Matrixänderungen übernehmen.",
    );
    return;
  }
  const data = app.UTGStorage.read("gever-art-v3-config");
  app.UTGModels.normalizeProviders(data);
  const teams =
    app.UTGStorage.read("gever-art-leistungsmatrix-v1")?.teams || [];
  const legacy = app.UTGModels.contributions(data, entry, teams);
  let items = legacy.map((c) => ({
    ...c,
    id: c.legacy ? "contribution-" + browser.crypto.randomUUID() : c.id,
  }));
  const dialog =
    app.UTGEdits?.createDialog?.() || document.createElement("dialog");
  dialog.id = "utg-contribution-dialog";
  dialog.className = "app-drawer";
  dialog.setAttribute("aria-labelledby", "utg-contribution-title");
  const form = document.createElement("form");
  form.className = "crud-form";
  const title = document.createElement("h2");
  title.id = "utg-contribution-title";
  title.textContent =
    "Leistungsbeiträge · " +
    activity +
    " · " +
    (teams.find((t) => t.id === team)?.name || team);
  const hint = document.createElement("p");
  hint.textContent =
    "Ein Beitrag je Einheit. Beschreibe, welchen Teil sie übernimmt. Fachliche, technische und betriebliche Zuständigkeiten gelten weiterhin für die gesamte Tätigkeit.";
  const rows = document.createElement("div");
  rows.id = "utg-contribution-rows";
  const error = document.createElement("p");
  error.setAttribute("role", "alert");
  error.className = "app-open-value";
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "Beitrag hinzufügen";
  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Beiträge übernehmen";
  save.className = "primary";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Abbrechen";
  cancel.onclick = () => dialog.close();
  const make = () => ({
    id: "contribution-" + browser.crypto.randomUUID(),
    unitType: "",
    unitId: "",
    description: "",
    embedding: "Noch zu klären",
    interaction: "Noch zu klären",
    service: "",
  });
  function draw() {
    rows.replaceChildren();
    items.forEach((item, index) => {
      const section = document.createElement("fieldset");
      section.dataset.contribution = item.id;
      const legend = document.createElement("legend");
      legend.textContent = "Beitrag " + (index + 1);
      section.append(legend);
      function field(label, tag, options, value, set) {
        const wrapper = document.createElement("label");
        wrapper.textContent = label;
        const control = document.createElement(tag);
        control.setAttribute("aria-label", label + " · Beitrag " + (index + 1));
        if (tag === "select")
          for (const [v, t] of options) {
            const o = document.createElement("option");
            o.value = v;
            o.textContent = t;
            control.append(o);
          }
        control.value = value;
        control.oninput = () => {
          set(control.value);
          error.textContent = "";
        };
        if (tag === "textarea") {
          control.rows = 3;
          control.required = true;
        }
        wrapper.append(control);
        section.append(wrapper);
        return control;
      }
      const units = [
        ["", "Bitte auswählen"],
        ...teams.map((t) => ["team:" + t.id, "Team · " + t.name]),
        ...(data.providerRecords || [])
          .filter((p) => p.kind !== "joint")
          .map((p) => ["provider:" + p.id, "LE · " + p.name]),
      ];
      if (item.unitType === "legacy")
        units.push([
          "legacy:" + item.unitId,
          "Bisheriger Sammelwert · " + item.unitId + " – bitte aufteilen",
        ]);
      field(
        "Ausführende Einheit",
        "select",
        units,
        item.unitType + ":" + item.unitId,
        (v) => {
          const split = v.indexOf(":");
          item.unitType = v.slice(0, split);
          item.unitId = v.slice(split + 1);
        },
      );
      field(
        "Beitrag / Arbeitsteilung",
        "textarea",
        [],
        item.description,
        (v) => (item.description = v),
      );
      for (const [key, label, list] of [
        ["embedding", "Einbindung", data.embeddings],
        ["interaction", "Zusammenarbeit", data.interactions],
      ])
        field(
          label,
          "select",
          [
            ...new Set([
              "Noch zu klären",
              ...(list || []),
              "Nicht erforderlich",
            ]),
          ].map((v) => [v, v]),
          item[key],
          (v) => (item[key] = v),
        );
      field(
        "LE-Service (optional)",
        "select",
        [
          ["", "Kein LE-Service"],
          ...(data.services || []).map((s) => [s.id, s.name]),
        ],
        item.service,
        (v) => (item.service = v),
      );
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "utg-contribution-remove";
      remove.title = "Beitrag entfernen";
      remove.setAttribute(
        "aria-label",
        "Beitrag entfernen · Beitrag " + (index + 1),
      );
      remove.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg>';
      remove.onclick = () => {
        items.splice(index, 1);
        draw();
      };
      section.append(remove);
      rows.append(section);
    });
  }
  add.onclick = () => {
    items.push(make());
    draw();
  };
  if (!items.length) items.push(make());
  draw();
  add.className = "utg-contribution-add";
  const actions = document.createElement("div");
  actions.className = "crud-actions utg-contribution-actions";
  actions.append(cancel, save);
  form.append(title, hint, rows, error, add, actions);
  dialog.append(form);
  document.body.append(dialog);
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const clean = items.map(
        ({
          id,
          unitType,
          unitId,
          description,
          embedding,
          interaction,
          service,
        }) => ({
          id,
          unitType,
          unitId,
          description: description.trim(),
          embedding,
          interaction,
          service,
        }),
      );
      app.UTGMatrix.saveField(
        team,
        activity,
        "contributions",
        clean,
        entry,
        seed,
        wasPresent,
      );
      app.UTGEdits?.closeSaved
        ? app.UTGEdits.closeSaved(dialog)
        : dialog.close();
      onSaved?.();
      browser.dispatchEvent(new browser.CustomEvent("utg:change-saved"));
    } catch (e) {
      error.textContent = e.message;
    }
  };
  if (entry.contributions) {
    const notRequired = document.createElement("button");
    notRequired.type = "button";
    notRequired.textContent = "Tätigkeit: nicht erforderlich";
    notRequired.onclick = () => {
      try {
        app.UTGMatrix.saveField(
          team,
          activity,
          "contributions",
          null,
          entry,
          seed,
          wasPresent,
        );
        app.UTGEdits?.closeSaved
          ? app.UTGEdits.closeSaved(dialog)
          : dialog.close();
        onSaved?.();
      } catch (e) {
        error.textContent = e.message;
      }
    };
    notRequired.className = "utg-contribution-not-required";
    actions.prepend(notRequired);
  }
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      trigger?.focus();
    },
    { once: true },
  );
  dialog.showModal();
}
