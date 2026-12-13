# Claude Code for Copilot Chat

Use your Claude Code models (`claude-agent` via OpenCode, i.e. your Claude.ai
login) inside VS Code Copilot Chat — no Python proxy, no
`chatLanguageModels.json` entries needed.

## Install (direct VSIX)

No Marketplace needed — install the packaged extension straight from GitHub:

1. Download the VSIX: [claude-code-copilot-0.1.0.vsix](https://github.com/markosiilak/claude-code-copilot/blob/main/claude-code-copilot-0.1.0.vsix)
   (on the file page click **Download** / the download icon, or use the raw URL:
   `https://raw.githubusercontent.com/markosiilak/claude-code-copilot/main/claude-code-copilot-0.1.0.vsix`)
2. Install it — either:
   - **VS Code UI:** Extensions view → `...` menu → **Install from VSIX...** → pick the downloaded file, or
   - **Terminal:**
     ```bash
     code --install-extension claude-code-copilot-0.1.0.vsix --force
     ```
3. Run `Developer: Reload Window` from the Command Palette.
4. On first use the extension prompts for your **OpenCode Go API key** (`oc_sk_…`) — paste it once; it is stored in VS Code Secret Storage.
5. Open Copilot Chat, open the model picker, and select a **Claude Code** model
   (e.g. “Claude Sonnet 5 (Claude Code)”).

> Tip: `curl -L -o claude-code-copilot-0.1.0.vsix https://raw.githubusercontent.com/markosiilak/claude-code-copilot/main/claude-code-copilot-0.1.0.vsix`
> downloads the VSIX in one command.

## How it works

```
Copilot Chat ──► this extension (vendor: claudecode)
                     │
                     ├─► opencode api POST /api/experimental/generate/text
                     │     (providerID: claude-agent, your Claude login)
                     │
                     └─► Anthropic OAuth usage (Keychain token)
                           → 5h / 7d footer on text replies
```

Tool calling uses a JSON instruction envelope (same trick as the former
local proxy): the model replies with
`{"tool_calls":[{"name":"...","arguments":{...}}]}` which the extension
translates to `LanguageModelToolCallPart`. Truncated replies are salvaged
(complete calls are kept).

## Requirements

- VS Code ^1.125.0
- **OpenCode Go API key** (`oc_sk_…`) — required before use. On first activation the extension prompts for it and stores it in VS Code Secret Storage. You can also run `Claude Code: Set OpenCode Go API Key` anytime.
- `opencode` CLI (auto-detected: `~/.opencode/bin/opencode`, `/opt/homebrew/bin/opencode`, … or set `claudeCodeCopilot.opencodePath`)
- OpenCode signed in with Claude (`opencode auth list` shows `Claude Agent`)
- macOS Keychain entry `Claude Code-credentials` (created by Claude Code CLI login)

## Models

Default: Sonnet 5, Haiku 5.5, Opus 5 (all via `claude-agent`).
Configure via `claudeCodeCopilot.models` setting, e.g. add
`{ "id": "claude-sonnet-5", "name": "Sonnet 5", "providerID": "claude-agent" }`.

## Settings

- `claudeCodeCopilot.opencodePath` — absolute path to opencode binary (optional)
- `claudeCodeCopilot.showUsageFooter` — append 5h/7d usage to text replies (default true)
- `claudeCodeCopilot.models` — model list exposed in the picker

## Commands

- `Claude Code: Set OpenCode Go API Key` — prompt + save key to Secret Storage
- `Claude Code: Clear OpenCode Go API Key` — remove stored key
- `Claude Code: Show Usage` — popup with current 5h/7d usage
- `Claude Code: Refresh Models` — re-resolve the model list (prompts for key if missing)

## Develop

```bash
npm install
npm run compile
npm run package   # produces .vsix
```

Install locally:

```bash
code --install-extension claude-code-copilot-0.1.0.vsix --force
```

Then reload the window and pick a `Claude Code` model in Copilot Chat.
