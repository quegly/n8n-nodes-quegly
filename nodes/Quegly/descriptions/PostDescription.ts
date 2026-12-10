import type { INodeProperties } from 'n8n-workflow';
import { PLATFORMS } from '../GenericFunctions';

const forPost = (operation: string[]) => ({ show: { resource: ['post'], operation } });

const accountSettingsField: INodeProperties = {
	displayName: 'Account Settings (JSON)',
	name: 'accountSettings',
	type: 'json',
	default: '{}',
	description:
		'Settings for single accounts, keyed by account ID, with the same fields as Platform Settings for that account\'s platform. An account listed here uses only these, so include every setting it needs. See <a href="https://quegly.com/developers/posts">the docs</a>.',
};

const platformSettingsField: INodeProperties = {
	displayName: 'Platform Settings (JSON)',
	name: 'platformSettings',
	type: 'json',
	default: '{}',
	placeholder: 'e.g. { "tiktok": { "privacy_level": "PUBLIC_TO_EVERYONE" } }',
	description:
		'Settings for each platform, keyed by platform, such as a caption of its own. The Pinterest, TikTok and YouTube fields here are added to these. See <a href="https://quegly.com/developers/platforms">the platform docs</a>.',
};

const pinterestBoardField: INodeProperties = {
	displayName: 'Pinterest Board Name or ID',
	name: 'pinterestBoardId',
	type: 'options',
	typeOptions: {
		loadOptionsMethod: 'getPinterestBoards',
		loadOptionsDependsOn: ['workspace.value'],
	},
	default: '',
	description:
		'The board the Pin goes on. Every post to Pinterest needs one. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
};

const platformExtraFields: INodeProperties[] = [
	{
		displayName: 'TikTok Privacy',
		name: 'tiktokPrivacyLevel',
		type: 'options',
		options: [
			{ name: 'Everyone', value: 'PUBLIC_TO_EVERYONE' },
			{ name: 'Followers', value: 'FOLLOWER_OF_CREATOR' },
			{ name: 'Friends', value: 'MUTUAL_FOLLOW_FRIENDS' },
			{ name: 'Only Me', value: 'SELF_ONLY' },
		],
		default: 'PUBLIC_TO_EVERYONE',
		description: 'Who can see the post on TikTok. Every post to TikTok needs one.',
	},
	{
		displayName: 'YouTube Privacy',
		name: 'youtubePrivacyStatus',
		type: 'options',
		options: [
			{ name: 'Private', value: 'private' },
			{ name: 'Public', value: 'public' },
			{ name: 'Unlisted', value: 'unlisted' },
		],
		default: 'public',
		description: 'Who can see the video on YouTube',
	},
	{
		displayName: 'YouTube Title',
		name: 'youtubeTitle',
		type: 'string',
		default: '',
		description: 'The video title, up to 100 characters. Without one, the caption starts it.',
	},
];

export const postOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['post'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Schedule, publish or save a post as a draft',
				action: 'Create a post',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete a post that has not gone out yet',
				action: 'Delete a post',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a post with the status on each platform',
				action: 'Get a post',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the posts scheduled in a date range',
				action: 'Get many posts',
			},
			{
				name: 'Publish Now',
				value: 'publishNow',
				description: 'Publish a scheduled post right away',
				action: 'Publish a post now',
			},
			{
				name: 'Retry',
				value: 'retry',
				description: 'Publish a post again on the platforms where it failed',
				action: 'Retry a post',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Change a scheduled post or a draft',
				action: 'Update a post',
			},
		],
		default: 'create',
	},
];

export const postFields: INodeProperties[] = [
	// ── Create ───────────────────────────────────────────────────────────
	{
		displayName: 'Account Names or IDs',
		name: 'accountIds',
		type: 'multiOptions',
		typeOptions: {
			loadOptionsMethod: 'getAccounts',
			loadOptionsDependsOn: ['workspace.value'],
		},
		required: true,
		default: [],
		displayOptions: forPost(['create']),
		description:
			'The accounts the post goes to: one post goes out to every one of them. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'When',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Publish Now', value: 'now' },
			{ name: 'Save as Draft', value: 'draft' },
			{ name: 'Schedule', value: 'schedule' },
		],
		default: 'schedule',
		displayOptions: forPost(['create']),
		description: 'When the post goes out',
	},
	{
		displayName: 'Scheduled For',
		name: 'scheduledAt',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['post'], operation: ['create'], type: ['schedule'] } },
		description:
			"When the post goes out, up to 90 days ahead. A time without its own offset is read in the workflow's time zone.",
	},
	{
		displayName: 'Caption',
		name: 'caption',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: forPost(['create']),
		description:
			'The text of the post, up to 5,000 characters. Each platform also has its own limit (X takes 280).',
	},
	{
		displayName: 'Media IDs',
		name: 'mediaIds',
		type: 'string',
		default: '',
		placeholder: 'e.g. e639003b-f727-4a1e-87bd-74a2c48ae41e',
		displayOptions: forPost(['create']),
		description:
			'IDs from the Upload operations, separated by commas: 1 to 10 photos or 1 video, never both. Instagram, TikTok, YouTube and Pinterest need media to schedule or publish (a draft can be saved without it).',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: forPost(['create']),
		options: [
			accountSettingsField,
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				description:
					'Any text up to 255 characters. Sending the same key again returns the first post instead of making a second one.',
			},
			pinterestBoardField,
			platformSettingsField,
			...platformExtraFields,
		],
	},

	// ── Get, Delete, Publish Now, Retry, Update ──────────────────────────
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 0f8b9a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b',
		displayOptions: forPost(['get', 'delete', 'publishNow', 'retry', 'update']),
	},

	// ── Get Many ─────────────────────────────────────────────────────────
	{
		displayName: 'From',
		name: 'startDate',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: forPost(['getAll']),
		description: 'Start of the range, by the time each post is scheduled for',
	},
	{
		displayName: 'To',
		name: 'endDate',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: forPost(['getAll']),
		description: 'End of the range, by the time each post is scheduled for',
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: forPost(['getAll']),
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { resource: ['post'], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: forPost(['getAll']),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				options: [
					{ name: 'Failed', value: 'failed' },
					{ name: 'Incomplete', value: 'incomplete' },
					{ name: 'Partly Published', value: 'partial' },
					{ name: 'Posting', value: 'posting' },
					{ name: 'Published', value: 'posted' },
					{ name: 'Scheduled', value: 'scheduled' },
				],
				default: [],
				description: 'Only posts with one of these statuses',
			},
		],
	},

	// ── Retry ────────────────────────────────────────────────────────────
	{
		displayName: 'Options',
		name: 'retryOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: forPost(['retry']),
		options: [
			{
				displayName: 'Platforms',
				name: 'platforms',
				type: 'multiOptions',
				options: PLATFORMS,
				default: [],
				description:
					'Retry only these platforms. Leave empty to retry every failed platform that has tries left.',
			},
		],
	},

	// ── Update ───────────────────────────────────────────────────────────
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: forPost(['update']),
		options: [
			{
				displayName: 'Account Names or IDs',
				name: 'accountIds',
				type: 'multiOptions',
				typeOptions: {
					loadOptionsMethod: 'getAccounts',
					loadOptionsDependsOn: ['workspace.value'],
				},
				default: [],
				description:
					'The accounts the post goes to: one post goes out to every one of them. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			accountSettingsField,
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				description: 'The text of the post',
			},
			{
				displayName: 'Media IDs',
				name: 'mediaIds',
				type: 'string',
				default: '',
				description: 'IDs from the Upload operations, separated by commas. Replaces the media.',
			},
			pinterestBoardField,
			{
				...platformSettingsField,
				description:
					"Replaces all of the post's platform settings, so include every one it should keep (Get returns them). The Pinterest, TikTok and YouTube fields here are added to these.",
			},
			{
				displayName: 'Scheduled For',
				name: 'scheduledAt',
				type: 'dateTime',
				default: '',
				description:
					"When the post goes out. A time without its own offset is read in the workflow's time zone.",
			},
			...platformExtraFields,
		],
	},
];
