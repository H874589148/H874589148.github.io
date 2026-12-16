import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const report = [];
let sourceBytes = 0;
let outputBytes = 0;

for (const game of ['totk', 'botw']) {
  const directory = path.join(root, 'public/assets/compendium', game);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.png')).sort();
  const dataFile = path.join(root, `public/data/${game}/compendium.json`);
  const entries = JSON.parse(await readFile(dataFile, 'utf8'));
  for (const filename of files) {
    const source = path.join(directory, filename);
    const output = path.join(directory, `${path.basename(filename, '.png')}.webp`);
    const input = await readFile(source);
    const encoded = await sharp(input)
      .resize(280, 280, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 80 })
      .toBuffer();
    const metadata = await sharp(encoded).metadata();
    if (metadata.width !== 280 || metadata.height !== 280 || metadata.format !== 'webp') {
      throw new Error(`图鉴图片尺寸或格式异常：${game}/${filename}`);
    }
    await writeFile(output, encoded);
    sourceBytes += input.length;
    outputBytes += encoded.length;
  }
  for (const entry of entries) {
    const expected = `/assets/compendium/${game}/${entry.entryId}.webp`;
    const file = path.join(root, 'public', expected);
    const metadata = await sharp(file).metadata();
    if (metadata.width !== 280 || metadata.height !== 280) throw new Error(`缺少有效 WebP：${entry.id}`);
    entry.image = expected;
  }
  await writeFile(dataFile, `${JSON.stringify(entries, null, 2)}\n`);
  report.push({ game, converted: files.length, referenced: entries.length });
}

const sourcesFile = path.join(root, 'public/data/sources.json');
const sources = JSON.parse(await readFile(sourcesFile, 'utf8'));
const source = sources.find((entry) => entry.id === 'hyrule-compendium-api');
if (source) source.modification = '图片本地化为 280×280 WebP quality 80；统一五类 schema；中文翻译保留来源';
await writeFile(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);

console.log(JSON.stringify({
  report,
  sourceMiB: +(sourceBytes / 1048576).toFixed(2),
  outputMiB: +(outputBytes / 1048576).toFixed(2),
  savedMiB: +((sourceBytes - outputBytes) / 1048576).toFixed(2),
  reduction: sourceBytes ? `${(100 * (1 - outputBytes / sourceBytes)).toFixed(1)}%` : '已完成，无待转换 PNG',
  note: sourceBytes ? 'PNG 原图仍保留；完成构建和浏览器验证后再移入 Windows 回收站。' : '所有引用已核验，当前仅保留 WebP。',
}, null, 2));
