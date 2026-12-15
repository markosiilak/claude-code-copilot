<p align="center">
  <img src="icon.png" width="96" alt="Claude Code for Copilot Chat icon">
</p>

<h1 align="center">Claude Code for Copilot Chat</h1>

<p align="center">
  <strong>Your Claude models, right inside VS Code Copilot Chat.</strong><br>
  Sonnet, Haiku and Opus via your Claude login — with live 5h / 7d usage in every reply.<br>
  Sponsored by <a href="https://nuti.co"><strong>nuti.co</strong></a>
</p>

<p align="center">
  <a href="https://github.com/markosiilak/claude-code-copilot/releases"><img src="https://img.shields.io/badge/VSIX-0.1.0-orange" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/VS%20Code-%5E1.125.0-007ACC" alt="VS Code ^1.125.0">
  <img src="https://img.shields.io/badge/macOS%20%7C%20Linux%20%7C%20Windows-supported-lightgrey" alt="Platforms">
</p>

---

## ✨ What you get

| | |
|---|---|
| 🤖 **Claude in the picker** | Sonnet 5, Haiku 5.5 and Opus 5 appear as native Copilot Chat models |
| 🔑 **Your Claude login** | Runs through OpenCode `claude-agent` — your Claude.ai subscription, no extra API billing |
| 🛠️ **Full tool calling** | Agent mode works: file edits, shell commands, questions — with salvage for truncated replies |
| 📊 **Usage footer** | Every text reply ends with your remaining 5-hour and 7-day quota, in local time |
| 🚫 **No proxy needed** | No Python sidecar, no `chatLanguageModels.json` hacking — just the extension |
| 💸 **Quota saver** | Small context defaults with a warning + one-click increase when limits trim history |

```
You ask in Copilot Chat
        │
        ▼
  Claude Code extension ──► OpenCode (claude-agent, your Claude login)
        │
        └─► Anthropic usage ──► "5h: 24% used (resets 14.12 03:00) · 7d: 15% used …"
```

---

## 🚀 Quick start

### 1. Install the extension

**Option A — download the VSIX (fastest):**

```bash
curl -L -o claude-code-copilot-0.1.0.vsix \
  https://raw.githubusercontent.com/markosiilak/claude-code-copilot/main/claude-code-copilot-0.1.0.vsix
code --install-extension claude-code-copilot-0.1.0.vsix --force
```

Or in the VS Code UI: **Extensions → `...` → Install from VSIX...** and pick the file from
[GitHub](https://github.com/markosiilak/claude-code-copilot/blob/main/claude-code-copilot-0.1.0.vsix).

### 2. Reload and add your key

Run `Developer: Reload Window`. On first use you'll be prompted for your
**OpenCode Go API key** (`oc_sk_…`) — paste it once. It's stored securely in
VS Code Secret Storage and never leaves your machine except to OpenCode.

> No key yet? Get one at [opencode.ai](https://opencode.ai) (OpenCode Go).

### 3. Pick a Claude model

Open Copilot Chat → model picker → choose **Claude Sonnet 5 (Claude Code)**
(or Haiku / Opus). That's it — start chatting.

---

## ✅ Requirements

- **VS Code** `^1.125.0`
- **OpenCode Go API key** (`oc_sk_…`) — asked on first run, stored in Secret Storage
- **OpenCode CLI** — auto-detected (`~/.opencode/bin/opencode`, `/opt/homebrew/bin/opencode`, …)
  or set `claudeCodeCopilot.opencodePath`
- **Claude login in OpenCode** — `opencode auth list` should show `Claude Agent`
- **Claude Code CLI login** (for the usage footer) — macOS Keychain entry `Claude Code-credentials`

---

## 🎛️ Settings

| Setting | Default | Description |
|---|---|---|
| `claudeCodeCopilot.models` | Sonnet / Haiku / Opus | Models shown in the picker (`id`, `name`, `providerID`) |
| `claudeCodeCopilot.opencodePath` | *(auto-detect)* | Absolute path to the `opencode` binary |
| `claudeCodeCopilot.showUsageFooter` | `true` | Append the 5h/7d usage line to text replies |
| `claudeCodeCopilot.maxHistoryChars` | `12000` | Max history sent per request (oldest turns dropped). Small by default to save quota — raise for long tasks |
| `claudeCodeCopilot.maxToolResultChars` | `1500` | Max chars kept per tool result (long outputs truncated) |

Example — add a specific Sonnet build:

```jsonc
"claudeCodeCopilot.models": [
  { "id": "claude-sonnet-5", "name": "Sonnet 5", "providerID": "claude-agent" }
]
```

## 💸 Saving your 5-hour quota

Every chat turn resends the full history plus all tool definitions, so long
sessions burn quota fast. To keep you in control:

- **Small defaults** — history is capped at 12,000 chars and tool results at
  1,500 chars, which is enough for focused coding tasks.
- **Warning when the limit bites** — if oldest turns are dropped or a tool
  result is truncated, VS Code shows a warning explaining the trade-off:
  raising the limit keeps more context (better long-task answers) but each
  turn costs more quota; keeping it small saves quota but the model forgets
  older turns sooner.
- **One-click increase** — the warning offers **Increase limits** (doubles
  both caps, up to 120k / 8k) or **Open settings** to tune them yourself.

Tip: start a fresh chat for each major task — a short history is the cheapest
context of all.

**Real limits (Claude Pro, measured):** Anthropic meters usage as a percentage
per window — there is no fixed token cap. The binding limits are **100% per
5 hours** and **100% per 7 days** (weekly is usually the tighter one; Claude
Code is ~97% of weekly use). With the defaults above, one agent turn costs
roughly **0.5–1% of the 5-hour window**; without trimming/compaction it was
~1%+ per turn and a long session could exhaust the window. Watch the usage
footer in every reply (`5h: … · 7d: …`) to stay ahead of the cap.

## ⌨️ Commands

| Command | What it does |
|---|---|
| `Claude Code: Set OpenCode Go API Key` | Prompt for and save your key |
| `Claude Code: Clear OpenCode Go API Key` | Remove the stored key |
| `Claude Code: Show Usage` | Popup with current 5h / 7d usage |
| `Claude Code: Refresh Models` | Re-resolve the model list |

---

## 🔧 How it works

The extension registers a VS Code language-model provider (`claudecode`) and
forwards each chat request to your local OpenCode server:

```
opencode api POST /api/experimental/generate/text
  { "prompt": "…", "model": { "id": "sonnet", "providerID": "claude-agent" } }
```

Tool calling uses a JSON instruction envelope — the model replies with
`{"tool_calls":[{"name":"…","arguments":{…}}]}` which the extension turns into
real `LanguageModelToolCallPart`s. If a reply is truncated mid-JSON, complete
calls are salvaged automatically.

The usage footer reads Anthropic's OAuth usage endpoint with the token from
your macOS Keychain (the same one Claude Code CLI uses), cached for 60 seconds.

---

## 🛠️ Develop

```bash
npm install
npm run compile   # TypeScript → out/
npm run package   # build .vsix
code --install-extension claude-code-copilot-0.1.0.vsix --force
```

## 📄 License

MIT — see [LICENSE](LICENSE).
