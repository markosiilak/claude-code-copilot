#!/usr/bin/env bash
# Bump version, rebuild VSIX, tag and push -> GitHub Actions creates the Release.
# Usage: ./scripts/release.sh [patch|minor|major|x.y.z]
set -euo pipefail
cd "$(dirname "$0")/.."

BUMP="${1:-patch}"
npm version "$BUMP" --no-git-tag-version >/dev/null

VERSION="$(node -p "require('./package.json').version")"
TAG="v${VERSION}"
echo "Releasing ${TAG} ..."

npm run compile
npx --yes @vscode/vsce package

git add package.json package-lock.json claude-code-copilot-*.vsix
git commit -m "chore: release ${TAG}" || true
git tag -a "${TAG}" -m "Release ${TAG}"
git push origin main
git push origin "${TAG}"

echo "Pushed ${TAG}. GitHub Actions will build the VSIX and publish the Release:"
echo "  https://github.com/markosiilak/claude-code-copilot/releases/tag/${TAG}"
