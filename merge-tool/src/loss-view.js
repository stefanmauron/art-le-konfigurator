/** Render the exact loss records used to gate the download; text remains untrusted text. */
export function renderLosses(host, losses, changed) {
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const display = (value, item) => {
    if (value === null || value === undefined) return "Nicht vorhanden / leer";
    if (item.kind === "matrix" && value.entries)
      return Object.keys(value.entries).join("\n");
    if (typeof value === "string") return value || "(leer)";
    if (Array.isArray(value))
      return value
        .map((v) =>
          v === null || v === undefined
            ? "(leer)"
            : typeof v === "string"
              ? v
              : JSON.stringify(v, null, 2),
        )
        .join("\n");
    return JSON.stringify(value, null, 2);
  };
  for (const loss of losses) {
    const section = el("section");
    section.className = "loss-warning";
    section.append(
      el("h3", "Inhaltsrückgänge · " + loss.label),
      el(
        "p",
        loss.description ||
          "Gewählt: Stand " +
            loss.selectedSource +
            ". Folgende Inhalte aus Stand " +
            loss.discardedSource +
            " wären im Ergebnis nicht mehr oder nur ungeklärt vorhanden. Die Originaldateien bleiben erhalten.",
      ),
    );
    const list = el("ul");
    for (const item of loss.items.slice(0, 4))
      list.append(el("li", item.message));
    if (loss.items.length > 4)
      list.append(
        el(
          "li",
          loss.items.length -
            4 +
            " weitere Angaben; vollständige Aufstellung unten.",
        ),
      );
    section.append(list);
    const details = el("details"),
      summary = el(
        "summary",
        "Alle " + loss.items.length + " Inhaltsrückgänge mit Werten prüfen",
      ),
      scroll = el("div"),
      table = el("table"),
      head = el("thead"),
      tr = el("tr");
    scroll.className = "table-scroll";
    for (const text of [
      "Inhalt",
      "Bisheriger Wert (" + loss.discardedSource + ")",
      "Gewählter Wert (" + loss.selectedSource + ")",
    ])
      tr.append(el("th", text));
    head.append(tr);
    table.append(head);
    const body = el("tbody");
    for (const item of loss.items) {
      const row = el("tr");
      for (const text of [
        item.message,
        display(item.before, item),
        display(item.after, item),
      ])
        row.append(el("td", text));
      body.append(row);
    }
    table.append(body);
    scroll.append(table);
    details.append(summary, scroll);
    section.append(details);
    const label = el("label"),
      input = el("input");
    input.type = "checkbox";
    input.checked = loss.confirmed;
    input.dataset.lossKey = loss.key;
    input.setAttribute(
      "aria-label",
      "Inhaltsrückgänge bestätigen · " + loss.label,
    );
    input.addEventListener("change", () => changed(loss, input.checked));
    label.append(
      input,
      el(
        "span",
        "Ich habe die aufgeführten Inhaltsrückgänge geprüft und möchte die gewählte Fassung übernehmen.",
      ),
    );
    section.append(label);
    host.append(section);
  }
}
