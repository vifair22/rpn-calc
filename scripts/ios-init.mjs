import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const extraPaths = [
  "$(DEVELOPER_DIR)/Toolchains/XcodeDefault.xctoolchain/usr/lib/swift/$(PLATFORM_NAME)",
  "$(DEVELOPER_DIR)/Toolchains/XcodeDefault.xctoolchain/usr/lib/swift-5.0/$(PLATFORM_NAME)",
];

const run = (command) => {
  execSync(command, { stdio: "inherit", cwd: root });
};

const copyIosIcons = () => {
  const srcDir = path.join(root, "src-tauri", "icons", "ios");
  const dstDir = path.join(
    root,
    "src-tauri",
    "gen",
    "apple",
    "Assets.xcassets",
    "AppIcon.appiconset"
  );

  if (!fs.existsSync(srcDir) || !fs.existsSync(dstDir)) {
    console.warn("iOS icon sync skipped (missing source or destination).");
    return;
  }

  const files = fs
    .readdirSync(srcDir)
    .filter((file) => file.toLowerCase().endsWith(".png"));

  for (const file of files) {
    fs.copyFileSync(path.join(srcDir, file), path.join(dstDir, file));
  }

  console.log(`Synced ${files.length} iOS icon files.`);
};

const patchProjectYaml = () => {
  const filePath = path.join(root, "src-tauri", "gen", "apple", "project.yml");
  if (!fs.existsSync(filePath)) {
    console.warn("project.yml not found; skipping patch.");
    return;
  }

  let content = fs.readFileSync(filePath, "utf8");

  const patchLine = (key) => {
    const re = new RegExp(`^([ \\t]*${key}:)(.*)$`, "m");
    const match = content.match(re);
    if (!match) return;

    const prefix = match[1];
    const parts = match[2].trim().split(/\s+/).filter(Boolean);
    for (const extra of extraPaths) {
      if (!parts.includes(extra)) parts.push(extra);
    }
    const replacement = `${prefix} ${parts.join(" ")}`;
    content = content.replace(re, replacement);
  };

  patchLine("LIBRARY_SEARCH_PATHS\\[arch=x86_64\\]");
  patchLine("LIBRARY_SEARCH_PATHS\\[arch=arm64\\]");

  fs.writeFileSync(filePath, content);
  console.log("Patched project.yml library search paths.");
};

const patchPbxproj = () => {
  const filePath = path.join(
    root,
    "src-tauri",
    "gen",
    "apple",
    "rpn-calc.xcodeproj",
    "project.pbxproj"
  );

  if (!fs.existsSync(filePath)) {
    console.warn("project.pbxproj not found; skipping patch.");
    return;
  }

  let content = fs.readFileSync(filePath, "utf8");
  if (content.includes(extraPaths[0])) {
    console.log("project.pbxproj already patched.");
    return;
  }

  const insertAfter =
    "\\$\\(TOOLCHAIN_DIR\\)\\/usr\\/lib\\/swift-5\\.0\\/\\$\\(PLATFORM_NAME\\)\\\",\\n";
  const re = new RegExp(insertAfter, "g");
  const injection =
    `${insertAfter}` +
    `\t\t\t\t\t"$(DEVELOPER_DIR)/Toolchains/XcodeDefault.xctoolchain/usr/lib/swift/$(PLATFORM_NAME)",\n` +
    `\t\t\t\t\t"$(DEVELOPER_DIR)/Toolchains/XcodeDefault.xctoolchain/usr/lib/swift-5.0/$(PLATFORM_NAME)",\n`;

  content = content.replace(re, injection);
  fs.writeFileSync(filePath, content);
  console.log("Patched project.pbxproj library search paths.");
};

run("bunx tauri ios init");
copyIosIcons();
patchProjectYaml();
patchPbxproj();
