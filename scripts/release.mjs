import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = process.cwd();
const nextVersion = process.argv[2];

if (!nextVersion) {
  console.error("Usage: node scripts/release.mjs <version>");
  process.exit(1);
}

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: "inherit" });
}

function toPath(...segments) {
  return path.join(rootDir, ...segments);
}

function getLatestMsi(msiDir, entries) {
  return Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(msiDir, entry);
      const stat = await fs.stat(fullPath);
      return { entry, fullPath, mtimeMs: stat.mtimeMs };
    })
  ).then((candidates) =>
    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs)[0]
  );
}

async function main() {
  run("node", ["scripts/update-version.mjs", nextVersion]);
  run("bun", ["run", "tauri", "build"]);

  const msiDir = toPath("src-tauri", "target", "release", "bundle", "msi");
  const entries = await fs.readdir(msiDir);
  const msiFiles = entries.filter((entry) => entry.toLowerCase().endsWith(".msi"));
  if (msiFiles.length === 0) {
    throw new Error(`No MSI files found in ${msiDir}`);
  }
  const latest = await getLatestMsi(msiDir, msiFiles);
  if (!latest) {
    throw new Error(`No MSI files found in ${msiDir}`);
  }

  const releaseDir = toPath("Release");
  await fs.mkdir(releaseDir, { recursive: true });
  const releasePath = path.join(releaseDir, latest.entry);
  await fs.copyFile(latest.fullPath, releasePath);
  console.info(`[copied] ${releasePath}`);

  run("git", [
    "add",
    "package.json",
    "src-tauri/tauri.conf.json",
    "src-tauri/Cargo.toml",
    releasePath,
  ]);

  let hasStagedChanges = true;
  try {
    run("git", ["diff", "--cached", "--quiet"]);
    hasStagedChanges = false;
  } catch {
    hasStagedChanges = true;
  }

  if (hasStagedChanges) {
    run("git", ["commit", "-m", `Release ${nextVersion}`]);
  } else {
    console.info("[skip] No staged changes to commit");
  }

  const tagName = nextVersion;
  run("git", ["tag", "-a", tagName, "-m", tagName]);
  run("git", ["push"]);
  run("git", ["push", "origin", tagName]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
