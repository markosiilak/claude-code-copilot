import * as vscode from 'vscode';
import type { BuildPromptResult } from './prompt';

const WARN_COOLDOWN_MS = 10 * 60 * 1000;
let lastWarnAt = 0;
let lastWarnKey = '';

export function limitWarningText(result: BuildPromptResult): string | undefined {
	const parts: string[] = [];
	if (result.historyTrimmed) {
		parts.push(
			`history limit reached (${result.historyLimit.toLocaleString()} chars) — dropped ~${result.droppedChars.toLocaleString()} chars of oldest turns`
		);
	}
	if (result.toolResultTruncated) {
		parts.push(`tool results truncated to ${result.toolResultLimit.toLocaleString()} chars each`);
	}
	return parts.length ? parts.join('; ') : undefined;
}

/**
 * Notify the user (throttled) that context limits trimmed the prompt, and
 * offer to raise them. Explains the trade-off so the choice is informed.
 */
export async function notifyLimitReached(
	result: BuildPromptResult,
	output: vscode.OutputChannel
): Promise<void> {
	const summary = limitWarningText(result);
	if (!summary) {
		return;
	}
	output.appendLine(`[limits] ${summary}`);
	const now = Date.now();
	const key = `${result.historyLimit}/${result.toolResultLimit}/${result.historyTrimmed}/${result.toolResultTruncated}`;
	if (key === lastWarnKey && now - lastWarnAt < WARN_COOLDOWN_MS) {
		return;
	}
	lastWarnKey = key;
	lastWarnAt = now;

	const choice = await vscode.window.showWarningMessage(
		`Claude Code context limit reached: ${summary}. ` +
			`Raising the limit keeps more history (better answers on long tasks) but burns your 5-hour Claude quota faster — ` +
			`each turn resends the full history, so a larger limit can exhaust the quota in a few long sessions. ` +
			`Keeping it small saves quota but the model forgets older turns sooner.`,
		'Increase limits',
		'Keep limits',
		'Open settings'
	);
	if (choice === 'Increase limits') {
		const cfg = vscode.workspace.getConfiguration('claudeCodeCopilot');
		const newHistory = Math.min(result.historyLimit * 2, 120_000);
		const newTool = Math.min(result.toolResultLimit * 2, 8_000);
		await cfg.update('maxHistoryChars', newHistory, vscode.ConfigurationTarget.Global);
		await cfg.update('maxToolResultChars', newTool, vscode.ConfigurationTarget.Global);
		output.appendLine(`[limits] raised to history=${newHistory} toolResult=${newTool} by user choice`);
		void vscode.window.showInformationMessage(
			`Context limits raised: history ${newHistory.toLocaleString()} chars, tool results ${newTool.toLocaleString()} chars. ` +
				`Watch your 5h usage footer — larger limits burn quota faster.`
		);
	} else if (choice === 'Open settings') {
		void vscode.commands.executeCommand('workbench.action.openSettings', 'claudeCodeCopilot.maxHistoryChars');
	}
}
