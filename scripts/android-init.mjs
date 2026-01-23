import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const run = (command) => {
  execSync(command, { stdio: "inherit", cwd: root });
};

const copyDir = (srcDir, dstDir) => {
  if (!fs.existsSync(srcDir)) return 0;
  fs.mkdirSync(dstDir, { recursive: true });

  let copied = 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyDir(srcPath, dstPath);
    } else {
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      copied += 1;
    }
  }
  return copied;
};

const copyAndroidIcons = () => {
  const srcDir = path.join(root, "src-tauri", "icons", "android");
  const dstDir = path.join(
    root,
    "src-tauri",
    "gen",
    "android",
    "app",
    "src",
    "main",
    "res"
  );

  if (!fs.existsSync(srcDir) || !fs.existsSync(dstDir)) {
    console.warn("Android icon sync skipped (missing source or destination).");
    return;
  }

  const copied = copyDir(srcDir, dstDir);

  const legacyBackground = path.join(dstDir, "drawable", "ic_launcher_background.xml");
  const legacyForeground = path.join(dstDir, "drawable-v24", "ic_launcher_foreground.xml");
  if (fs.existsSync(legacyBackground)) fs.unlinkSync(legacyBackground);
  if (fs.existsSync(legacyForeground)) fs.unlinkSync(legacyForeground);

  console.log(`Synced ${copied} Android icon files.`);
};

const patchManifest = () => {
  const manifestPath = path.join(
    root,
    "src-tauri",
    "gen",
    "android",
    "app",
    "src",
    "main",
    "AndroidManifest.xml"
  );
  if (!fs.existsSync(manifestPath)) {
    console.warn("AndroidManifest.xml not found; skipping patch.");
    return;
  }

  let content = fs.readFileSync(manifestPath, "utf8");
  if (content.includes("android:screenOrientation=")) {
    return;
  }

  content = content.replace(
    /<activity(\s+)/,
    '<activity$1android:screenOrientation="portrait" '
  );
  fs.writeFileSync(manifestPath, content);
  console.log("Patched AndroidManifest.xml to lock portrait orientation.");
};

const patchThemes = () => {
  const themePaths = [
    path.join(
      root,
      "src-tauri",
      "gen",
      "android",
      "app",
      "src",
      "main",
      "res",
      "values",
      "themes.xml"
    ),
    path.join(
      root,
      "src-tauri",
      "gen",
      "android",
      "app",
      "src",
      "main",
      "res",
      "values-night",
      "themes.xml"
    ),
  ];

  for (const themePath of themePaths) {
    if (!fs.existsSync(themePath)) {
      console.warn(`Theme not found; skipping ${themePath}`);
      continue;
    }

    let content = fs.readFileSync(themePath, "utf8");
    if (content.includes("windowSplashScreenAnimatedIcon")) {
      continue;
    }

    const injection =
      "        <item name=\"android:windowSplashScreenAnimatedIcon\">@drawable/splash_icon_inset</item>\n" +
      "        <item name=\"android:windowSplashScreenIconBackgroundColor\">@color/ic_launcher_background</item>\n";

    content = content.replace(/<\/style>/, `${injection}    </style>`);
    fs.writeFileSync(themePath, content);
    console.log(`Patched splash screen theme: ${themePath}`);
  }
};

run("bunx tauri android init");
copyAndroidIcons();
patchManifest();
patchThemes();
