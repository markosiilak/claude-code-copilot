import * as vscode from 'vscode';
import { configuredModels, generateText, listClaudeAgentModels, ModelConfig } from './opencode';
import { buildPrompt } from './prompt';
import { notifyLimitReached } from './limits';
import { parseToolCalls } from './toolCalls';
import { fetchClaudeUsageLine } from './usage';
import { ensureApiKey, getStoredApiKey } from './secrets';

interface ClaudeModelInfo extends vscode.LanguageModelChatInformation {
	opencodeId: string;
	providerID: string;
}

const MAX_INPUT_TOKENS = 872_000;
const MAX_OUTPUT_TOKENS = 128_000;

function toInfo(m: ModelConfig): ClaudeModelInfo {
	return {
		id: m.id,
		name: m.name,
		family: 'claude-code',
		version: '1.0.0',
		maxInputTokens: MAX_INPUT_TOKENS,
		maxOutputTokens: MAX_OUTPUT_TOKENS,
		capabilities: { toolCalling: true, imageInput: true },
		opencodeId: m.id,
		providerID: m.providerID ?? 'claude-agent',
	};
}

export class ClaudeCodeProvider implements vscode.LanguageModelChatProvider<ClaudeModelInfo> {
	private readonly _onDidChange = new vscode.EventEmitter<void>();
	readonly onDidChangeLanguageModelChatInformation = this._onDidChange.event;

	constructor(private readonly context: vscode.ExtensionContext, private readonly output: vscode.OutputChannel) {}

	refresh(): void {
		this._onDidChange.fire();
	}

	async provideLanguageModelChatInformation(
		options: vscode.PrepareLanguageModelChatModelOptions,
		_token: vscode.CancellationToken
	): Promise<ClaudeModelInfo[]> {
		const apiKey = options.silent ? await getStoredApiKey(this.context) : await ensureApiKey(this.context, this.output);
		if (!apiKey) {
			this.output.appendLine('[setup] No API key — returning no models until key is provided.');
			return [];
		}
		const configured = configuredModels();
		if (configured.length) {
			return configured.map(toInfo);
		}
		const discovered = await listClaudeAgentModels(apiKey);
		return discovered.map(toInfo);
	}

	async provideLanguageModelChatResponse(
		model: ClaudeModelInfo,
		messages: readonly vscode.LanguageModelChatRequestMessage[],
		options: vscode.ProvideLanguageModelChatResponseOptions,
		progress: vscode.Progress<vscode.LanguageModelResponsePart>,
		token: vscode.CancellationToken
	): Promise<void> {
		const apiKey = await ensureApiKey(this.context, this.output);
		if (!apiKey) {
			throw new Error('OpenCode Go API key is required. Run "Claude Code: Set OpenCode Go API Key" and try again.');
		}
		const built = buildPrompt(messages, options.tools);
		const prompt = built.prompt;
		this.output.appendLine(`[request] model=${model.id} tools=${options.tools?.length ?? 0} promptChars=${prompt.length}`);
		void notifyLimitReached(built, this.output);
		let text: string;
		try {
			text = await generateText(prompt, { id: model.opencodeId, providerID: model.providerID }, apiKey);
		} catch (e) {
			const msg = e instanceof Error ? e.message : String(e);
			this.output.appendLine(`[error] generateText failed: ${msg}`);
			throw e;
		}
		if (token.isCancellationRequested) {
			return;
		}
		this.output.appendLine(`[reply] ${text.slice(0, 300)}`);
		const toolCalls = parseToolCalls(text);
		if (toolCalls) {
			for (const tc of toolCalls) {
				progress.report(new vscode.LanguageModelToolCallPart(`call_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`, tc.name, tc.arguments));
			}
			return;
		}
		let reply = text;
		const showFooter = vscode.workspace.getConfiguration('claudeCodeCopilot').get<boolean>('showUsageFooter', true);
		if (showFooter) {
			try {
				const usageLine = await fetchClaudeUsageLine();
				reply = `${text.replace(/\s+$/, '')}\n\n---\n${usageLine}`;
			} catch {
				// footer is best-effort
			}
		}
		progress.report(new vscode.LanguageModelTextPart(reply));
	}

	async provideTokenCount(
		_model: ClaudeModelInfo,
		text: string | vscode.LanguageModelChatRequestMessage,
		_token: vscode.CancellationToken
	): Promise<number> {
		const value = typeof text === 'string' ? text : text.content.map((c) => (c instanceof vscode.LanguageModelTextPart ? c.value : '')).join('\n');
		// Rough estimate: ~4 chars per token.
		return Math.ceil(value.length / 4);
	}
}
