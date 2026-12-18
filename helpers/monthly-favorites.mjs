/**
 * "This month's favorites" on the homepage: an adjusted popularity score for
 * every reading, from the app's likes and favorites.
 *
 * Most likes and favorites (about 80%) are given on the day a reading is shown,
 * and the app has grown a lot, so raw totals mostly measure how many people used
 * the app that day. Instead, each reading is compared with the readings shown in
 * the seven days around it:
 *
 *   day score = people who liked it that day + 2 × people who saved it that day
 *   adjusted  = (day score + 15) / (average day score of that week + 15)
 *
 * 1.0 is an ordinary reading for its week; 1.4 means 40% more than its
 * neighbours. The +15 keeps a quiet week, where two or three taps would swing
 * the ratio, from putting a reading at the top. A reading shown in two years is
 * scored over both showings together.
 */

const PAGE = 1000;
const SMOOTHING = 15;
const DAYS_BEFORE_MONTH = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

// The 1–366 reading number for a calendar date (February 29 is reading 60).
const readingNumber = date => DAYS_BEFORE_MONTH[date.getUTCMonth()] + date.getUTCDate();
const dayKey = date => date.toISOString().slice(0, 10);

async function fetchAll(url, key, path) {
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const response = await fetch(`${url}/rest/v1/${path}&order=created_at.asc&limit=${PAGE}&offset=${offset}`, { headers });
    if (!response.ok) throw new Error(`${path.split('?')[0]}: ${response.status} ${response.statusText}`);
    const page = await response.json();
    if (!Array.isArray(page)) throw new Error(`${path.split('?')[0]}: unexpected response`);
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/**
 * Returns a Map of reading number → adjusted score. Throws when Supabase can't
 * be read, so the caller can fall back.
 */
export async function fetchAdjustedFavoriteScores(readings, today = new Date()) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in environment');

  const [likes, saves] = await Promise.all([
    fetchAll(url, key, 'app_reading_feedback?select=device_id,day_of_year,created_at&rating=eq.positive'),
    fetchAll(url, key, 'app_favorites?select=device_id,reading_id,created_at'),
  ]);
  const dayById = new Map(readings.map(r => [String(r.id), r.day_of_year]));
  const scores = scoreEngagement(
    likes.map(row => ({ device: row.device_id, day: row.day_of_year, at: row.created_at })),
    saves.map(row => ({ device: row.device_id, day: dayById.get(String(row.reading_id)), at: row.created_at })),
    today,
  );
  console.log(`  Adjusted favorites from ${likes.length} likes and ${saves.length} saves (${scores.size} readings)`);
  return scores;
}

/** The scoring itself, separate from the fetch so it can be checked offline. */
export function scoreEngagement(likes, saves, today = new Date()) {
  // People (devices) who liked or saved each date's own reading on that date.
  const sameDay = new Map();
  const add = (rows, field) => {
    for (const { device, day, at } of rows) {
      if (!day || !at) continue;
      const date = new Date(at);
      if (readingNumber(date) !== day) continue;
      const key = dayKey(date);
      if (!sameDay.has(key)) sameDay.set(key, { likes: new Set(), saves: new Set() });
      sameDay.get(key)[field].add(device ?? `${field}-${at}`);
    }
  };
  add(likes, 'likes');
  add(saves, 'saves');
  if (sameDay.size === 0) return new Map();

  // Every date from the first activity to yesterday; today's reading is still
  // collecting taps.
  const first = new Date(`${[...sameDay.keys()].sort()[0]}T00:00:00Z`);
  const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 1));
  const days = [];
  for (let d = first; d <= last; d = new Date(d.getTime() + 86400000)) {
    const counts = sameDay.get(dayKey(d));
    days.push({ number: readingNumber(d), score: counts ? counts.likes.size + 2 * counts.saves.size : 0 });
  }

  const totals = new Map();
  days.forEach((entry, i) => {
    const week = days.slice(Math.max(0, i - 3), i + 4);
    const weekAverage = week.reduce((sum, d) => sum + d.score, 0) / week.length;
    const total = totals.get(entry.number) || { score: 0, week: 0 };
    total.score += entry.score + SMOOTHING;
    total.week += weekAverage + SMOOTHING;
    totals.set(entry.number, total);
  });

  return new Map([...totals].map(([number, t]) => [number, t.score / t.week]));
}
