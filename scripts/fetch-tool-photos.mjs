// Downloads real Pexels photos for the Tools cards into assets/tools.
// Usage: PEXELS_API_KEY=your_free_key node scripts/fetch-tool-photos.mjs
// (Free key: https://www.pexels.com/api/ . Pexels photos are free to use without attribution.)
import { writeFile } from 'node:fs/promises';

const key = process.env.PEXELS_API_KEY;
if (!key) {
  console.error('Set PEXELS_API_KEY first.');
  process.exit(1);
}

const jobs = {
  'moving-costs': 'moving boxes new home',
  renovation: 'apartment renovation painting wall',
  'district-comparison': 'city neighborhood aerial view houses',
};

for (const [name, query] of Object.entries(jobs)) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=landscape&per_page=5`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`${name}: search failed ${res.status}`);
  const { photos } = await res.json();
  const photo = photos?.[0];
  if (!photo) throw new Error(`${name}: no results`);
  const img = await fetch(photo.src.large2x ?? photo.src.large);
  await writeFile(new URL(`../assets/tools/${name}.jpg`, import.meta.url), Buffer.from(await img.arrayBuffer()));
  console.log(`${name}: ${photo.url}`);
}
