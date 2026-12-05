import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class QueglyApi implements ICredentialType {
	name = 'queglyApi';

	displayName = 'Quegly API';

	icon: Icon = { light: 'file:../icons/quegly.svg', dark: 'file:../icons/quegly.svg' };

	documentationUrl = 'https://quegly.com/developers#authentication';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. qgl_...',
			description:
				'Make one on quegly.com under Settings, then API. A key for one workspace or for all of them both work.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.quegly.com/v1',
			url: '/workspaces',
			method: 'GET',
		},
	};
}
