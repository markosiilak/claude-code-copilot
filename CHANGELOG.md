# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-14

### Added

- Claude Sonnet, Haiku and Opus models in Copilot Chat via OpenCode `claude-agent` (your Claude.ai login)
- OpenCode Go API key prompt on first use, stored in VS Code Secret Storage
- Tool calling with JSON instruction envelope and salvage for truncated replies
- 5h / 7d Claude usage footer on text replies (local time, with date)
- Small default context limits (history 12,000 chars, tool results 1,500 chars) to save quota
- Warning when limits trim history, with one-click increase and risk explanation
- Configurable limits via `claudeCodeCopilot.maxHistoryChars` / `maxToolResultChars`
- Commands: Set/Clear OpenCode Go API Key, Show Usage, Refresh Models
- Direct VSIX install from GitHub Releases (no Marketplace needed)
- Automatic GitHub Releases on version tags (`scripts/release.sh`)
