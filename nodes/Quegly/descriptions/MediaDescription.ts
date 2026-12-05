import type { INodeProperties } from 'n8n-workflow';

const forMedia = (operation: string[]) => ({ show: { resource: ['media'], operation } });

export const mediaOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['media'] } },
		options: [
			{
				name: 'Remove Video Cover',
				value: 'removeCover',
				description: "Remove a video's cover picture",
				action: 'Remove a video cover',
			},
			{
				name: 'Set Video Cover',
				value: 'setCover',
				description: 'Set the cover picture of a video from a link',
				action: 'Set a video cover',
			},
			{
				name: 'Upload',
				value: 'upload',
				description: 'Upload a photo or video from a binary field',
				action: 'Upload a file',
			},
			{
				name: 'Upload From URL',
				value: 'uploadFromUrl',
				description: 'Upload a photo or video from a public link',
				action: 'Upload a file from a URL',
			},
		],
		default: 'uploadFromUrl',
	},
];

export const mediaFields: INodeProperties[] = [
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		displayOptions: forMedia(['upload']),
		hint: 'The name of the input binary field that holds the file',
		description: 'JPEG or PNG photos up to 25 MB, or MP4 or MOV videos up to 500 MB',
	},
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/photo.jpg',
		displayOptions: forMedia(['uploadFromUrl']),
		description:
			'A public link to a JPEG or PNG photo, or an MP4 or MOV video. Quegly downloads it.',
	},
	{
		displayName: 'Options',
		name: 'uploadOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: forMedia(['uploadFromUrl']),
		options: [
			{
				displayName: 'File Name',
				name: 'filename',
				type: 'string',
				default: '',
				placeholder: 'e.g. summer-sale.jpg',
				description: 'Without one, the name comes from the link',
			},
		],
	},
	{
		displayName: 'Media ID',
		name: 'mediaId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. e639003b-f727-4a1e-87bd-74a2c48ae41e',
		displayOptions: forMedia(['setCover', 'removeCover']),
		description: 'The ID of an uploaded video',
	},
	{
		displayName: 'Cover URL',
		name: 'coverUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/cover.jpg',
		displayOptions: forMedia(['setCover']),
		description:
			'A public link to a JPEG or PNG up to 5 MB. Instagram and YouTube use it as the cover, and scheduled posts with this video get it too.',
	},
];
