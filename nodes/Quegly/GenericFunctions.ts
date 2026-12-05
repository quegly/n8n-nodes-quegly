import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INode,
	INodeListSearchResult,
	INodePropertyOptions,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

export const BASE_URL = 'https://api.quegly.com/v1';

export const PLATFORMS: INodePropertyOptions[] = [
	{ name: 'Bluesky', value: 'bluesky' },
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Instagram', value: 'instagram' },
	{ name: 'LinkedIn', value: 'linkedin' },
	{ name: 'Pinterest', value: 'pinterest' },
	{ name: 'Telegram', value: 'telegram' },
	{ name: 'Threads', value: 'threads' },
	{ name: 'TikTok', value: 'tiktok' },
	{ name: 'X', value: 'x' },
	{ name: 'YouTube', value: 'youtube' },
];

type QueglyContext = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

/**
 * One call to the Quegly API. `workspaceId` goes out as the X-Workspace-Id header when it is
 * set: a key for all workspaces needs it, and a key for one workspace accepts its own.
 */
export async function queglyApiRequest(
	this: QueglyContext,
	method: IHttpRequestMethods,
	path: string,
	workspaceId?: string,
	body?: IDataObject | Buffer,
	qs?: IDataObject,
	extraHeaders?: IDataObject,
): Promise<IDataObject> {
	const headers: IDataObject = { Accept: 'application/json', ...extraHeaders };
	if (workspaceId) headers['X-Workspace-Id'] = workspaceId;

	const options: IHttpRequestOptions = {
		method,
		baseURL: BASE_URL,
		url: path,
		headers,
		qs,
		json: !(body instanceof Buffer),
	};
	if (body !== undefined) options.body = body;

	return (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'queglyApi',
		options,
	)) as IDataObject;
}

/** The Quegly error message inside a failed request, when there is one. */
export function queglyErrorMessage(error: unknown): string | undefined {
	const e = error as {
		response?: { body?: unknown; data?: unknown };
		cause?: { response?: { body?: unknown; data?: unknown } };
	};
	for (const candidate of [
		e?.response?.body,
		e?.response?.data,
		e?.cause?.response?.body,
		e?.cause?.response?.data,
	]) {
		let value = candidate;
		if (typeof value === 'string') {
			try {
				value = JSON.parse(value);
			} catch {
				continue;
			}
		}
		const inner = (value as { error?: { message?: unknown; field?: unknown } })?.error;
		if (inner && typeof inner.message === 'string') {
			return typeof inner.field === 'string' ? `${inner.message} (${inner.field})` : inner.message;
		}
	}
	return undefined;
}

/** Offset of `timeZone` from UTC at the instant `utcMs`, in milliseconds. */
function timeZoneOffsetMs(utcMs: number, timeZone: string): number {
	const format = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	});
	const parts: Record<string, number> = {};
	for (const part of format.formatToParts(new Date(utcMs))) {
		if (part.type !== 'literal') parts[part.type] = Number(part.value);
	}
	const asUtc = Date.UTC(
		parts.year,
		parts.month - 1,
		parts.day,
		parts.hour,
		parts.minute,
		parts.second,
	);
	return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Turns a date from n8n into the ISO 8601 UTC time Quegly takes. A time without its own offset
 * (what n8n's date picker gives) is read in the workflow's time zone.
 */
export function toUtcIso(value: unknown, timeZone: string): string {
	if (value instanceof Date) return value.toISOString();
	if (value && typeof value === 'object') {
		const luxon = value as { toUTC?: () => { toISO: () => string } };
		if (typeof luxon.toUTC === 'function') return luxon.toUTC().toISO();
	}
	const text = String(value ?? '').trim();
	if (!text) throw new Error('A date is required');

	const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
	const wall =
		/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/.exec(text);
	if (!hasZone && wall) {
		const [, y, mo, d, h = '0', mi = '0', s = '0', ms = '0'] = wall;
		const guess = Date.UTC(
			Number(y),
			Number(mo) - 1,
			Number(d),
			Number(h),
			Number(mi),
			Number(s),
			Number(ms.padEnd(3, '0')),
		);
		const firstOffset = timeZoneOffsetMs(guess, timeZone);
		let utc = guess - firstOffset;
		const secondOffset = timeZoneOffsetMs(utc, timeZone);
		if (secondOffset !== firstOffset) utc = guess - secondOffset;
		return new Date(utc).toISOString();
	}

	const parsed = new Date(text);
	if (Number.isNaN(parsed.getTime())) throw new Error(`"${text}" is not a date`);
	return parsed.toISOString();
}

/** A list of IDs from an array, or from text separated by commas, spaces or new lines. */
export function toIdList(value: unknown): string[] {
	const raw = Array.isArray(value) ? value : String(value ?? '').split(/[\s,]+/);
	return raw.map((id) => String(id).trim()).filter((id) => id.length > 0);
}

/** A JSON object parameter, which n8n may hand over as text or as an object already. */
export function toJsonObject(node: INode, value: unknown, name: string): IDataObject | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	let parsed = value;
	if (typeof value === 'string') {
		try {
			parsed = JSON.parse(value);
		} catch {
			throw new NodeOperationError(node, `${name} is not valid JSON`);
		}
	}
	if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
		throw new NodeOperationError(node, `${name} must be a JSON object`);
	}
	return Object.keys(parsed).length ? (parsed as IDataObject) : undefined;
}

/** The workspaces the key can use, for the Workspace picker. */
export async function searchWorkspaces(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await queglyApiRequest.call(this, 'GET', '/workspaces');
	const workspaces = (response.workspaces as IDataObject[]) ?? [];
	const needle = (filter ?? '').toLowerCase();
	return {
		results: workspaces
			.filter((ws) => !ws.is_archived)
			.filter((ws) => !needle || String(ws.name).toLowerCase().includes(needle))
			.map((ws) => ({
				name: String(ws.name),
				value: String(ws.id),
				url: ws.slug ? `https://quegly.com/${ws.slug as string}` : undefined,
			})),
	};
}

function currentWorkspaceId(this: ILoadOptionsFunctions): string {
	return String(this.getCurrentNodeParameter('workspace', { extractValue: true }) ?? '');
}

function accountLabel(account: IDataObject): string {
	const platform = PLATFORMS.find((p) => p.value === account.platform)?.name ?? account.platform;
	const name = account.account_username ?? account.display_name ?? account.id;
	return `${String(platform)}: ${String(name)}`;
}

/** The workspace's connected accounts, for the Accounts picker. */
export async function getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const workspaceId = currentWorkspaceId.call(this);
	if (!workspaceId) return [];
	const response = await queglyApiRequest.call(this, 'GET', '/accounts', workspaceId);
	return ((response.accounts as IDataObject[]) ?? [])
		.map((account) => ({ name: accountLabel(account), value: String(account.id) }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/** The workspace's Pinterest accounts, for the Pinterest Account picker. */
export async function getPinterestAccounts(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	const workspaceId = currentWorkspaceId.call(this);
	if (!workspaceId) return [];
	const response = await queglyApiRequest.call(this, 'GET', '/accounts', workspaceId);
	return ((response.accounts as IDataObject[]) ?? [])
		.filter((account) => account.platform === 'pinterest')
		.map((account) => ({ name: accountLabel(account), value: String(account.id) }));
}

/** The Pinterest boards of the workspace's Pinterest account, for the Pinterest Board picker. */
export async function getPinterestBoards(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	const workspaceId = currentWorkspaceId.call(this);
	if (!workspaceId) return [];
	const response = await queglyApiRequest.call(this, 'GET', '/pinterest/boards', workspaceId);
	return ((response.boards as IDataObject[]) ?? []).map((board) => ({
		name: String(board.name ?? board.id),
		value: String(board.id),
	}));
}

/** The workspace field every operation but Workspace > Get Many shows. */
export const workspaceLocator = {
	displayName: 'Workspace',
	name: 'workspace',
	type: 'resourceLocator' as const,
	default: { mode: 'list', value: '' },
	required: true,
	description: 'The Quegly workspace to work in',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list' as const,
			typeOptions: {
				searchListMethod: 'searchWorkspaces',
				searchable: true,
			},
		},
		{
			displayName: 'ID',
			name: 'id',
			type: 'string' as const,
			placeholder: 'e.g. b3f1c2d4-5e6a-7b8c-9d0e-1f2a3b4c5d6e',
		},
	],
};
