import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'scripts/.cache/localization');
await mkdir(cache, { recursive: true });

async function cached(url, filename) {
  const file = path.join(cache, filename);
  try { return await readFile(file, 'utf8'); } catch {}
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`${response.status}: ${url}`);
      const text = await response.text();
      await writeFile(file, text);
      return text;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}
export function cleanText(text = '') {
  return text.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

const output = { generatedAt: new Date().toISOString(), sources: {}, totk: [], botw: [] };
for (const [game, repo] of [['totk', 'TotkText'], ['botw', 'BotwText']]) {
  const tree = JSON.parse(await cached(`https://api.github.com/repos/sh0wer1ee/${repo}/git/trees/main?recursive=1`, `${game}-tree.json`));
  if (!tree.sha || !tree.tree) throw new Error(`${repo} 目录读取失败`);
  output.sources[game] = { repository: `https://github.com/sh0wer1ee/${repo}`, commit: tree.sha, gameVersion: game === 'totk' ? '1.2.1' : '1.6.0' };
  const base = `https://raw.githubusercontent.com/sh0wer1ee/${repo}/${tree.sha}/`;
  if (game === 'totk') {
    const paths = tree.tree.filter((file) => file.type === 'blob' && /^data\/chunks\/(ActorMsg\/(PouchContent|PictureBook|Boss|Npc)|LocationMsg|ChallengeMsg)\/.+\.json$/.test(file.path)).map((file) => file.path);
    let cursor = 0;
    const parsed = new Array(paths.length);
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (cursor < paths.length) {
        const index = cursor++;
        const filename = paths[index];
        const data = JSON.parse(await cached(`${base}${filename}`, `${game}-${filename.replaceAll('/', '_')}`));
        parsed[index] = data.rows.filter((row) => row.CNzh && row.USen).map((row) => ({ group: `${data.meta.folder}/${data.meta.file}`, key: row.key, zh: cleanText(row.CNzh), en: cleanText(row.USen), path: filename }));
        if ((index + 1) % 50 === 0) console.log(`${game}: ${index + 1}/${paths.length}`);
      }
    }));
    output[game] = parsed.flat();
  } else {
    for (const group of ['ActorType', 'StaticMsg', 'QuestMsg']) {
      const filename = `page/${group}.html`;
      const html = await cached(`${base}${filename}`, `${game}-${group}.html`);
      for (const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
        const caption = cleanText(table[1].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1] ?? '');
        for (const row of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
          const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) => cleanText(cell[1]));
          if (cells.length !== 5 || cells[0] === 'label' || !cells[1] || !cells[4]) continue;
          output[game].push({ group: `${group}/${caption}`, key: cells[0], zh: cells[1], en: cells[4], path: filename });
        }
      }
    }
  }
  console.log(`${game}: ${output[game].length} 条中英文本`);
}
await writeFile(path.join(root, 'scripts/localization-text.json'), `${JSON.stringify(output)}\n`);
// 截图仅用于人工核对三层选择器，不作为网页分发素材。
const image = await fetch('https://stamen.com/wp-content/uploads/2024/05/IMG_4730-3-1024x576.jpg');
if (image.ok) await writeFile(path.join(cache, 'totk-map-reference.jpg'), Buffer.from(await image.arrayBuffer()));
