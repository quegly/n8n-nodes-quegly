// Programmatic rather than declarative: posts need their time turned into UTC in the workflow's
// time zone, the Pinterest, TikTok and YouTube fields merged into the platform settings JSON,
// and Upload sends a binary file as multipart form data.
import type {
	IDataObject,
	IExecuteFunctions,
	INode,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	getAccounts,
	getPinterestAccounts,
	getPinterestBoards,
	queglyApiRequest,
	queglyErrorMessage,
	searchWorkspaces,
	toIdList,
	toJsonObject,
	toUtcIso,
	workspaceLocator,
} from './GenericFunctions';
import { mediaFields, mediaOperations } from './descriptions/MediaDescription';
import {
	accountFields,
	accountOperations,
	analyticsFields,
	analyticsOperations,
	pinterestBoardFields,
	pinterestBoardOperations,
	workspaceFields,
	workspaceOperations,
} from './descriptions/OtherDescriptions';
import { postFields, postOperations } from './descriptions/PostDescription';

const pathId = (value: string) => encodeURIComponent(value.trim());

export class Quegly implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Quegly',
		name: 'quegly',
		icon: { light: 'file:../../icons/quegly.svg', dark: 'file:../../icons/quegly.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Schedule and publish posts to Instagram, TikTok, YouTube, Facebook, X, Threads, LinkedIn, Bluesky, Pinterest and Telegram',
		defaults: {
			name: 'Quegly',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'queglyApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Analytics', value: 'analytics' },
					{ name: 'Media', value: 'media' },
					{ name: 'Pinterest Board', value: 'pinterestBoard' },
					{ name: 'Post', value: 'post' },
					{ name: 'Workspace', value: 'workspace' },
				],
				default: 'post',
			},
			...accountOperations,
			...analyticsOperations,
			...mediaOperations,
			...pinterestBoardOperations,
			...postOperations,
			...workspaceOperations,
			{
				...workspaceLocator,
				displayOptions: { hide: { resource: ['workspace'] } },
			},
			...accountFields,
			...analyticsFields,
			...mediaFields,
			...pinterestBoardFields,
			...postFields,
			...workspaceFields,
		],
	};

	methods = {
		listSearch: {
			searchWorkspaces,
		},
		loadOptions: {
			getAccounts,
			getPinterestAccounts,
			getPinterestBoards,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const timeZone = this.getTimezone();

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const workspaceId =
					resource === 'workspace'
						? undefined
						: (this.getNodeParameter('workspace', i, '', { extractValue: true }) as string);

				let data: IDataObject | IDataObject[];

				if (resource === 'post') {
					data = await runPost.call(this, operation, i, workspaceId as string, timeZone);
				} else if (resource === 'media') {
					data = await runMedia.call(this, operation, i, workspaceId as string);
				} else if (resource === 'account') {
					const response = await queglyApiRequest.call(this, 'GET', '/accounts', workspaceId);
					let accounts = (response.accounts as IDataObject[]) ?? [];
					const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
					if (filters.platform) accounts = accounts.filter((a) => a.platform === filters.platform);
					data = limitResults.call(this, accounts, i);
				} else if (resource === 'workspace') {
					const response = await queglyApiRequest.call(this, 'GET', '/workspaces');
					data = limitResults.call(this, (response.workspaces as IDataObject[]) ?? [], i);
				} else if (resource === 'pinterestBoard') {
					const options = this.getNodeParameter('boardOptions', i, {}) as IDataObject;
					const accountId = (options.pinterestAccountId as string) || undefined;
					if (operation === 'create') {
						const body: IDataObject = { name: this.getNodeParameter('name', i) as string };
						if (accountId) body.account_id = accountId;
						const response = await queglyApiRequest.call(
							this,
							'POST',
							'/pinterest/boards',
							workspaceId,
							body,
						);
						data = (response.board as IDataObject) ?? response;
					} else {
						const response = await queglyApiRequest.call(
							this,
							'GET',
							'/pinterest/boards',
							workspaceId,
							undefined,
							accountId ? { account_id: accountId } : undefined,
						);
						data = limitResults.call(this, (response.boards as IDataObject[]) ?? [], i);
					}
				} else if (resource === 'analytics') {
					if (operation === 'getPost') {
						const postId = this.getNodeParameter('postId', i) as string;
						data = await queglyApiRequest.call(
							this,
							'GET',
							`/analytics/post/${pathId(postId)}`,
							workspaceId,
						);
					} else if (operation === 'refresh') {
						data = await queglyApiRequest.call(this, 'POST', '/analytics/refresh', workspaceId, {});
					} else {
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
						const qs: IDataObject = {};
						if (filters.startDate) qs.start_date = toUtcIso(filters.startDate, timeZone);
						if (filters.endDate) qs.end_date = toUtcIso(filters.endDate, timeZone);
						const response = await queglyApiRequest.call(
							this,
							'GET',
							'/analytics',
							workspaceId,
							undefined,
							qs,
						);
						data = limitResults.call(this, (response.posts as IDataObject[]) ?? [], i);
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown resource: ${resource}`, {
						itemIndex: i,
					});
				}

				returnData.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(data), {
						itemData: { item: i },
					}),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: queglyErrorMessage(error) ?? (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				// Both error classes hand back the same error when given one of their own.
				const apiMessage = queglyErrorMessage(error);
				if (error instanceof NodeApiError && apiMessage) error.message = apiMessage;
				if (
					error instanceof NodeApiError ||
					apiMessage ||
					(error as { response?: unknown }).response
				) {
					throw new NodeApiError(this.getNode(), error as JsonObject, {
						itemIndex: i,
						message: apiMessage,
					});
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

function limitResults(this: IExecuteFunctions, results: IDataObject[], i: number): IDataObject[] {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	if (returnAll) return results;
	const limit = this.getNodeParameter('limit', i, 50) as number;
	return results.slice(0, limit);
}

/** Merges the Pinterest, TikTok and YouTube fields into the platform settings JSON. */
function buildPlatformSettings(node: INode, fields: IDataObject): IDataObject | undefined {
	const settings = toJsonObject(node, fields.platformSettings, 'Platform Settings') ?? {};
	const merge = (platform: string, key: string, value: unknown) => {
		if (value === undefined || value === '') return;
		settings[platform] = { ...((settings[platform] as IDataObject) ?? {}), [key]: value };
	};
	merge('pinterest', 'board_id', fields.pinterestBoardId);
	merge('tiktok', 'privacy_level', fields.tiktokPrivacyLevel);
	merge('youtube', 'youtube_privacy_status', fields.youtubePrivacyStatus);
	merge('youtube', 'title', fields.youtubeTitle);
	return Object.keys(settings).length ? settings : undefined;
}

async function runPost(
	this: IExecuteFunctions,
	operation: string,
	i: number,
	workspaceId: string,
	timeZone: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'create') {
		const type = this.getNodeParameter('type', i) as string;
		const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
		const body: IDataObject = {
			type,
			account_ids: toIdList(this.getNodeParameter('accountIds', i)),
		};
		if (type === 'schedule') {
			body.scheduled_at = toUtcIso(this.getNodeParameter('scheduledAt', i), timeZone);
		}
		const caption = this.getNodeParameter('caption', i, '') as string;
		if (caption) body.caption = caption;
		const mediaIds = toIdList(this.getNodeParameter('mediaIds', i, ''));
		if (mediaIds.length) body.media_ids = mediaIds;
		const platformSettings = buildPlatformSettings(this.getNode(), fields);
		if (platformSettings) body.platform_settings = platformSettings;
		const accountSettings = toJsonObject(
			this.getNode(),
			fields.accountSettings,
			'Account Settings',
		);
		if (accountSettings) body.account_settings = accountSettings;
		const idempotencyKey = fields.idempotencyKey as string | undefined;
		return await queglyApiRequest.call(
			this,
			'POST',
			'/posts',
			workspaceId,
			body,
			undefined,
			idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
		);
	}

	if (operation === 'getAll') {
		const qs = {
			start_date: toUtcIso(this.getNodeParameter('startDate', i), timeZone),
			end_date: toUtcIso(this.getNodeParameter('endDate', i), timeZone),
		};
		const response = await queglyApiRequest.call(this, 'GET', '/posts', workspaceId, undefined, qs);
		let posts = (response.posts as IDataObject[]) ?? [];
		const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
		const statuses = (filters.status as string[]) ?? [];
		if (statuses.length) posts = posts.filter((post) => statuses.includes(post.status as string));
		return limitResults.call(this, posts, i);
	}

	const postId = pathId(this.getNodeParameter('postId', i) as string);

	if (operation === 'get') {
		return await queglyApiRequest.call(this, 'GET', `/posts/${postId}`, workspaceId);
	}
	if (operation === 'delete') {
		return await queglyApiRequest.call(this, 'DELETE', `/posts/${postId}`, workspaceId);
	}
	if (operation === 'publishNow') {
		return await queglyApiRequest.call(
			this,
			'POST',
			`/posts/${postId}/publish-now`,
			workspaceId,
			{},
		);
	}
	if (operation === 'retry') {
		const options = this.getNodeParameter('retryOptions', i, {}) as IDataObject;
		const platforms = (options.platforms as string[]) ?? [];
		return await queglyApiRequest.call(
			this,
			'POST',
			`/posts/${postId}/retry`,
			workspaceId,
			platforms.length ? { platforms } : {},
		);
	}
	if (operation === 'update') {
		const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
		const body: IDataObject = {};
		if (fields.caption !== undefined) body.caption = fields.caption;
		if (fields.scheduledAt) body.scheduled_at = toUtcIso(fields.scheduledAt, timeZone);
		if (fields.mediaIds !== undefined) body.media_ids = toIdList(fields.mediaIds);
		if (fields.accountIds !== undefined) body.account_ids = toIdList(fields.accountIds);
		const platformSettings = buildPlatformSettings(this.getNode(), fields);
		if (platformSettings) body.platform_settings = platformSettings;
		const accountSettings = toJsonObject(
			this.getNode(),
			fields.accountSettings,
			'Account Settings',
		);
		if (accountSettings) body.account_settings = accountSettings;
		if (!Object.keys(body).length) {
			throw new NodeOperationError(this.getNode(), 'Add at least one field to update', {
				itemIndex: i,
			});
		}
		return await queglyApiRequest.call(this, 'PUT', `/posts/${postId}`, workspaceId, body);
	}

	throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, { itemIndex: i });
}

async function runMedia(
	this: IExecuteFunctions,
	operation: string,
	i: number,
	workspaceId: string,
): Promise<IDataObject> {
	if (operation === 'uploadFromUrl') {
		const options = this.getNodeParameter('uploadOptions', i, {}) as IDataObject;
		const body: IDataObject = { url: this.getNodeParameter('url', i) as string };
		if (options.filename) body.filename = options.filename;
		return await queglyApiRequest.call(this, 'POST', '/upload-from-url', workspaceId, body);
	}

	if (operation === 'upload') {
		const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
		const binary = this.helpers.assertBinaryData(i, binaryPropertyName);
		const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);
		const fileName = (binary.fileName ?? 'upload').replace(/["\r\n]/g, '');
		const mimeType = binary.mimeType || 'application/octet-stream';
		const boundary = `----n8nQuegly${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
		const body = Buffer.concat([
			Buffer.from(
				`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`,
			),
			buffer,
			Buffer.from(`\r\n--${boundary}--\r\n`),
		]);
		return await queglyApiRequest.call(this, 'POST', '/upload', workspaceId, body, undefined, {
			'Content-Type': `multipart/form-data; boundary=${boundary}`,
		});
	}

	const mediaId = pathId(this.getNodeParameter('mediaId', i) as string);

	if (operation === 'setCover') {
		const url = this.getNodeParameter('coverUrl', i) as string;
		return await queglyApiRequest.call(this, 'POST', `/media/${mediaId}/thumbnail`, workspaceId, {
			url,
		});
	}
	if (operation === 'removeCover') {
		return await queglyApiRequest.call(this, 'DELETE', `/media/${mediaId}/thumbnail`, workspaceId);
	}

	throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, { itemIndex: i });
}
