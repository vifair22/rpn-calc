# RPN Calc

![RPN Calc (dark)](docs/dark.png)
![RPN Calc (light)](docs/light.png)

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

## Build

```bash
bun run tauri build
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
