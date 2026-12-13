import * as vscode from 'vscode';
import { ClaudeCodeProvider } from './provider';
import { fetchClaudeUsageLine } from './usage';
import { deleteStoredApiKey, ensureApiKey, getStoredApiKey, promptForApiKey } from './secrets';

export function activate(context: vscode.ExtensionContext): void {
	const output = vscode.window.createOutputChannel('Claude Code for Copilot Chat');
	context.subscriptions.push(output);

	const provider = new ClaudeCodeProvider(context, output);
	context.subscriptions.push(vscode.lm.registerLanguageModelChatProvider('claudecode', provider));

	context.subscriptions.push(
		vscode.commands.registerCommand('claudeCodeCopilot.setApiKey', async () => {
			const key = await promptForApiKey(
				context,
				'Enter your OpenCode Go API key (starts with oc_sk_). Stored in VS Code Secret Storage.'
			);
			if (key) {
				provider.refresh();
				void vscode.window.showInformationMessage('OpenCode Go API key saved. Claude Code models are now available.');
				output.appendLine('[setup] API key updated via command.');
			}
		})
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('claudeCodeCopilot.clearApiKey', async () => {
			await deleteStoredApiKey(context);
			provider.refresh();
			void vscode.window.showInformationMessage('OpenCode Go API key removed.');
			output.appendLine('[setup] API key cleared.');
		})
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('claudeCodeCopilot.showUsage', async () => {
			const line = await fetchClaudeUsageLine();
			void vscode.window.showInformationMessage(line);
			output.appendLine(line);
		})
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('claudeCodeCopilot.refreshModels', async () => {
			const key = await ensureApiKey(context, output);
			if (!key) {
				void vscode.window.showWarningMessage('OpenCode Go API key is required before models can be listed.');
				return;
			}
			provider.refresh();
			void vscode.window.showInformationMessage('Claude Code models refreshed. Reopen the model picker to see changes.');
		})
	);

	// Prompt on first activation if no key is stored yet (non-silent path).
	void (async () => {
		const existing = await getStoredApiKey(context);
		if (!existing) {
			output.appendLine('[setup] First run: no OpenCode Go API key stored.');
			const key = await ensureApiKey(context, output);
			if (key) {
				provider.refresh();
			}
		} else {
			output.appendLine('[setup] OpenCode Go API key found in Secret Storage.');
		}
	})();

	output.appendLine('Claude Code for Copilot Chat activated (vendor: claudecode).');
}

export function deactivate(): void {
	// nothing to clean up; registrations are disposed via context.subscriptions
}
