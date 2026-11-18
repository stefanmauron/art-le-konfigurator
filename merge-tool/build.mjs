import fs from "node:fs/promises";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import crypto from "node:crypto";
const root = new URL("./", import.meta.url);
const release = JSON.parse(
  await fs.readFile(new URL("release.json", root), "utf8"),
);
const code = (
  await build({
    absWorkingDir: fileURLToPath(new URL("../", root)),
    entryPoints: [fileURLToPath(new URL("src/ui.js", root))],
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    charset: "utf8",
    legalComments: "none",
  })
).outputFiles[0].text;
new vm.Script(code);
if (/<\/script/i.test(code)) throw Error("Unsicherer Script-Abschluss");
const shell = await fs.readFile(new URL("src/shell.html", root), "utf8");
const html = shell
  .replaceAll("{{tool.version}}", release.version)
  .replace("/* bundle */", () => code);
if (/\{\{tool\.|\/\* bundle \*\//.test(html))
  throw Error("Unaufgelöste Build-Platzhalter.");
if (/<script\b[^>]*\bsrc\s*=|<link\b[^>]*rel=["']stylesheet/i.test(html))
  throw Error("Externe Laufzeitressource.");
await fs.writeFile(new URL("../dist/" + release.filename, root), html);
const manifest = {
  version: release.version,
  filename: release.filename,
  sha256: crypto.createHash("sha256").update(html).digest("hex"),
};
await fs.writeFile(
  new URL("build-manifest.json", root),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  release.filename +
    ": " +
    Buffer.byteLength(html) +
    " Bytes, SHA-256 " +
    manifest.sha256,
);
