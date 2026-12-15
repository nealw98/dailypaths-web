// Replacements for recommendations to legacy essays awaiting a 2.0 rewrite.
// These are internal-link choices, not redirects or publication decisions.
// Self-contained: embedded in the CMS preview Worker for saved publications too.
export function internalLinkDestination(path, theme = '', source = '') {
 // Published Dec 14, 2026 as a guide; every legacy Higher Power link goes there.
 if (path === '/topics/higher-power/' || path === '/themes/higher-power/') return '/guides/trusting-a-higher-power/';
 if (path === '/topics/focus-on-yourself/' || path === '/themes/focus-on-yourself/') {
  return ['Self-Care','Self-love','Self-Acceptance'].includes(theme) ? '/guides/boundaries/' : '/guides/surrender/';
 }
 if (path === '/topics/the-disease/' || path === '/themes/the-disease/') return '/guides/finding-help/';
 if (path === '/october-31/' || path === '/october-31-the-intimacy-of-transparency/') return '/october-31-afraid-i-did-it-wrong/';
 return undefined;
}
