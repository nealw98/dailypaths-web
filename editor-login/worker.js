// Sign-in helper for the article editor at dailypaths.org/editor/.
//
// The editor saves to GitHub, so it needs you to sign in with GitHub. GitHub
// only completes that sign-in through a small server holding a private key, and
// GitHub Pages can't run one. This Cloudflare Worker is that server. It does
// nothing else: it never stores the sign-in, and it hands it only to the editor
// page on dailypaths.org.
//
// Settings (Cloudflare dashboard > the Worker > Settings > Variables):
//   GITHUB_CLIENT_ID      from the GitHub OAuth app (see README.md)
//   GITHUB_CLIENT_SECRET  from the GitHub OAuth app, saved as a secret
//   SITE_ORIGIN           https://dailypaths.org
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const site = env.SITE_ORIGIN || 'https://dailypaths.org';

    if (url.pathname === '/auth') {
      const state = crypto.randomUUID();
      const github = new URL('https://github.com/login/oauth/authorize');
      github.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
      github.searchParams.set('scope', 'repo');
      github.searchParams.set('state', state);
      github.searchParams.set('redirect_uri', `${url.origin}/callback`);
      return new Response(null, {
        status: 302,
        headers: {
          Location: github.toString(),
          'Set-Cookie': `editor_login_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`,
        },
      });
    }

    if (url.pathname === '/callback') {
      const cookie = request.headers.get('Cookie') || '';
      const expected = cookie.match(/(?:^|;\s*)editor_login_state=([^;]+)/)?.[1];
      const code = url.searchParams.get('code');
      if (!code || !expected || expected !== url.searchParams.get('state')) {
        return page(site, 'error', { message: 'The sign-in expired or did not come from this editor. Close this window and try again.' });
      }
      const reply = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'dailypaths-editor-login' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/callback` }),
      });
      const data = await reply.json().catch(() => ({}));
      if (!data.access_token) return page(site, 'error', { message: data.error_description || 'GitHub did not complete the sign-in.' });
      return page(site, 'success', { token: data.access_token, provider: 'github' });
    }

    return new Response('Daily Paths editor sign-in. Open https://dailypaths.org/editor/ to use the editor.', { status: 404 });
  },
};

// The editor opens this in a pop-up window and waits for a message from it.
function page(site, status, content) {
  const message = JSON.stringify(`authorization:github:${status}:${JSON.stringify(content)}`);
  const html = `<!doctype html><meta charset="utf-8"><title>Signing in…</title><p>Signing in…</p>
<script>
(function () {
  var site = ${JSON.stringify(site)};
  function receive(event) {
    if (event.origin !== site) return;
    window.removeEventListener('message', receive);
    window.opener.postMessage(${message}, site);
  }
  window.addEventListener('message', receive);
  window.opener && window.opener.postMessage('authorizing:github', site);
})();
</script>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': 'editor_login_state=; Path=/; Max-Age=0' } });
}
