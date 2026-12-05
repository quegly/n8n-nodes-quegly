// Programmatic: a polling trigger. Quegly sends no webhooks yet, so this asks for the latest
// posts on n8n's schedule and starts the workflow once for each post that reached a chosen status.
import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';

import {
	queglyApiRequest,
	queglyErrorMessage,
	searchWorkspaces,
	workspaceLocator,
} from '../Quegly/GenericFunctions';

const DAY_MS = 24 * 60 * 60 * 1000;
// A post can be retried only on the day it was scheduled, so three days back catches every change.
const LOOKBACK_MS = 3 * DAY_MS;

interface TriggerState {
	statuses?: Record<string, string>;
}

export class QueglyTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Quegly Trigger',
		name: 'queglyTrigger',
		icon: { light: 'file:../../icons/quegly.svg', dark: 'file:../../icons/quegly.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a Quegly post is published or fails',
		defaults: {
			name: 'Quegly Trigger',
		},
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'queglyApi',
				required: true,
			},
		],
		properties: [
			workspaceLocator,
			{
				displayName: 'Trigger On',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{
						name: 'Post Failed',
						value: 'failed',
						description: 'The post failed on every platform',
					},
					{
						name: 'Post Partly Published',
						value: 'partial',
						description: 'The post went out on some platforms and failed on others',
					},
					{
						name: 'Post Published',
						value: 'posted',
						description: 'The post went out on every platform',
					},
				],
				default: ['posted'],
			},
		],
	};

	methods = {
		listSearch: {
			searchWorkspaces,
		},
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const workspaceId = this.getNodeParameter('workspace', '', { extractValue: true }) as string;
		const events = this.getNodeParameter('events', []) as string[];
		const now = Date.now();

		let posts: IDataObject[];
		try {
			const response = await queglyApiRequest.call(this, 'GET', '/posts', workspaceId, undefined, {
				start_date: new Date(now - LOOKBACK_MS).toISOString(),
				end_date: new Date(now + 60 * 1000).toISOString(),
			});
			posts = (response.posts as IDataObject[]) ?? [];
		} catch (error) {
			throw new NodeApiError(this.getNode(), error as JsonObject, {
				message: queglyErrorMessage(error),
			});
		}

		const matching = posts.filter((post) => events.includes(post.status as string));

		if (this.getMode() === 'manual') {
			// A test run shows the latest matching post, so the next nodes have data to map.
			const latest = [...matching].sort((a, b) =>
				String(b.scheduled_at ?? '').localeCompare(String(a.scheduled_at ?? '')),
			)[0];
			return latest ? [this.helpers.returnJsonArray([latest])] : null;
		}

		const state = this.getWorkflowStaticData('node') as TriggerState;
		const previous = state.statuses;
		const statuses: Record<string, string> = {};
		for (const post of posts) statuses[String(post.id)] = String(post.status);
		state.statuses = statuses;

		// The first run only notes where things stand, so turning the workflow on does not
		// start it once for every post already out.
		if (previous === undefined) return null;

		const changed = matching.filter((post) => previous[String(post.id)] !== post.status);
		return changed.length ? [this.helpers.returnJsonArray(changed)] : null;
	}
}
