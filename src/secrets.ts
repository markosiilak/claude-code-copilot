import * as vscode from 'vscode';

const API_KEY_SECRET = 'claudeCodeCopilot.opencodeGoApiKey';

export async function getStoredApiKey(context: vscode.ExtensionContext): Promise<string | undefined> {
	const value = await context.secrets.get(API_KEY_SECRET);
	return value && value.trim() ? value.trim() : undefined;
}

export async function storeApiKey(context: vscode.ExtensionContext, key: string): Promise<void> {
	await context.secrets.store(API_KEY_SECRET, key.trim());
}

export async function deleteStoredApiKey(context: vscode.ExtensionContext): Promise<void> {
	await context.secrets.delete(API_KEY_SECRET);
}

export async function promptForApiKey(
	context: vscode.ExtensionContext,
	reason: string
): Promise<string | undefined> {
	const existing = await getStoredApiKey(context);
	const input = await vscode.window.showInputBox({
		title: 'Claude Code for Copilot Chat — OpenCode Go API key required',
		prompt: reason,
		password: true,
		ignoreFocusOut: true,
		placeHolder: 'oc_sk_…',
		value: existing ?? '',
		validateInput: (v) => {
			const t = v.trim();
			if (!t) {
				return 'API key is required.';
			}
			if (!t.startsWith('oc_sk_')) {
				return 'Expected an OpenCode Go key starting with oc_sk_.';
			}
			return undefined;
		},
	});
	if (!input) {
		return undefined;
	}
	const key = input.trim();
	await storeApiKey(context, key);
	return key;
}

export async function ensureApiKey(
	context: vscode.ExtensionContext,
	output?: vscode.OutputChannel
): Promise<string | undefined> {
	const existing = await getStoredApiKey(context);
	if (existing) {
		return existing;
	}
	output?.appendLine('[setup] No OpenCode Go API key stored — prompting user.');
	const key = await promptForApiKey(
		context,
		'Enter your OpenCode Go API key (starts with oc_sk_). It is stored in VS Code Secret Storage and used for the Go gateway.'
	);
	if (key) {
		output?.appendLine('[setup] OpenCode Go API key saved.');
	}
	return key;
}
