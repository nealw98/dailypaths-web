/**
 * IndexNow lets dailypaths.org tell Bing (and Yandex, Seznam, Naver) the
 * moment a page changes, instead of waiting for the search engine to crawl.
 *
 * The key is public by design: search engines confirm we own the site by
 * fetching https://dailypaths.org/<key>.txt, which build.mjs writes.
 * Changing it only means writing a new key file; nothing else needs updating.
 */
export const INDEXNOW_KEY = 'c54272f0af87cc3cc68fcfc76760fc78';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
