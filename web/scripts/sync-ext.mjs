// Copies the shared safety rules into the extension folder.
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
copyFileSync(path.join(here, "../lib/heuristics.cjs"), path.join(here, "../../extension/rules.js"));
console.log("Copied lib/heuristics.cjs -> extension/rules.js");
