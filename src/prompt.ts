import * as vscode from 'vscode';

export const TOOL_INSTRUCTION = `
Instruction: If you need to call one of the available tools to answer, reply with ONLY a single-line JSON object like {"tool_calls":[{"name":"tool_name","arguments":{...}}]} and nothing else. Rules: (1) Prefer ONE tool call per reply; only emit multiple calls if they are independent and short. (2) Keep argument values SHORT: for shell commands use simple one-liners under 200 characters, avoid nested quotes, $(), pipes with complex regex, and multi-line strings. (3) Escape quotes and backslashes correctly for JSON. (4) Never output markdown fences. Otherwise reply with plain text only.`;

export function flattenContent(content: readonly unknown[]): string {
	const parts: string[] = [];
	for (const p of content) {
		if (typeof p === 'string') {
			parts.push(p);
		} else if (p instanceof vscode.LanguageModelTextPart) {
			parts.push(p.value);
		} else if (p instanceof vscode.LanguageModelDataPart) {
			parts.push('[data]');
		} else if (p && typeof p === 'object') {
			const o = p as Record<string, unknown>;
			if (typeof o.value === 'string') {
				parts.push(o.value);
			} else if (typeof o.text === 'string') {
				parts.push(o.text);
			} else {
				parts.push(JSON.stringify(o));
			}
		}
	}
	return parts.join('\n');
}

export interface ToolCallLike {
	name: string;
	arguments: unknown;
}

function historyLimits(): { history: number; toolResult: number } {
	const cfg = vscode.workspace.getConfiguration('claudeCodeCopilot');
	const history = cfg.get<number>('maxHistoryChars', 30_000);
	const toolResult = cfg.get<number>('maxToolResultChars', 2_000);
	return {
		history: Number.isFinite(history) && history > 0 ? history : 30_000,
		toolResult: Number.isFinite(toolResult) && toolResult > 0 ? toolResult : 2_000,
	};
}

function truncateText(text: string, limit: number): string {
	return text.length <= limit ? text : `${text.slice(0, limit)}\n[...truncated ${text.length - limit} chars]`;
}

export function buildPrompt(
	messages: readonly vscode.LanguageModelChatRequestMessage[],
	tools: readonly vscode.LanguageModelChatTool[] | undefined
): string {
	const rest = [...messages];
	// Drop oldest turns until within budget (keep at least the last 4 messages).
	const sizeOf = (ms: readonly vscode.LanguageModelChatRequestMessage[]): number =>
		ms.reduce((sum: number, m) => {
			let inner = 0;
			for (const p of m.content) {
				if (p instanceof vscode.LanguageModelTextPart) {
					inner += p.value.length;
				}
			}
			return sum + inner;
		}, 0);
	while (rest.length > 4 && sizeOf(rest) > historyLimits().history) {
		rest.shift();
	}
	const lines: string[] = [];
	for (const m of rest) {
		const role = m.role === vscode.LanguageModelChatMessageRole.Assistant ? 'Assistant' : 'User';
		const textParts: string[] = [];
		const toolCalls: ToolCallLike[] = [];
		const toolResults: string[] = [];
		for (const part of m.content) {
			if (part instanceof vscode.LanguageModelTextPart) {
				textParts.push(part.value);
			} else if (part instanceof vscode.LanguageModelToolCallPart) {
				toolCalls.push({ name: part.name, arguments: part.input });
			} else if (part instanceof vscode.LanguageModelToolResultPart) {
				const inner = part.content
					.map((c) => (c instanceof vscode.LanguageModelTextPart ? c.value : JSON.stringify(c)))
					.join('\n');
				toolResults.push(`Tool result (${part.callId}): ${truncateText(inner, historyLimits().toolResult)}`);
			} else if (typeof part === 'string') {
				textParts.push(part);
			} else if (part && typeof part === 'object') {
				const o = part as Record<string, unknown>;
				if (typeof o.value === 'string') {
					textParts.push(o.value);
				}
			}
		}
		const body = textParts.join('\n');
		if (toolCalls.length) {
			lines.push(`${role}: ${body}${body ? '\n' : ''}Assistant tool calls: ${JSON.stringify(toolCalls)}`);
		} else if (toolResults.length) {
			lines.push(toolResults.join('\n'));
		} else {
			lines.push(`${role}: ${body}`);
		}
	}
	let prompt = lines.join('\n\n');
	if (tools && tools.length) {
		const toolDefs = tools.map((t) => ({
			type: 'function',
			function: { name: t.name, description: t.description, parameters: t.inputSchema ?? {} },
		}));
		prompt += `\n\nAvailable tools:\n${JSON.stringify(toolDefs)}\n${TOOL_INSTRUCTION}`;
	}
	return prompt;
}
