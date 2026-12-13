import { execFile } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

export interface ModelRef {
	id: string;
	providerID: string;
}

export interface ModelConfig {
	id: string;
	name: string;
	providerID?: string;
}

let resolvedBinary: string | undefined;

export function opencodeBinary(): string {
	if (resolvedBinary) {
		return resolvedBinary;
	}
	const configured = vscode.workspace.getConfiguration('claudeCodeCopilot').get<string>('opencodePath', '');
	if (configured && configured.trim()) {
		resolvedBinary = configured.trim();
		return resolvedBinary;
	}
	const home = os.homedir();
	const candidates = [
		path.join(home, '.opencode', 'bin', 'opencode'),
		'/opt/homebrew/bin/opencode',
		'/usr/local/bin/opencode',
		path.join(home, '.local', 'bin', 'opencode'),
	];
	for (const c of candidates) {
		try {
			if (fs.existsSync(c)) {
				resolvedBinary = c;
				return resolvedBinary;
			}
		} catch {
			// ignore
		}
	}
	resolvedBinary = 'opencode';
	return resolvedBinary;
}

export function configuredModels(): ModelConfig[] {
	const raw = vscode.workspace.getConfiguration('claudeCodeCopilot').get<ModelConfig[]>('models', []);
	if (Array.isArray(raw) && raw.length) {
		return raw.filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string');
	}
	return [
		{ id: 'sonnet', name: 'Claude Sonnet 5 (Claude Code)', providerID: 'claude-agent' },
		{ id: 'haiku', name: 'Claude Haiku 5.5 (Claude Code)', providerID: 'claude-agent' },
		{ id: 'opus', name: 'Claude Opus 5 (Claude Code)', providerID: 'claude-agent' },
	];
}

function runOpencodeApi(args: string[], timeoutMs: number, apiKey?: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const env: NodeJS.ProcessEnv = { ...process.env };
		if (apiKey) {
			env.OPENCODE_API_KEY = apiKey;
		}
		execFile(opencodeBinary(), args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024, env }, (err, stdout, stderr) => {
			if (err) {
				reject(new Error(`opencode failed: ${(stderr || stdout || err.message).slice(0, 500)}`));
				return;
			}
			resolve(stdout);
		});
	});
}

export async function generateText(prompt: string, model: ModelRef, apiKey?: string): Promise<string> {
	const payload = JSON.stringify({ prompt, model: { id: model.id, providerID: model.providerID } });
	const stdout = await runOpencodeApi(
		['api', 'POST', '/api/experimental/generate/text', '--data', payload],
		600_000,
		apiKey
	);
	const data = JSON.parse(stdout) as { data?: { text?: string } };
	const text = data?.data?.text;
	if (typeof text !== 'string') {
		throw new Error(`Unexpected opencode response: ${stdout.slice(0, 500)}`);
	}
	return text;
}

export async function listClaudeAgentModels(apiKey?: string): Promise<ModelConfig[]> {
	try {
		const stdout = await runOpencodeApi(['api', 'GET', '/api/model'], 30_000, apiKey);
		const data = JSON.parse(stdout) as { data?: Array<Record<string, unknown>> };
		const rows = Array.isArray(data?.data) ? data.data : [];
		const models: ModelConfig[] = [];
		for (const row of rows) {
			if (row.providerID !== 'claude-agent') {
				continue;
			}
			const id = typeof row.id === 'string' ? row.id : typeof row.modelID === 'string' ? row.modelID : undefined;
			const name = typeof row.name === 'string' ? row.name : id;
			if (id && name) {
				models.push({ id, name: `${name} (Claude Code)`, providerID: 'claude-agent' });
			}
		}
		return models;
	} catch {
		return [];
	}
}
