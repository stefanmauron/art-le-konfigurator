// SVG foreignObject uses the browser's CSS layout, including grid and subgrid.
export function initialize(app, browser = globalThis) {
  const model = document.getElementById("operating-model");
  const controls = model?.querySelector(".model-controls");
  if (!controls) return;
  const button = document.createElement("button");
  button.type = "button";
  button.id = "utg-export-jpeg";
  button.textContent = "Als JPEG exportieren";
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  controls.append(button, status);

  function snapshot() {
    const source = model.cloneNode(true);
    // Resolve visibility against the live DOM before moving the copy.
    const originals = [model, ...model.querySelectorAll("*")];
    const copies = [source, ...source.querySelectorAll("*")];
    originals.forEach((el, i) => {
      const css = browser.getComputedStyle(el);
      if (el.hidden || css.display === "none" || css.visibility === "hidden")
        copies[i].remove();
    });
    source
      .querySelectorAll(
        ".model-head, #utg-layers, .utg33-tools, button, input, select, dialog, .app-column-tooltip, .app-section-info-popup",
      )
      .forEach((el) => el.remove());
    source.querySelectorAll(".utg-model-card").forEach((el) => {
      if (!el.textContent.trim()) el.remove();
    });
    const host = document.createElement("div");
    host.dataset.jpegExport = "true";
    host.style.cssText =
      "position:absolute;left:-100000px;top:0;width:2000px;background:white;color:#203449;padding:32px;box-sizing:border-box;";
    const heading = document.createElement("h1");
    const selector = document.getElementById("model-view");
    const view = selector.selectedOptions[0]?.textContent || "Operating Model";
    heading.textContent = "Operating Model · " + view;
    const meta = document.createElement("p");
    meta.textContent =
      "{{release.label}} · " + new Date().toLocaleDateString("de-CH");
    host.append(heading, meta, source);
    const style = document.createElement("style");
    style.textContent = `
      [data-jpeg-export] *, [data-jpeg-export] *::before, [data-jpeg-export] *::after { animation:none!important;transition:none!important; }
      [data-jpeg-export] #operating-model {padding:0!important;margin:0!important;width:100%!important;max-width:none!important;background:white!important;}
      [data-jpeg-export] .utg-model-card, [data-jpeg-export] .utg-layer-panel {padding:24px!important;margin-bottom:24px!important;}
      [data-jpeg-export] .model-controls, [data-jpeg-export] .utg33-policy-actions {display:none!important;}
      [data-jpeg-export] .flow-scroll, [data-jpeg-export] .utg-overlay-scroll {overflow:visible!important;max-height:none!important;}
      [data-jpeg-export] .flow-grid, [data-jpeg-export] .utg33-policybar, [data-jpeg-export] .utg-aligned-grid, [data-jpeg-export] .utg-span-grid, [data-jpeg-export] .utg-stage-reference {display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important;width:100%!important;min-width:0!important;gap:12px!important;}
      [data-jpeg-export] .app-description-text {display:block!important;-webkit-line-clamp:unset!important;line-clamp:unset!important;max-height:none!important;height:auto!important;overflow:visible!important;white-space:pre-wrap!important;}
      [data-jpeg-export] .utg-task-contributions p {white-space:pre-wrap!important;overflow-wrap:anywhere!important;}
      [data-jpeg-export] .flow-col, [data-jpeg-export] .utg33-slot, [data-jpeg-export] li, [data-jpeg-export] .utg-phase {min-width:0!important;overflow-wrap:anywhere!important;}
    `;
    host.prepend(style);
    document.body.append(host);
    return { host, view };
  }

  async function exportImage() {
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = "JPEG wird erstellt …";
    let host;
    try {
      await document.fonts.ready;
      const snapshotResult = snapshot();
      host = snapshotResult.host;
      // Freeze computed styles so the image has no external CSS or font dependencies.
      const elements = [host, ...host.querySelectorAll("*")];
      const styles = elements.map((el) => {
        const css = browser.getComputedStyle(el);
        return Array.from(css)
          .filter((key) => !key.startsWith("--"))
          .map((key) => key + ":" + css.getPropertyValue(key) + ";")
          .join("");
      });
      const width = Math.ceil(host.getBoundingClientRect().width);
      const height = Math.ceil(host.getBoundingClientRect().height);
      const scale = 2;
      if (
        width * scale > 32767 ||
        height * scale > 32767 ||
        width * height * scale * scale > 64000000
      )
        throw Error(
          "Das Modell überschreitet die unterstützte Bildgrösse. Es wurde keine Datei erstellt; Inhalte wurden nicht weggelassen.",
        );
      elements.forEach((el, i) => el.setAttribute("style", styles[i]));
      const imageRoot = host.cloneNode(true);
      imageRoot.style.position = "static";
      imageRoot.style.margin = "0";
      imageRoot.querySelectorAll("style").forEach((el) => el.remove());
      const xml = new browser.XMLSerializer().serializeToString(imageRoot);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
      const image = new browser.Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () =>
          reject(Error("Die Bildansicht konnte nicht erzeugt werden."));
        image.src =
          "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      });
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const context = canvas.getContext("2d");
      if (!context) throw Error("Der Browser stellt keine Bildfläche bereit.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.95),
      );
      if (!blob || blob.type !== "image/jpeg")
        throw Error("Der Browser konnte keine JPEG-Datei erstellen.");
      const url = browser.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const date = new Date();
      const day = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
      link.download =
        "Operating_Model_" +
        snapshotResult.view.replace(/[^\p{L}\p{N}-]+/gu, "_") +
        "_" +
        day +
        ".jpg";
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      browser.setTimeout(() => browser.URL.revokeObjectURL(url), 1000);
      status.textContent = "JPEG-Download gestartet.";
    } catch (error) {
      status.textContent = "Export fehlgeschlagen: " + error.message;
    } finally {
      host?.remove();
      button.disabled = false;
    }
  }
  button.addEventListener("click", exportImage);
}
