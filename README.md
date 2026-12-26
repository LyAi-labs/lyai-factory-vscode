<div align="center">

# LyAi Factory for VS Code

**Live board, approvals, master switch and 3D factory monitor right inside VS Code.**

[![License: MIT](https://img.shields.io/badge/license-MIT-10B981.svg)](LICENSE)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.90%2B-0366AC.svg)](https://code.visualstudio.com/)
[![Core Harness](https://img.shields.io/badge/core-lyai--factory-03B6E3.svg)](https://github.com/LyAi-labs/lyai-factory)

</div>

---

Companion VS Code extension for [**lyai-factory**](https://github.com/LyAi-labs/lyai-factory) — the spec-driven, human-gated software factory for AI coding agents.

## Features

- **Live Board panel (`factoria.panel`):** inspect tasks, stages, evidence and project cards directly inside VS Code.
- **Neural Graph / Planta 3D proxy (`factoria.neuralGraph`):** embeds your local web panel inside the sidebar via a safe local `GET`/`HEAD` proxy with fullscreen support.
- **Master Switch (`factoria.interruptor`):** toggle the factory on/off cleanly without editing scripts.
- **Zero hard-coded host paths:** configure everything via `factoria.*` settings or environment variables.

## Quickstart (build & install `.vsix`)

```bash
git clone https://github.com/LyAi-labs/lyai-factory-vscode.git && cd lyai-factory-vscode
npm install
npm run typecheck
npm run package
code --install-extension lyai-factory-1.0.0.vsix --force
```

Then point `factoria.factoryHome` (or `FACTORY_HOME`) at your local clone of [`lyai-factory`](https://github.com/LyAi-labs/lyai-factory).

## Configuration

| Setting | Default | Description |
|---|---|---|
| `factoria.factoryHome` | `""` (`FACTORY_HOME` / workspace) | Path to your `lyai-factory` clone |
| `factoria.script` | `<factoryHome>/nucleo/tablero.py` | Path to the board script |
| `factoria.appRoot` | `""` (`FACTORY_APP_ROOT`) | Directory with managed project repos |
| `factoria.wikiSpecsDir` | `""` | Directory with versioned spec markdown files |
| `factoria.vetoPath` | `<factoryHome>/.factory-state/veto.json` | Fail-closed veto JSON path |
| `factoria.panelUrl` | `http://127.0.0.1:18610` | Local web panel URL proxied by Neural Graph |
| `factoria.autoRefreshSeconds` | `3` | Auto-refresh interval in seconds |

## License

[MIT](LICENSE)
