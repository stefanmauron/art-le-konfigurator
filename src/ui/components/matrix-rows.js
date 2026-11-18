/** Render legacy and contribution base rows without reading or writing application state. */
export function renderMatrixRows({
  models,
  d,
  A,
  c,
  proposedEntry,
  old,
  esc,
  options,
  orgOptions,
  dimensionOptions,
}) {
  return A.map(([phase, name], i) => {
    let e = c.entries[name] || proposedEntry(name, old());
    const effective = models.effective(d, {
      ...e,
      embedding: "",
      interaction: "",
    });
    return (
      '<tr data-i="' +
      i +
      '"><td>' +
      esc(phase) +
      "</td><td>" +
      esc(name) +
      '</td><td data-f="org"><select aria-label="Ausführung · ' +
      esc(name) +
      '"><option value="" ' +
      (e.orgSource === "service" ? "selected" : "") +
      ">Servicevorgabe: " +
      esc(models.effective(d, { ...e, orgSource: "service" }).org) +
      "</option>" +
      options(
        [...new Set([...orgOptions(), e.org].filter(Boolean))],
        e.orgSource === "service" ? "" : e.org || "Noch zu klären",
      ) +
      "</select></td>" +
      ["embedding", "interaction"]
        .map(
          (f) =>
            '<td data-f="' +
            f +
            '"><select aria-label="' +
            esc(
              (f === "embedding" ? "Einbindung" : "Zusammenarbeit") +
                " · " +
                name,
            ) +
            '"><option value="" ' +
            (!e[f] ? "selected" : "") +
            ">Servicevorgabe: " +
            esc(effective[f]) +
            "</option>" +
            options(
              [...new Set([...dimensionOptions(f), e[f]].filter(Boolean))],
              e[f],
            ) +
            "</select></td>",
        )
        .join("") +
      ["business", "technical", "operations"]
        .map(
          (f) =>
            '<td data-f="' +
            f +
            '"><input value="' +
            esc(e[f]) +
            '" placeholder="Rolle / Stelle"></td>',
        )
        .join("") +
      '<td data-f="service"><select>' +
      models
        .serviceOptions(d, e.service)
        .map(
          (o) =>
            '<option value="' +
            esc(o.value) +
            '" ' +
            (o.value === e.service ? "selected" : "") +
            ">" +
            esc(o.label) +
            "</option>",
        )
        .join("") +
      '</select></td><td data-f="note"><input value="' +
      esc(e.note) +
      '"></td></tr>'
    );
  }).join("");
}
