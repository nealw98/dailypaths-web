import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '../data/reading-article-picks.json');
const byDay = new Map();
for (const [path, days] of Object.entries(JSON.parse(readFileSync(FILE, 'utf8')).picks)) {
  for (const day of Object.keys(days)) byDay.set(Number(day), path);
}

/** The page chosen by hand for this reading, or null to follow its theme word. */
export function pickedDestination(reading) {
  return byDay.get(Number(reading?.day_of_year)) || null;
}
