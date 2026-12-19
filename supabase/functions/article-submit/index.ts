// Receives an article from dailypaths.org/submit/, keeps it in the private
// article_submissions table, and emails it to the editor. Nothing is published.
//
// Settings (Supabase > Edge Functions > Secrets):
//   RESEND_API_KEY, NEWSLETTER_FROM   already set for the newsletter
//   ARTICLE_SUBMISSIONS_TO            optional; who receives submissions (default admin@dailypaths.org)
const origins = new Set(['https://dailypaths.org', 'https://www.dailypaths.org']);
const MAX_BYTES = 60000;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '';

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(origins.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}), 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (!origins.has(origin)) return reply(403, { error: 'Please use the form on Daily Paths.' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed.' });

  // Read at most MAX_BYTES, even without a Content-Length header.
  const reader = req.body?.getReader();
  if (!reader) return reply(400, { error: 'Please fill in the form.' });
  let size = 0; const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); return reply(413, { error: 'That is longer than we can accept here. Please email it to support@dailypaths.org.' }); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
  let data: Record<string, unknown>;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { return reply(400, { error: 'Please check the form and try again.' }); }

  const thanks = { message: 'Thank you. Your article was sent. We read every submission and will reply by email.' };
  if (data.website) return reply(200, thanks); // filled in only by bots
  const title = clean(data.title, 140), name = clean(data.name, 60), email = clean(data.email, 254).toLowerCase(), text = clean(data.text, 40000);
  if (!title) return reply(400, { error: 'Please add a title.' });
  if (!name) return reply(400, { error: 'Please add the name to show with your article.' });
  if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'Please enter a valid email address.' });
  if (text.length < 200) return reply(400, { error: 'Your article looks too short. Please paste the whole piece.' });
  if (data.consent !== true) return reply(400, { error: 'Please tick the box to agree before sending.' });

  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return reply(503, { error: 'Submissions are temporarily unavailable. Please email support@dailypaths.org.' });
  const db = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };

  // At most three submissions an hour from one connection, without storing the address itself.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key + '|article|' + ip));
  const bucket = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const recent = await fetch(`${url}/rest/v1/article_submissions?select=id&sender_bucket=eq.${bucket}&created_at=gte.${encodeURIComponent(since)}`, { headers: db });
  if (!recent.ok) return reply(503, { error: 'Submissions are temporarily unavailable. Please email support@dailypaths.org.' });
  if ((await recent.json()).length >= 3) return reply(429, { error: 'Too many submissions. Please try again in an hour.' });

  const saved = await fetch(`${url}/rest/v1/article_submissions`, { method: 'POST', headers: { ...db, Prefer: 'return=minimal' }, body: JSON.stringify({ title, author_name: name, email, body: text, sender_bucket: bucket }) });
  if (!saved.ok) return reply(503, { error: 'We could not save your article. Please try again later or email support@dailypaths.org.' });

  // Email the editor the whole piece, so it can be read and pasted into the editor.
  const resendKey = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('NEWSLETTER_FROM'), to = Deno.env.get('ARTICLE_SUBMISSIONS_TO') || 'admin@dailypaths.org';
  if (resendKey && from && to) {
    const words = text.split(/\s+/).filter(Boolean).length;
    const plainText = `New article submitted on dailypaths.org\n\nTitle: ${title}\nName to show: ${name}\nEmail (private): ${email}\nLength: ${words} words\n\n----\n\n${text}\n\n----\nTo publish it, open https://dailypaths.org/editor/, choose Articles > New Article, and paste the text.\nReply to this email to write to the author.`;
    const html = `<p><strong>New article submitted on dailypaths.org</strong></p><p>Title: ${esc(title)}<br>Name to show: ${esc(name)}<br>Email (private): ${esc(email)}<br>Length: ${words} words</p><hr>${text.split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}<hr><p>To publish it, open <a href="https://dailypaths.org/editor/">the editor</a>, choose Articles, then New Article, and paste the text. Reply to this email to write to the author.</p>`;
    await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], reply_to: [email], subject: `Article submitted: ${title}`, text: plainText, html }) }).catch(() => {});
  }
  return reply(200, thanks);
});
