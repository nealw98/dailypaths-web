// Sends ONE reminder to people who signed up for the daily email but have not confirmed their address,
// two days after their confirmation email went out. Nobody ever gets a second reminder.
// Called hourly by a database schedule (see the newsletter_reminder migration) with the secret held in public.newsletter_config.
// Modes (JSON body): {"mode":"preview"} returns the email without sending; {"mode":"test","to":"you@example.com"} sends one copy;
// {"mode":"send"} sends what is due, and only when newsletter_config.reminder_enabled is 'true' and reminder_since is a date.
const SITE = 'https://dailypaths.org';
const WAIT_HOURS = 48;
const MAX_PER_RUN = 50; // anything left over goes out on the next hourly run
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Same look and words as the confirmation email in newsletter-signup.
export function buildReminder(confirmToken: string, unsubscribeToken: string) {
  const link = `${SITE}/email/confirm/?token=${confirmToken}`;
  const unsubscribe = `${SITE}/email/unsubscribe/?token=${unsubscribeToken}`;
  const subject = 'A reminder to confirm your Daily Paths email';
  const text = `Still want the daily reflection?\n\nYou signed up for emails from Daily Paths, but your address hasn't been confirmed yet. Confirm it, and we'll send you a short note with each new daily reflection, with a link to read it on the site.\n\nConfirm your email address by opening this link:\n${link}\n\nIf you didn't sign up, or you've changed your mind, you can ignore this message. This is the only reminder we'll send.\n\nDaily Paths\n\nUnsubscribe: ${unsubscribe}\nPrivacy: ${SITE}/privacy/`;
  const serif = "'Source Serif 4',Georgia,'Times New Roman',serif", sans = "'Public Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
  const face = (family: string, weight: string, file: string) =>
    `@font-face{font-family:${family};font-style:normal;font-weight:${weight};src:url(${SITE}/assets/fonts/${file}) format("woff2");}`;
  const css = face('"Source Serif 4"', '200 900', 'source-serif-4-latin.woff2') + face('"Public Sans"', '100 900', 'public-sans-latin.woff2');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${subject}</title><style>${css}</style></head>`
    + `<body style="margin:0;padding:0;background-color:#ffffff;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff"><tr><td align="center" style="padding:24px 20px 40px 20px;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">`
    + `<tr><td style="padding:0 0 18px 0;border-bottom:1px solid #dde7e4;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>`
    + `<td valign="middle" style="padding-right:10px;"><img src="${SITE}/assets/app-icon.png" width="32" height="32" alt="" border="0" style="display:block;border-radius:7px;"></td>`
    + `<td valign="middle" style="font-family:${serif};font-weight:700;font-size:21px;line-height:28px;letter-spacing:-0.2px;color:#1c2826;">Daily Paths</td></tr></table></td></tr>`
    + `<tr><td style="padding:32px 0 0 0;font-family:${serif};font-weight:600;font-size:28px;line-height:34px;letter-spacing:-0.3px;color:#1c2826;">Still want the daily reflection?</td></tr>`
    + `<tr><td style="padding:14px 0 0 0;font-family:${serif};font-size:17px;line-height:27px;color:#1c2826;">You signed up for emails from Daily Paths, but your address hasn&rsquo;t been confirmed yet. Confirm it, and we&rsquo;ll send you a short note with each new daily reflection, with a link to read it on the site.</td></tr>`
    + `<tr><td style="padding:26px 0 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#366662" style="background-color:#366662;border-radius:4px;"><a href="${link}" style="display:inline-block;padding:14px 22px;font-family:${sans};font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">Confirm my email address</a></td></tr></table></td></tr>`
    + `<tr><td style="padding:26px 0 0 0;font-family:${sans};font-size:14px;line-height:22px;color:#4d5a58;">If the button doesn&rsquo;t work, copy this link into your browser:<br><a href="${link}" style="color:#114e52;text-decoration:underline;word-break:break-all;">${link}</a></td></tr>`
    + `<tr><td style="padding:28px 0 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #dde7e4;padding-top:16px;font-family:${sans};font-size:14px;line-height:22px;color:#4d5a58;">`
    + `If you didn&rsquo;t sign up, or you&rsquo;ve changed your mind, you can ignore this message. This is the only reminder we&rsquo;ll send.<br>`
    + `<a href="${unsubscribe}" style="color:#114e52;text-decoration:underline;">Unsubscribe</a> &nbsp;·&nbsp; <a href="${SITE}/privacy/" style="color:#114e52;text-decoration:underline;">Privacy</a>`
    + `</td></tr></table></td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}

Deno.serve(async (req: Request) => {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const resendKey = Deno.env.get('RESEND_API_KEY') || '', from = Deno.env.get('NEWSLETTER_FROM') || '';
  const replyTo = Deno.env.get('NEWSLETTER_REPLY_TO') || 'support@dailypaths.org';
  const db = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const rest = (path: string, init: RequestInit = {}) => fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...db, ...(init.headers || {}) } });
  const deliver = (to: string, confirmToken: string, unsubscribeToken: string, extra: Record<string, string> = {}, prefix = '') => {
    const e = buildReminder(confirmToken, unsubscribeToken);
    return fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json', ...extra },
      body: JSON.stringify({
        from, reply_to: [replyTo], to: [to], subject: prefix + e.subject, html: e.html, text: e.text,
        headers: { 'List-Unsubscribe': `<${url}/functions/v1/newsletter-manage?action=unsubscribe&token=${unsubscribeToken}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    });
  };
  const SAMPLE = '00000000-0000-4000-8000-000000000000';
  try {
    // The caller must present the secret stored in the database.
    const config: Record<string, string> = {};
    for (const row of await (await rest('newsletter_config?select=key,value')).json()) config[row.key] = row.value;
    const given = req.headers.get('x-send-secret') || '';
    if (!config.send_secret || given !== config.send_secret) return json(401, { error: 'Unauthorized.' });
    const body = await req.json().catch(() => ({}));
    const mode = String(body?.mode || 'send');
    if (!['preview', 'test', 'send'].includes(mode)) return json(400, { error: 'Unknown mode.' });
    if (mode === 'preview') return json(200, buildReminder(SAMPLE, SAMPLE));
    if (!resendKey || !from) return json(503, { error: 'Sending is not configured.' });
    if (mode === 'test') {
      const to = String(body?.to || '').trim().toLowerCase();
      if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(to)) return json(400, { error: 'Give a valid "to" address.' });
      const r = await deliver(to, SAMPLE, SAMPLE, {}, '[Test] ');
      return json(r.ok ? 200 : 502, { sent: r.ok, status: r.status });
    }

    // Real send.
    if (config.reminder_enabled !== 'true') return json(409, { error: 'Reminders are switched off (reminder_enabled is not true).' });
    // Only confirmation emails sent on or after this moment are ever followed up, so older sign-ups are included only on purpose.
    const since = Date.parse(config.reminder_since || '');
    if (Number.isNaN(since)) return json(409, { error: 'reminder_since is not set to a date.' });
    const cutoff = new Date(Date.now() - WAIT_HOURS * 3600000).toISOString();
    // Still pending (not confirmed, unsubscribed or suppressed), never reminded, and last sent a confirmation link at least two days ago.
    // Someone who signs up again gets a fresh link, and the two days count from that one.
    const due = `status=eq.pending&signup_site=eq.production&reminder_sent_at=is.null&confirmation_sent_at=gte.${new Date(since).toISOString()}&confirmation_sent_at=lte.${cutoff}`;
    const list = await rest(`newsletter_subscribers?${due}&select=id&order=confirmation_sent_at.asc&limit=${MAX_PER_RUN}`);
    if (!list.ok) return json(503, { error: 'Could not read the sign-ups.' });
    let sent = 0, failed = 0;
    for (const { id } of await list.json()) {
      // Mark the row before sending, repeating every condition, so overlapping runs or a last-minute confirmation cannot cause a wrong or second email.
      const claim = await rest(`newsletter_subscribers?id=eq.${id}&${due}&select=email,confirm_token,unsubscribe_token`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ reminder_sent_at: new Date().toISOString() }) });
      if (!claim.ok) { failed++; continue; }
      const row = (await claim.json())[0];
      if (!row) continue;
      let status = 0;
      try { status = (await deliver(row.email, row.confirm_token, row.unsubscribe_token, { 'Idempotency-Key': `confirm-reminder-${id}` })).status; } catch { /* unknown result */ }
      if (status >= 200 && status < 300) sent++;
      else {
        failed++;
        // A plain refusal (bad key, no permission, too many requests) means nothing went out, so a later run may try again.
        // Any other result is uncertain: leave it marked, because a missed reminder is better than a second one.
        if ([401, 403, 429].includes(status)) await rest(`newsletter_subscribers?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reminder_sent_at: null }) });
      }
      await sleep(600); // stay under Resend's request rate limit
    }
    return json(200, { sent, failed });
  } catch {
    return json(503, { error: 'The reminder run could not complete.' });
  }
});
