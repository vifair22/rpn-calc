import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const nextVersion = process.argv[2];

if (!nextVersion) {
  console.error("Usage: node scripts/update-version.mjs <version>");
  process.exit(1);
}

const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
if (!versionPattern.test(nextVersion)) {
  console.error(`Invalid version: ${nextVersion}`);
  process.exit(1);
}

function toPath(...segments) {
  return path.join(rootDir, ...segments);
}

async function updateJsonVersion(filePath, label) {
  const raw = await fs.readFile(filePath, "utf8");
  const data = JSON.parse(raw);
  if (data.version !== nextVersion) {
    data.version = nextVersion;
    await fs.writeFile(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
    console.info(`[updated] ${label}: ${nextVersion}`);
  } else {
    console.info(`[skipped] ${label} already ${nextVersion}`);
  }
}

async function updateCargoTomlVersion(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  const match = raw.match(/^version\s*=\s*"([^"]+)"\s*$/m);
  if (!match) {
    console.error("Could not find a Cargo package version to update.");
    process.exit(1);
  }
  if (match[1] === nextVersion) {
    console.info(`[skipped] Cargo.toml already ${nextVersion}`);
    return;
  }
  const updated = raw.replace(
    /^version\s*=\s*"[^\"]*"\s*$/m,
    `version = "${nextVersion}"`
  );
  await fs.writeFile(filePath, updated, "utf8");
  console.info(`[updated] Cargo.toml: ${nextVersion}`);
}

async function main() {
  await updateJsonVersion(toPath("package.json"), "package.json");
  await updateJsonVersion(toPath("src-tauri", "tauri.conf.json"), "tauri.conf.json");
  await updateCargoTomlVersion(toPath("src-tauri", "Cargo.toml"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
