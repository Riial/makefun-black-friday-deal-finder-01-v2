// DealDrop entry builder: copies the static site and its screenshots into
// the output directory, then writes the dossier the bounty gate checks.
//
// The dossier is built from the copied files, so the copy step runs first
// and buildDossier reads exactly what the gate will see.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The bounty's gate caps, in bytes: a 1.5 MiB dossier, at most 4
// screenshots of 256 KiB each, at most 993 app files totalling 16 MiB,
// and no app path longer than 1000 bytes.
const caps = {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
  app_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, "app"), join(outDir, "app"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outDir, caps);
const dossierPath = join(outDir, "dossier.json");
writeFileSync(dossierPath, dossier);
console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
