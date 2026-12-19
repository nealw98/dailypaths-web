# Setting up the article editor

The editor lives at **dailypaths.org/editor/**. It saves articles into `content/`
in this GitHub repository, and the site rebuilds a few minutes after you publish.

It needs a one-time setup so you can sign in with GitHub. GitHub Pages can't run
the small sign-in service itself, so it runs on Cloudflare (free plan is enough).

## 1. Create a GitHub sign-in app

1. Open https://github.com/settings/applications/new
2. Application name: `Daily Paths editor`
3. Homepage URL: `https://dailypaths.org`
4. Authorization callback URL: `https://dailypaths-editor-login.<your-account>.workers.dev/callback`
   (you'll know the exact address after step 2; you can come back and change it)
5. Register, then **Generate a new client secret**. Keep this page open.

## 2. Put the sign-in service on Cloudflare

1. In the Cloudflare dashboard, open **Workers & Pages > Create > Worker**,
   name it `dailypaths-editor-login`, and paste in `editor-login/worker.js`.
2. Under the Worker's **Settings > Variables and Secrets**, add:
   - `GITHUB_CLIENT_ID`: the Client ID from step 1
   - `GITHUB_CLIENT_SECRET`: the client secret from step 1 (choose **Secret**)
   - `SITE_ORIGIN`: `https://dailypaths.org`
3. Copy the Worker's address (for example `https://dailypaths-editor-login.you.workers.dev`).

## 3. Tell the editor where it is

In `editor/config.yml`, replace the `base_url:` address with the Worker's address
from step 2. Make sure the callback URL in the GitHub app (step 1) is that same
address followed by `/callback`.

## Using it

- Open https://dailypaths.org/editor/ and choose **Login with GitHub**.
- **Articles**, **Guides** and **Step essays** list every piece.
- Edit like a word processor. The **+** button adds a story box, safety box,
  checklist, illustration or fold-out list.
- **Save** keeps a draft. In the **Workflow** tab, move it to **Ready**, then
  **Publish**. The site rebuilds within a few minutes.

Note: the repository is public, so a saved draft can be seen on GitHub before it
is published. Keep private material out of drafts.
