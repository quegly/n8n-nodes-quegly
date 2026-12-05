import type { INodeProperties } from 'n8n-workflow';
import { PLATFORMS } from '../GenericFunctions';

const returnAllAndLimit = (resource: string, operation: string): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { resource: [resource], operation: [operation] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { resource: [resource], operation: [operation], returnAll: [false] } },
		description: 'Max number of results to return',
	},
];

// ── Account ──────────────────────────────────────────────────────────────

export const accountOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: "Get the workspace's connected social accounts",
				action: 'Get many accounts',
			},
		],
		default: 'getAll',
	},
];

export const accountFields: INodeProperties[] = [
	...returnAllAndLimit('account', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['account'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Platform',
				name: 'platform',
				type: 'options',
				options: PLATFORMS,
				default: 'instagram',
				description: 'Only accounts on this platform',
			},
		],
	},
];

// ── Workspace ────────────────────────────────────────────────────────────

export const workspaceOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['workspace'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the workspaces the API key can use',
				action: 'Get many workspaces',
			},
		],
		default: 'getAll',
	},
];

export const workspaceFields: INodeProperties[] = [...returnAllAndLimit('workspace', 'getAll')];

// ── Pinterest Board ──────────────────────────────────────────────────────

const pinterestAccountField: INodeProperties = {
	displayName: 'Pinterest Account Name or ID',
	name: 'pinterestAccountId',
	type: 'options',
	typeOptions: {
		loadOptionsMethod: 'getPinterestAccounts',
		loadOptionsDependsOn: ['workspace.value'],
	},
	default: '',
	description:
		'Needed only when the workspace has more than one Pinterest account. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
};

export const pinterestBoardOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['pinterestBoard'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Make a public board on the Pinterest account',
				action: 'Create a board',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: "Get the Pinterest account's boards",
				action: 'Get many boards',
			},
		],
		default: 'getAll',
	},
];

export const pinterestBoardFields: INodeProperties[] = [
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. Summer Recipes',
		displayOptions: { show: { resource: ['pinterestBoard'], operation: ['create'] } },
		description: 'The name of the new board',
	},
	...returnAllAndLimit('pinterestBoard', 'getAll'),
	{
		displayName: 'Options',
		name: 'boardOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['pinterestBoard'] } },
		options: [pinterestAccountField],
	},
];

// ── Analytics ────────────────────────────────────────────────────────────

export const analyticsOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['analytics'] } },
		options: [
			{
				name: 'Get for Post',
				value: 'getPost',
				description: 'Get the numbers of one published post on each platform',
				action: 'Get analytics for a post',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get every published post in a date range with its numbers',
				action: 'Get many post analytics',
			},
			{
				name: 'Refresh',
				value: 'refresh',
				description: 'Fetch fresh numbers from the platforms, ready within the hour',
				action: 'Refresh analytics',
			},
		],
		default: 'getAll',
	},
];

export const analyticsFields: INodeProperties[] = [
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 0f8b9a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b',
		displayOptions: { show: { resource: ['analytics'], operation: ['getPost'] } },
	},
	...returnAllAndLimit('analytics', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['analytics'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'From',
				name: 'startDate',
				type: 'dateTime',
				default: '',
				description: 'Start of the range. Without one, 30 days ago.',
			},
			{
				displayName: 'To',
				name: 'endDate',
				type: 'dateTime',
				default: '',
				description: 'End of the range. Without one, now.',
			},
		],
	},
];
