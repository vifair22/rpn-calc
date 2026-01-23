import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = process.cwd();
const nextVersion = process.argv[2];
const isDryRun = process.argv.includes("--dry-run");

if (!nextVersion) {
  console.error("Usage: node scripts/release.mjs <version> [--dry-run]");
  process.exit(1);
}

function run(cmd, args) {
  execFileSync(cmd, args, { stdio: "inherit" });
}

function runGit(args) {
  if (isDryRun) {
    console.info(`[dry-run] git ${args.join(" ")}`);
    return;
  }
  run("git", args);
}

function gitTagExists(tagName) {
  if (isDryRun) {
    return false;
  }
  try {
    run("git", ["rev-parse", "--verify", `refs/tags/${tagName}`]);
    return true;
  } catch {
    return false;
  }
}

function toPath(...segments) {
  return path.join(rootDir, ...segments);
}

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function readCargoVersion(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  const match = raw.match(/^version\s*=\s*"([^"]+)"\s*$/m);
  if (!match) {
    throw new Error("Could not read Cargo.toml package version.");
  }
  return match[1];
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

async function validateVersions(expectedVersion) {
  const pkg = await readJson(toPath("package.json"));
  if (pkg.version !== expectedVersion) {
    throw new Error(`package.json version is ${pkg.version}, expected ${expectedVersion}`);
  }
  const tauri = await readJson(toPath("src-tauri", "tauri.conf.json"));
  if (tauri.version !== expectedVersion) {
    throw new Error(`tauri.conf.json version is ${tauri.version}, expected ${expectedVersion}`);
  }
  const cargoVersion = await readCargoVersion(toPath("src-tauri", "Cargo.toml"));
  if (cargoVersion !== expectedVersion) {
    throw new Error(`Cargo.toml version is ${cargoVersion}, expected ${expectedVersion}`);
  }
}

async function validateReleaseMsi(releaseDir, expectedVersion) {
  const entries = await fs.readdir(releaseDir);
  const msiFiles = entries.filter((entry) => entry.toLowerCase().endsWith(".msi"));
  if (msiFiles.length !== 1) {
    throw new Error(`Expected exactly one MSI in Release, found ${msiFiles.length}`);
  }
  const msiName = msiFiles[0];
  if (!msiName.includes(expectedVersion)) {
    throw new Error(`Release MSI ${msiName} does not include version ${expectedVersion}`);
  }
}

function toUrlSafeName(fileName) {
  return fileName.replace(/[^A-Za-z0-9._-]/g, "_");
}

function insertWindowsSegment(fileName) {
  const match = fileName.match(/^(.*?_)(\d+\.\d+\.\d+)_([^_]+)(_.*\.msi)$/i);
  if (!match) {
    return fileName;
  }
  const [, prefix, version, arch, rest] = match;
  return `${prefix}${version}_win_${arch}${rest}`;
}

async function main() {
  run("node", ["scripts/update-version.mjs", nextVersion]);
  await validateVersions(nextVersion);
  run("bun", ["run", "test:frontend"]);
  run("bun", ["run", "test:backend"]);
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
  const releaseEntries = await fs.readdir(releaseDir, { withFileTypes: true });
  await Promise.all(
    releaseEntries
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".msi"))
      .map((entry) => fs.unlink(path.join(releaseDir, entry.name)))
  );
  const renamed = insertWindowsSegment(latest.entry);
  const safeName = toUrlSafeName(renamed);
  const releasePath = path.join(releaseDir, safeName);
  await fs.copyFile(latest.fullPath, releasePath);
  console.info(`[copied] ${releasePath}`);

  await validateReleaseMsi(releaseDir, nextVersion);

  runGit([
    "add",
    "package.json",
    "src-tauri/tauri.conf.json",
    "src-tauri/Cargo.toml",
    "src-tauri/Cargo.lock",
  ]);
  runGit(["add", "-A", "Release"]);

  let hasStagedChanges = true;
  if (isDryRun) {
    console.info("[dry-run] Skipping staged changes check.");
  } else {
    try {
      runGit(["diff", "--cached", "--quiet"]);
      hasStagedChanges = false;
    } catch {
      hasStagedChanges = true;
    }
  }

  if (!hasStagedChanges) {
    throw new Error("No staged changes to commit; refusing to tag a release.");
  }
  runGit(["commit", "-m", `Release ${nextVersion}`]);

  const tagName = nextVersion;
  if (gitTagExists(tagName)) {
    throw new Error(`Tag ${tagName} already exists.`);
  }
  runGit(["tag", "-a", tagName, "-m", tagName]);
  runGit(["push", "-o", "ci.skip"]);
  runGit(["push", "origin", tagName]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
