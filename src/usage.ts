import { execFile } from 'child_process';

interface UsageBlock {
	utilization?: number;
	utilization_precise?: number;
	resets_at?: string;
}

interface OAuthUsage {
	five_hour?: UsageBlock | null;
	seven_day?: UsageBlock | null;
}

let cache: { at: number; line: string } | null = null;
let inflight: Promise<string> | null = null;

function execFileText(file: string, args: string[], timeoutMs: number): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile(file, args, { timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
			if (err) {
				reject(new Error((stderr || stdout || err.message).slice(0, 300)));
				return;
			}
			resolve(stdout);
		});
	});
}

function fmtBlock(block: UsageBlock | null | undefined): string {
	if (!block) {
		return 'n/a';
	}
	const pct = block.utilization_precise ?? block.utilization;
	if (typeof pct !== 'number') {
		return 'n/a';
	}
	const resets = block.resets_at ?? '';
	let when = '';
	if (resets) {
		const d = new Date(resets);
		if (!Number.isNaN(d.getTime())) {
			const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
			const date = d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
			when = `${date} ${time}`;
		}
	}
	return `${Math.round(pct)}% used${when ? ` (resets ${when})` : ''}`;
}

async function fetchUsageLine(): Promise<string> {
	const raw = await execFileText('security', ['find-generic-password', '-s', 'Claude Code-credentials', '-w'], 15_000);
	const cred = JSON.parse(raw) as { claudeAiOauth?: { accessToken?: string } };
	const token = cred?.claudeAiOauth?.accessToken ?? '';
	if (!token) {
		throw new Error('No Claude OAuth token in Keychain');
	}
	const stdout = await execFileText(
		'curl',
		[
			'-s', '--max-time', '15',
			'https://api.anthropic.com/api/oauth/usage',
			'-H', `Authorization: Bearer ${token}`,
			'-H', 'anthropic-beta: oauth-2025-04-20',
			'-H', 'Content-Type: application/json',
		],
		20_000
	);
	const usage = JSON.parse(stdout) as OAuthUsage;
	return `Claude usage — 5h: ${fmtBlock(usage.five_hour)} · 7d: ${fmtBlock(usage.seven_day)}`;
}

export function fetchClaudeUsageLine(): Promise<string> {
	const now = Date.now();
	if (cache && now - cache.at < 60_000) {
		return Promise.resolve(cache.line);
	}
	if (inflight) {
		return inflight;
	}
	inflight = fetchUsageLine()
		.then((line) => {
			cache = { at: Date.now(), line };
			return line;
		})
		.catch((e: unknown) => {
			const line = `Claude usage unavailable (${e instanceof Error ? e.message : String(e)})`;
			cache = { at: Date.now(), line };
			return line;
		})
		.finally(() => {
			inflight = null;
		});
	return inflight;
}
