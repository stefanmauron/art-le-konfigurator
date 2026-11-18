// Current release target shared by all active test drivers.
const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "../..");
const release = JSON.parse(fs.readFileSync(path.join(root, "release.json")));
const relativeArtifact = `dist/UTG-LE_Operating_Model_v${release.version}_${release.stage}.html`;
module.exports = {
  release,
  relativeArtifact,
  artifact: path.join(root, relativeArtifact),
};
