import { wrapInLayout } from './base.mjs';
import { designPlainPage } from './ui.mjs';
import { bp } from '../helpers/config.mjs';

const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// "Submit an article": members send a piece privately. It is saved in the
// project's private database and emailed to the editor, who decides whether to
// publish it. Nothing a person sends here appears on the site by itself.
export function renderSubmitPage() {
  const endpoint = (process.env.SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/article-submit';
  const key = process.env.SUPABASE_ANON_KEY || '';
  const bodyContent = `
        <h1 class="page-title">Share your experience</h1>
        <p class="page-description">Send us an article about your own experience with the Al-Anon program. We read every submission and will let you know if we’d like to publish it.</p>

        <p>Write about what happened, what you found in Al-Anon, and what is different now. Most published articles are between 800 and 2,500 words. We may suggest edits, and nothing is published without your agreement.</p>
        <p>To protect anonymity, use only your first name and last initial, and leave out other people’s names. Your email address is never published.</p>

        <form class="dp-submit-form" data-submit-form data-endpoint="${attr(endpoint)}" data-key="${attr(key)}">
          <p><label for="submit-title">Title</label><br>
          <input id="submit-title" name="title" type="text" maxlength="140" required></p>

          <p><label for="submit-name">Name to show with your article</label><br>
          <input id="submit-name" name="name" type="text" maxlength="60" placeholder="First name and last initial, for example Pat R" required></p>

          <p><label for="submit-email">Your email address (private, so we can reply)</label><br>
          <input id="submit-email" name="email" type="email" maxlength="254" autocomplete="email" required></p>

          <p><label for="submit-text">Your article</label><br>
          <span class="dp-submit-hint" id="submit-text-hint">Leave a blank line between paragraphs. You can paste from Word or Google Docs.</span><br>
          <textarea id="submit-text" name="text" rows="22" minlength="200" maxlength="40000" aria-describedby="submit-text-hint" required></textarea></p>

          <div class="newsletter-trap" aria-hidden="true"><label>Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>

          <p><label class="dp-submit-consent"><input name="consent" type="checkbox" required> I wrote this, and Daily Paths may edit it and publish it on the website with the name above.</label></p>

          <p><button class="dp-btn" type="submit">Send my article</button></p>
          <p class="dp-submit-status" role="status" aria-live="polite"></p>
        </form>

        <p>Questions? Write to <a href="mailto:support@dailypaths.org">support@dailypaths.org</a>. Daily Paths is independent and isn’t affiliated with Al-Anon Family Groups. To find a meeting, visit <a href="https://al-anon.org" target="_blank" rel="noopener noreferrer">al-anon.org</a>.</p>
        <script src="${bp('/js/submit.js')}" defer></script>`;

  return wrapInLayout({
    title: 'Share your experience | Daily Paths',
    description: 'Send Daily Paths an article about your own experience with the Al-Anon program.',
    canonicalPath: '/submit/',
    bodyContent: designPlainPage(bodyContent, { crumbs: [['Articles', '/articles/']] }),
    bodyClass: 'page-submit dp-only',
    navSection: 'articles',
  });
}
