export interface ParsedToolCall {
	name: string;
	arguments: Record<string, unknown>;
}

function toArgsObject(args: unknown): Record<string, unknown> {
	if (typeof args === 'string') {
		try {
			const parsed = JSON.parse(args) as unknown;
			return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : { value: args };
		} catch {
			return { value: args };
		}
	}
	if (args && typeof args === 'object') {
		return args as Record<string, unknown>;
	}
	return {};
}

export function parseToolCalls(text: string): ParsedToolCall[] | null {
	let t = (text || '').trim();
	if (t.startsWith('```')) {
		t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
	}
	let obj: unknown = null;
	try {
		obj = JSON.parse(t) as unknown;
	} catch {
		const start = t.indexOf('{');
		const end = t.lastIndexOf('}');
		if (start >= 0 && end > start) {
			try {
				obj = JSON.parse(t.slice(start, end + 1)) as unknown;
			} catch {
				obj = null;
			}
		}
	}
	if (obj && typeof obj === 'object' && 'tool_calls' in (obj as Record<string, unknown>)) {
		const raw = (obj as Record<string, unknown>).tool_calls;
		if (Array.isArray(raw)) {
			const calls: ParsedToolCall[] = [];
			for (const tc of raw) {
				if (tc && typeof tc === 'object') {
					const o = tc as Record<string, unknown>;
					const name = typeof o.name === 'string' ? o.name : undefined;
					if (name) {
						calls.push({ name, arguments: toArgsObject(o.arguments) });
					}
				}
			}
			return calls.length ? calls : null;
		}
	}
	return salvageToolCalls(t);
}

export function salvageToolCalls(t: string): ParsedToolCall[] | null {
	const calls: ParsedToolCall[] = [];
	let idx = 0;
	while (true) {
		const start = t.indexOf('{"name"', idx);
		if (start < 0) {
			break;
		}
		let depth = 0;
		let inStr = false;
		let esc = false;
		let end = -1;
		for (let i = start; i < t.length; i++) {
			const ch = t[i];
			if (inStr) {
				if (esc) {
					esc = false;
				} else if (ch === '\\') {
					esc = true;
				} else if (ch === '"') {
					inStr = false;
				}
			} else {
				if (ch === '"') {
					inStr = true;
				} else if (ch === '{') {
					depth++;
				} else if (ch === '}') {
					depth--;
					if (depth === 0) {
						end = i;
						break;
					}
				}
			}
		}
		if (end < 0) {
			break;
		}
		try {
			const tc = JSON.parse(t.slice(start, end + 1)) as Record<string, unknown>;
			const name = typeof tc.name === 'string' ? tc.name : undefined;
			if (name) {
				calls.push({ name, arguments: toArgsObject(tc.arguments) });
			}
		} catch {
			// skip malformed fragment
		}
		idx = end + 1;
	}
	return calls.length ? calls : null;
}
