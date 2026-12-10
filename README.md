# n8n-nodes-quegly

This is an n8n community node. It lets you use [Quegly](https://quegly.com) in your n8n workflows.

Quegly schedules and publishes social media posts to Instagram, TikTok, YouTube, Facebook, X, Threads,
LinkedIn, Bluesky, Pinterest and Telegram. One post goes out to every account you pick.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n
community nodes documentation. The package name is `n8n-nodes-quegly`.

## Operations

**Quegly** node:

- **Post**: Create (schedule, publish now or save as a draft), Get, Get Many (by date range), Update,
  Delete, Publish Now, Retry (publish again on the platforms where it failed)
- **Media**: Upload (from a binary field), Upload From URL, Set Video Cover, Remove Video Cover
- **Account**: Get Many (the workspace's connected social accounts)
- **Pinterest Board**: Get Many, Create
- **Analytics**: Get for Post, Get Many (every published post in a date range with its numbers), Refresh
- **Workspace**: Get Many

**Quegly Trigger** node: starts a workflow when a post is published, partly published or fails. Quegly
sends no webhooks yet, so the trigger checks for changes on n8n's polling schedule.

The Quegly node can also be used as a tool by n8n's AI Agent.

## Credentials

1. Sign in on [quegly.com](https://quegly.com) and open **Settings**, then **API**.
2. Make an API key. A key for one workspace or a key for all your workspaces both work.
3. In n8n, add a **Quegly API** credential and paste the key.

Each node then asks which **Workspace** to use. Pick it from the list.

Social accounts are connected on quegly.com, on the workspace's Manage page. The API cannot connect them.

The full setup guide is at [quegly.com/developers/n8n](https://quegly.com/developers/n8n).

## Compatibility

Built with n8n's official node tools (n8n Nodes API version 1) for current n8n versions.

## Usage

**Post a photo to several platforms**

1. **Quegly** node, Media > Upload From URL: give the photo's public link. It returns a media `id`.
2. **Quegly** node, Post > Create: pick the accounts, write the caption, and put the `id` from step 1 in
   **Media IDs**. Choose **Schedule** and a time, **Publish Now**, or **Save as Draft**.

Some platforms need a setting of their own:

- **Pinterest**: a board (Additional Fields > Pinterest Board).
- **TikTok**: who can see the post (Additional Fields > TikTok Privacy).
- **Instagram, TikTok, YouTube and Pinterest** need a photo or a video (YouTube a video).

Anything else a platform takes, such as a caption of its own, goes in **Platform Settings (JSON)**. See
the [platform settings docs](https://quegly.com/developers/platforms).

Publishing happens in the background. Use **Post > Get** or the **Quegly Trigger** to see how it went on
each platform.

Times without their own offset are read in the workflow's time zone.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Quegly n8n setup guide](https://quegly.com/developers/n8n)
- [Quegly API documentation](https://quegly.com/developers)
- Support: support@quegly.com or [quegly.com/support](https://quegly.com/support)

## Version history

### 0.1.3

- Analytics > Get Many reads every page: Return All follows the API's pages of 1,000 posts, and Limit
  stops once it has enough. The other Get Many operations (posts, accounts, Pinterest boards,
  workspaces) already get the whole list in one response.
- Post > Create stops with a clear error, before anything is sent, when an Instagram, TikTok, YouTube or
  Pinterest account is chosen without media. Drafts can still be saved without it.

### 0.1.2

The credential's docs link now opens the n8n setup guide (it pointed at a part of a page that does not
exist). The README links to the guide too.

### 0.1.1

Published from GitHub Actions with npm provenance. No changes to the nodes.

### 0.1.0

First release: posts, media, accounts, Pinterest boards, analytics, workspaces, and a trigger for
published and failed posts.
