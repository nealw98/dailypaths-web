import { bp, BASE_URL, IS_PREVIEW } from '../helpers/config.mjs';
import { TYPOGRAPHY_REVIEW_PATH, GUIDE_REVIEW_PATH } from '../helpers/typography-review.mjs';
import { GUIDES, ARTICLES } from '../helpers/content-catalog.mjs';
import { launchItems } from '../helpers/launch-review.mjs';
import { syncHeroSocialImage } from '../helpers/social-image.mjs';
import { appStrip, APP_STORE_URL, PLAY_STORE_URL } from './ui.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// The stylesheet link carries a short fingerprint of css/paths.css, so browsers
// fetch the new file whenever the design changes instead of keeping an old copy.
const PATHS_CSS_VERSION = createHash('sha1').update(readFileSync(new URL('../css/paths.css', import.meta.url))).digest('hex').slice(0, 10);

function brandIcon() {
  return `<img class="brand-mark-icon" src="${bp('/assets/favicon-48.png')}" srcset="${bp('/assets/favicon-48.png')} 48w, ${bp('/assets/app-icon.png')} 192w" sizes="42px" width="42" height="42" alt="">`;
}

function brandLockup(wordmarkClass = 'brand-name') {
  return `${brandIcon()}<span class="${wordmarkClass}">Daily Paths</span>`;
}

function newsletterInvitation() {
  const endpoint = (process.env.SUPABASE_URL || '').replace(/\/$/, '') + '/functions/v1/newsletter-signup';
  const key = process.env.SUPABASE_ANON_KEY || '';
  if (!key || !process.env.SUPABASE_URL) throw new Error('Newsletter requires the public Supabase URL and anon key.');
  // The outer class stays "site-newsletter": helpers/site-chrome.mjs and js/newsletter.js look for it.
  return `<section class="site-newsletter" aria-labelledby="site-newsletter-heading">
    <div class="dp-mail"><div class="dp-wrap">
      <div class="dp-mail-copy">
        <h2 id="site-newsletter-heading">Get the daily reading by email</h2>
        <p>One reflection each morning. We’ll send a link to confirm. Unsubscribe any time. <a href="${bp('/privacy/')}">Privacy</a></p>
      </div>
      <form class="site-newsletter-form" data-newsletter-form data-endpoint="${escapeAttr(endpoint)}" data-key="${escapeAttr(key)}">
        <label class="sr-only" for="site-newsletter-email">Your email address</label>
        <input id="site-newsletter-email" name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required>
        <button class="site-newsletter-button" type="submit">Sign up</button>
        <div class="newsletter-trap" aria-hidden="true"><label>Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>
        <label class="newsletter-consent"><input name="consent" type="checkbox" required> <span>Yes, send me Daily Paths reflections and article updates.</span></label>
        <p class="newsletter-status" role="status" aria-live="polite"></p>
      </form>
      <noscript><p>Please enable JavaScript to join the email list.</p></noscript>
    </div></div>
  </section>`;
}

/**
 * Compact editorial navigation; reflection pages retain their dated URLs.
 */
function navItems() {
  return [
    { id: 'home', label: 'Today', href: bp('/') },
    { id: 'reflection', label: 'Reflections', href: bp('/reflections/') },
    { id: 'articles', label: 'Articles', href: bp('/articles/') },
    { id: 'guides', label: 'Guides', href: bp('/guides/') },
    { id: 'essentials', label: 'Essentials', href: bp('/essentials/') },
    { id: 'app', label: 'The app', href: bp('/#app') },
  ];
}


/**
 * Base HTML layout — wraps all pages with head, sticky header, and footer.
 *
 * @param {Object} options
 * @param {string} options.title - Full <title> tag content
 * @param {string} options.description - Meta description
 * @param {string} options.canonicalPath - Path portion (e.g., "/january-1/")
 * @param {string} options.bodyContent - Inner HTML for <main>
 * @param {string} [options.structuredData] - JSON-LD string
 * @param {string} [options.ogType] - Open Graph type (default: "website")
 * @param {string} [options.bodyClass] - Additional class for <body>
 * @param {string} [options.navSection] - Nav item to mark active.
 * @param {boolean} [options.hasAppPanel] - Retained for existing page callers.
 */
export function wrapInLayout({
  title,
  description,
  canonicalPath,
  bodyContent,
  structuredData,
  ogType = 'website',
  ogImage,
  bodyClass = '',
  noindex = false,
  hideNewsletter = false,
  navSection = '',
  hasAppPanel = false,
  typographyPreview = false,
  hideAppStrip = false,
}) {
  const isHome = bodyClass.split(' ').includes('page-home');
  // Pages rebuilt in the new design load only css/paths.css; older pages keep their
  // own styles underneath it.
  const designOnly = bodyClass.split(' ').includes('dp-only');
  const isGuide = GUIDES.some(guide => guide.path === canonicalPath) || canonicalPath === GUIDE_REVIEW_PATH;
  const isArticle = !isGuide && bodyClass.includes('page-topic-detail');
  if (isGuide && !bodyClass.includes('content-guide')) bodyClass += ' content-guide';
  if (isArticle) bodyClass += ' content-article';
  bodyContent = bodyContent.replaceAll('prose-lora', 'prose-reading');
  if (isArticle) bodyContent = bodyContent.replace('class="tg-thesis"', 'class="tg-thesis type-thesis-quote"');
  const canonicalUrl = BASE_URL + canonicalPath;
  const ogImageUrl = new URL(ogImage || '/assets/og-image.png', BASE_URL).href;
  const twitterCard = ogImage ? 'summary_large_image' : 'summary';

  const nav = navItems();
  const isActive = n => n.id === navSection || (n.also || []).includes(navSection) || (isHome && n.id === 'home');

  const desktopNav = nav.map(n => `          <li><a href="${n.href}"${isActive(n) ? ' aria-current="page"' : ''}>${n.label}</a></li>`).join('\n');

  const mobileNav = nav.map(n => `        <a href="${n.href}" class="mobile-menu-row"${isActive(n) ? ' aria-current="page"' : ''}>${n.label}</a>`).join('\n');

  return syncHeroSocialImage(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <link rel="canonical" href="${canonicalUrl}">${(noindex || IS_PREVIEW) ? '\n  <meta name="robots" content="noindex, nofollow">' : '\n  <meta name="robots" content="max-image-preview:large">'}
  <meta name="theme-color" content="#366662">

  <!-- Open Graph -->
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${ogImageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Al-Anon Daily Paths">

  <!-- Twitter -->
  <meta name="twitter:card" content="${twitterCard}">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${ogImageUrl}">

  <!-- Favicon -->
  <link rel="icon" type="image/png" sizes="48x48" href="${bp('/assets/favicon-48.png')}">
  <link rel="icon" type="image/png" sizes="512x512" href="${bp('/assets/favicon.png')}">
  <link rel="icon" type="image/x-icon" sizes="256x256" href="${bp('/assets/favicon.ico')}">
  <link rel="apple-touch-icon" sizes="512x512" href="${bp('/assets/favicon.png')}">

  <link rel="preload" href="${bp('/assets/fonts/source-serif-4-latin.woff2')}" as="font" type="font/woff2" crossorigin>

  <!-- Older pages keep their own structure styles; css/paths.css (the new design) loads last everywhere. -->
  ${designOnly ? '' : `${isHome ? `<link rel="stylesheet" href="${bp('/css/editorial-home.css')}?v=home-header-band-1">` : `<link rel="stylesheet" href="${bp('/css/style.css')}?v=brand-icon-1"><link rel="stylesheet" href="${bp('/css/soft-daylight.css')}?v=brand-icon-1">`}
  <link rel="stylesheet" href="${bp('/css/tokens/fonts.css')}?v=wordmark-loading-1">
  <link rel="stylesheet" href="${bp('/css/site-system.css')}?v=reflection-search-3">`}
  <link rel="stylesheet" href="${bp('/css/paths.css')}?v=${PATHS_CSS_VERSION}">
  <meta name="site-mode" content="${IS_PREVIEW ? 'preview' : 'production'}">

  ${structuredData ? (Array.isArray(structuredData) ? structuredData : [structuredData]).map(json => `<!-- Structured Data -->
  <script type="application/ld+json">
${json}
  </script>`).join('\n  ') : ''}

  ${IS_PREVIEW ? `<script src="${bp('/js/analytics.js')}"></script>` : `  <!-- Google Analytics (skip admin pages) -->
  <script>
    if (!/^\\/admin(\\/|$)/.test(location.pathname)) {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=G-HSDBJDBVCS';
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'G-HSDBJDBVCS');
    }
  </script>

  <!-- Analytics -->
  <script type="text/javascript">
    (function(e,c){if(!c.__SV){var l,h;window.mixpanel=c;c._i=[];c.init=function(q,r,f){function t(d,a){var g=a.split(".");2==g.length&&(d=d[g[0]],a=g[1]);d[a]=function(){d.push([a].concat(Array.prototype.slice.call(arguments,0)))}}var b=c;"undefined"!==typeof f?b=c[f]=[]:f="mixpanel";b.people=b.people||[];b.toString=function(d){var a="mixpanel";"mixpanel"!==f&&(a+="."+f);d||(a+=" (stub)");return a};b.people.toString=function(){return b.toString(1)+".people (stub)"};l="disable time_event track track_pageview track_links track_forms track_with_groups add_group set_group remove_group register register_once alias unregister identify name_tag set_config reset opt_in_tracking opt_out_tracking has_opted_in_tracking has_opted_out_tracking clear_opt_in_out_tracking start_batch_senders start_session_recording stop_session_recording people.set people.set_once people.unset people.increment people.append people.union people.track_charge people.clear_charges people.delete_user people.remove".split(" ");
    for(h=0;h<l.length;h++)t(b,l[h]);var n="set set_once union unset remove delete".split(" ");b.get_group=function(){function d(p){a[p]=function(){b.push([g,[p].concat(Array.prototype.slice.call(arguments,0))])}}for(var a={},g=["get_group"].concat(Array.prototype.slice.call(arguments,0)),m=0;m<n.length;m++)d(n[m]);return a};c._i.push([q,r,f])};c.__SV=1.2;var k=e.createElement("script");k.type="text/javascript";k.async=!0;k.src="undefined"!==typeof MIXPANEL_CUSTOM_LIB_URL?MIXPANEL_CUSTOM_LIB_URL:"file:"===
    e.location.protocol&&"//cdn.mxpnl.com/libs/mixpanel-2-latest.min.js".match(/^\\/\\//)?"https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js":"//cdn.mxpnl.com/libs/mixpanel-2-latest.min.js";e=e.getElementsByTagName("script")[0];e.parentNode.insertBefore(k,e)}})(document,window.mixpanel||[]);
    mixpanel.init('52f2220068271346a45866162087fc9c', {
      autocapture: true,
      record_sessions_percent: 0,
    });
  </script>
  <script src="${bp('/js/analytics.js')}"></script>
  <script>
    Analytics.init('mixpanel');
    Analytics.trackPageView();
  </script>
`}
</head>
<body class="dp${bodyClass ? ` ${bodyClass}` : ''}">
  <a href="#main" class="skip-link">Skip to content</a>

  <header class="dp-header">
    <div class="dp-wrap">
      <a href="${bp('/')}" class="dp-brand"><img src="${bp('/assets/favicon-48.png')}" width="30" height="30" alt="">Daily Paths</a>
      <nav class="dp-nav" aria-label="Main navigation">
        <ul>
${desktopNav}
        </ul>
      </nav>
      <a class="dp-search-link" href="${bp('/search/')}"${navSection === 'search' ? ' aria-current="page"' : ''} aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><span>Search</span></a>
      <button type="button" class="dp-menu-btn" data-menu-toggle aria-expanded="false" aria-controls="mobile-menu"><span data-menu-label>Menu</span></button>
    </div>
    <div class="dp-mobile-nav" id="mobile-menu" data-mobile-menu hidden>
      <nav aria-label="Mobile navigation">
${mobileNav}
      </nav>
    </div>
  </header>

  ${typographyPreview ? `<nav class="typography-review-nav" aria-label="Typography review pages"><span>Typography review</span><a href="${bp(TYPOGRAPHY_REVIEW_PATH)}"${canonicalPath === TYPOGRAPHY_REVIEW_PATH ? ' aria-current="page"' : ''}>Reflection</a><a href="${bp(GUIDE_REVIEW_PATH)}"${canonicalPath === GUIDE_REVIEW_PATH ? ' aria-current="page"' : ''}>Guide</a></nav>` : ''}
  <main id="main">
${bodyContent}
  </main>

  ${isHome || hideAppStrip ? '' : appStrip()}
  ${hideNewsletter ? '' : newsletterInvitation()}

  <footer class="dp-footer">
    <div class="dp-wrap">
      <div><h2>Read</h2><ul><li><a href="${bp('/')}">Today’s reading</a></li><li><a href="${bp('/reflections/')}">All reflections</a></li><li><a href="${bp('/traditions/')}">Traditions</a></li><li><a href="${bp('/concepts/')}">Concepts</a></li><li><a href="${bp('/essentials/')}">Essentials</a></li></ul></div>
      <div><h2>Learn</h2><ul><li><a href="${bp('/guides/finding-help/')}">New to Al-Anon</a></li><li><a href="${bp('/articles/')}">Articles</a></li><li><a href="${bp('/guides/')}">Guides</a></li></ul></div>
      <div><h2>App</h2><ul><li><a href="${APP_STORE_URL}" rel="noopener noreferrer">iPhone</a></li><li><a href="${PLAY_STORE_URL}" rel="noopener noreferrer">Android</a></li><li><a href="${bp('/support/')}">Support</a></li></ul></div>
      <div><h2>About</h2><ul><li><a href="${bp('/about-project/')}">About the project</a></li><li><a href="mailto:support@dailypaths.org">Contact Us</a></li><li><a href="${bp('/privacy/')}">Privacy</a></li><li><a href="${bp('/terms/')}">Terms</a></li></ul></div>
      <div class="dp-legal"><p>Daily Paths is independent and not affiliated with Al-Anon Family Groups. &copy; 2026 Daily Growth, LLC.</p><p><strong>In crisis?</strong> Call or text <strong>988</strong> (USA), any time.</p></div>
    </div>
  </footer>

  <script src="${bp('/js/newsletter.js')}?v=signup-done-4" defer></script>
  <script src="${bp('/js/main.js')}?v=today-fill-1" defer></script>
${bodyClass.includes('page-reflections-index') ? `  <script src="${bp('/js/reflection-search.js')}?v=4" defer></script>` : ''}
${bodyClass.split(' ').includes('page-search') ? `  <script src="${bp('/js/site-search.js')}?v=1" defer></script>` : ''}
${bodyClass.split(' ').includes('page-reading') ? `  <script src="${bp('/js/calendar.js')}" defer></script>` : ''}
</body>
</html>`, BASE_URL);
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
