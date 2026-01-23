# RPN Calc

<img src="docs/dark.png" alt="RPN Calc (dark)" width="360" />
<img src="docs/light.png" alt="RPN Calc (light)" width="360" />
<img src="docs/android.png" alt="RPN Calc (android)" width="360" />
<img src="docs/ios.png" alt="RPN Calc (ios)" width="360" />

Desktop RPN calculator built with Tauri, React, and Rust. It keeps a numeric stack, supports fixed-decimal display settings, and persists preferences locally.

## Features

- RPN stack operations: push, pop, swap, clear
- Arithmetic: add, subtract, multiply, divide, modulo, power
- Unary ops: reciprocal, square, square root, negate
- Fixed decimal display (0-8) or auto
- Theme: system, light, dark
- Startup update check against GitLab releases (semver tags)

## Controls

- Digits: `0-9`
- Decimal point: `.`
- Push: `Enter`
- Pop: `Pop` button
- Swap: `S`
- Toggle sign: `N`
- Clear entry: `Delete` (press twice to clear stack)
- Backspace: `Backspace`
- Operators: `+ - * / %`
- Power: `y^x` button
- Unary: `1/x`, `x^2`, `sqrt`, `+/-`

## Development

```bash
bun install
bun run tauri dev
```

## iOS (Simulator or Device)

Initialize or refresh the iOS project (reapplies iOS fixes + icon sync):

```bash
bun run ios:init
```

Run on simulator:

```bash
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
bunx tauri ios dev "iPhone 17 Pro"
```

Run on device (tethered):

```bash
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
bunx tauri ios dev "Your iPhone Name" --host <your-mac-lan-ip>
```

Notes:
- `ios:init` regenerates `src-tauri/gen/apple`, patches Swift library search paths, and syncs iOS icons.
- For device runs, Vite uses `TAURI_DEV_HOST` to bind to `0.0.0.0`.
- If icons don’t update, delete the app from the device/simulator and reinstall.

## Android (Emulator or Device)

Initialize or refresh the Android project (reapplies Android icon sync):

```bash
bun run android:init
```

Run on emulator or device:

```bash
bunx tauri android dev
```

Notes:
- `android:init` regenerates `src-tauri/gen/android` and syncs Android icons.
- For device runs, set `TAURI_DEV_HOST` so Vite binds to your LAN IP.

## Build

Desktop (Windows, macOS, Linux):

```bash
bun run tauri build
```

Windows:

```powershell
bun run tauri build
```

macOS:

```bash
bun run tauri build
```

Linux:

```bash
bun run tauri build
```

Android (APK/AAB):

```bash
bun run android:init
bunx tauri android build
```

## Tests

Frontend tests (Vitest):

```bash
bun run test:frontend
```

Backend tests (Rust):

```bash
bun run test:backend
```

## Versioning

```bash
bun run bump:version 0.3.0
```

This updates `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`.

## Release

```bash
bun run release 0.3.0
```

This bumps the version, builds the Tauri bundle, copies the newest MSI into
`Release/`, commits with `Release 0.3.0`, tags `0.3.0`, and pushes the commit
and tag.

Dry run:

```bash
bun run release 0.3.0 --dry-run
```

Dry run prints the git commands instead of running them.

## Update Checks

The app checks for updates at startup by calling the GitLab Releases API for
`https://git.airies.net/vifair22/rpn-calc`. Releases should use semver tags like
`v0.1.1` or `0.1.1`. When a newer version is found, the app prompts to open the
releases page.

## Tooling

- VS Code + Tauri extension + rust-analyzer recommended
