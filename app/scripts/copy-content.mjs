// Builds the card content with the Python pipeline and copies it into
// public/content/, plus a manifest with a content hash (the content version).
//   CONTENT_LIVE_ONLY=1  ship only live packs (default: include drafts)
//   SKIP_PIPELINE=1      copy the existing ../build without rebuilding
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(app, "..");
const build = join(repo, "build");
const out = join(app, "public", "content");

if (!process.env.SKIP_PIPELINE) {
  const args = ["-m", "pipeline", "build"];
  if (!process.env.CONTENT_LIVE_ONLY) args.push("--include-drafts");
  execFileSync("python3", args, { cwd: repo, stdio: "inherit" });
}
if (!existsSync(join(build, "syllabus.json"))) {
  console.error("No build/syllabus.json: run `python3 -m pipeline build --include-drafts` in the repo root.");
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(build, out, { recursive: true });

const hash = createHash("sha256");
const files = ["syllabus.json", ...readdirSync(join(out, "cards")).sort().map((f) => `cards/${f}`)];
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
const manifest = {
  version: hash.digest("hex").slice(0, 12),
  builtAt: new Date().toISOString(),
  liveOnly: Boolean(process.env.CONTENT_LIVE_ONLY),
  domains: readdirSync(join(out, "cards")).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort(),
};
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`content ${manifest.version}: ${manifest.domains.length} domain files copied to public/content/`);
