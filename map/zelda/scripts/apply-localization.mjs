import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aliases, translations } from './localization-overrides.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async (file) => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const corpus = await read('scripts/localization-text.json');
const norm = (text = '') => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const hasZh = (text = '') => /[\u3400-\u9fff]/.test(text);

if (process.argv.includes('--inspect')) {
  for (const game of ['totk', 'botw']) {
    console.log(game, JSON.stringify(corpus[game].filter((r) => /GameRomHorseZelda|Weapon_Sword_001|Obj_Mineral_C_01|ZonauRelief_03|ShieldSurfing_BeginnerGoal/.test(r.key))));
    console.log('歧义文本', corpus[game].filter((r) => /^(The Depths|Divine Beast Vah (Naboris|Rudania|Ruta|Medoh))$/.test(r.en)));
    const markers = await read(`public/data/${game}/markers.json`);
    console.log('点位示例', JSON.stringify(markers.filter((e) => e.category !== 'korok').slice(0, 3)));
    console.log('呀哈哈', JSON.stringify(markers.filter((e) => e.category === 'korok').slice(0, 3)));
    console.log('副标题', [...new Set(markers.map((m) => m.subtitle).filter(Boolean))].slice(0, 10));
    console.log('区域', [...new Set(markers.map((m) => m.region))]);
    console.log('谜题', [...new Set(markers.map((m) => m.puzzleType))]);
  }
  process.exit(0);
}

const save = async (file, value) => writeFile(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);
const outputs = [];
const characters = await read('public/data/characters.json');
const missing = new Set();
const report = { sources: corpus.sources, games: {} };
const canonical = (text) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

for (const game of ['totk', 'botw']) {
  const rows = corpus[game];
  const byKey = new Map(rows.map((row) => [`${row.group}/${row.key}`, row]));
  const byEnglish = new Map();
  for (const row of rows) {
    const key = norm(row.en);
    if (!byEnglish.has(key)) byEnglish.set(key, []);
    byEnglish.get(key).push(row);
  }
  const find = (input, predicate = () => true) => {
    const text = aliases[input] ?? input;
    const candidates = (byEnglish.get(norm(text)) ?? []).filter(predicate);
    const exact = candidates.filter((row) => canonical(row.en) === canonical(text));
    const matches = exact.length ? exact : candidates;
    // 标点有时区分两条任务；有歧义时拒绝自动认领第一个结果。
    if (new Set(matches.map((row) => row.zh)).size > 1) return undefined;
    return matches[0];
  };
  const fromRow = (row, method = 'english-match') => ({
    text: row.zh.replace(/\n/g, ''),
    evidence: { kind: 'game-text', source: `${game}-game-text`, textId: `${row.group}/${row.key}`, method },
  });
  function translate(text, fallback) {
    const row = game === 'totk' && text === 'The Depths' ? byKey.get('LocationMsg/Location/MinusField')
      : find(text) ?? find(text, (candidate) => candidate.group === 'StaticMsg/LocationMarker');
    if (row) return fromRow(row);
    if (translations[text]) return { text: translations[text], evidence: { kind: 'project-translation', source: 'project-localization' } };
    if (hasZh(text) || hasZh(fallback)) return { text: hasZh(text) ? text : fallback, evidence: { kind: 'project', source: 'project-localization' } };
    if (/^[A-J]-[1-8]$/.test(text)) return { text: `网格 ${text}`, evidence: { kind: 'project', source: 'project-localization' } };
    missing.add(`${game}: ${text}`);
    return { text, evidence: { kind: 'missing' } };
  }
  for (const kind of ['compendium', 'locations', 'markers']) {
    const file = `public/data/${game}/${kind}.json`;
    const entries = await read(file);
    for (const entry of entries) {
      const evidence = {};
      function set(field, result) { entry[field] = result.text; evidence[field] = result.evidence; }
      const name = entry.nameEn;
      if (kind === 'compendium') {
        const pristine = / \(New\)$/i.test(name);
        const base = name.replace(/ \(New\)$/i, '');
        const named = find(base, (row) => row.key.endsWith('_Name'));
        set('name', named ? fromRow(named) : translate(base));
        if (pristine) {
          entry.name += '（未腐蚀）';
          evidence.name = { ...evidence.name, qualifier: '“未腐蚀”为项目补充的区分词', kind: 'project-translation' };
        }
        const direct = find(entry.descriptionEn);
        const nameRows = (byEnglish.get(norm(aliases[base] ?? base)) ?? []).filter((row) => row.key.endsWith('_Name'));
        const hasDecayedVariant = nameRows.some((row) => row.key.includes('Decayed'));
        const candidates = nameRows.filter((row) => !hasDecayedVariant || row.key.includes('Decayed') !== pristine).flatMap((row) =>
          (game === 'totk' ? ['Caption'] : ['PictureBook', 'Desc']).map((suffix) => byKey.get(`${row.group}/${row.key.replace(/_Name$/, `_${suffix}`)}`)).filter(Boolean)
        );
        // 同一物品 ID 的游戏说明优先于 API 的拼写差异；保留 API 原文以便追溯。
        const description = direct ?? candidates.find((row) => row.key.endsWith(game === 'totk' ? '_Caption' : '_PictureBook')) ?? candidates[0];
        if (description) {
          set('description', fromRow(description, direct ? 'english-match' : 'actor-id'));
          entry.originalDescriptionEn ??= entry.descriptionEn;
          entry.descriptionEn = description.en.replace(/\s+/g, ' ');
        } else set('description', translate(entry.descriptionEn));
        for (const field of ['commonLocations', 'drops']) {
          const original = entry[`${field}En`] ?? entry[field];
          entry[`${field}En`] = original;
          const results = original.map((text) => translate(text));
          entry[field] = results.map((result) => result.text);
          evidence[field] = results.map((result) => result.evidence);
        }
      } else {
        const location = entry.messageId && rows.find((row) => row.key === entry.messageId && /Location|StaticMsg/.test(row.group));
        const quest = kind === 'markers' && !entry.layer && find(name, (row) => /^(QuestMsg|ChallengeMsg)\//.test(row.group) && /Name$/.test(row.key));
        set('name', location ? fromRow(location, 'message-id') : quest ? fromRow(quest) : translate(name, entry.name));
        if (kind === 'markers') {
          set('regionZh', translate(entry.region, entry.regionZh));
          for (const field of ['description', 'subtitle', 'puzzleType']) {
            if (!entry[field]) continue;
            const original = entry[`${field}En`] ?? entry[field];
            if (!hasZh(original)) entry[`${field}En`] = original;
            set(field, translate(original));
          }
          if (!entry.layer) entry.description = '任务名称与分类已收录；接受地点和地图坐标仍待核验，不生成推测位置。';
        }
      }
      entry.localization = evidence;
      entry.localizationStatus = JSON.stringify(evidence).includes('project-translation') ? 'translated' : 'reviewed';
    }
    report.games[`${game}/${kind}`] = {
      count: entries.length,
      gameTextNames: entries.filter((entry) => entry.localization.name.kind === 'game-text').length,
      withProjectTranslation: entries.filter((entry) => entry.localizationStatus === 'translated').length,
    };
    outputs.push([file, entries]);
  }
  for (const character of characters.filter((entry) => entry.game === game)) {
    const results = character.relatedQuests.map((name) => {
      const row = find(name, (candidate) => /^(QuestMsg|ChallengeMsg)\//.test(candidate.group) && /Name$/.test(candidate.key));
      return row ? fromRow(row) : translate(name);
    });
    character.relatedQuestsZh = results.map((result) => result.text);
    character.localization = { relatedQuests: results.map((result) => result.evidence) };
  }
}
outputs.push(['public/data/characters.json', characters]);
console.log(JSON.stringify(report, null, 2));
if (missing.size) {
  console.error('仍需补齐：', JSON.stringify([...missing], null, 2));
  process.exitCode = 1;
} else if (!process.argv.includes('--check')) {
  for (const [file, entries] of outputs) await save(file, entries);
  const sources = await read('public/data/sources.json');
  for (const game of ['totk', 'botw']) {
    const source = corpus.sources[game];
    const record = { id: `${game}-game-text`, title: `${game === 'totk' ? '王国之泪' : '旷野之息'}中英游戏文本（社区转储）`, author: '任天堂等游戏文本权利方；sh0wer1ee 整理', url: source.repository, license: '游戏文本权利归任天堂等原权利方；社区转储并非官方发布或授权', usage: 'CNzh／USen 名称、说明、任务与地名对照', localFiles: `public/data/${game}; scripts/localization-text.json`, modification: `游戏版本 ${source.gameVersion}；固定提交 ${source.commit}；移除显示控制标签，按文本 ID／英文匹配`, retrievedAt: corpus.generatedAt };
    const index = sources.findIndex((s) => s.id === record.id);
    if (index < 0) sources.push(record); else sources[index] = record;
  }
  const editor = { id: 'project-localization', title: '项目中文对照与层级图标', author: '项目编辑整理', url: 'https://stamen.com/cartographers-play-video-games-a-review-of-the-map-in-the-legend-of-zelda-tears-of-the-kingdom/', license: '新增文字与 SVG 为项目编辑内容；游戏原设计与截图权利仍归原权利方', usage: '社区解谜类型、上游异常字段的中文对照；三层选择器图形参考', localFiles: 'scripts/localization-overrides.mjs; src/pages/MapPage.vue', modification: '非官方自行翻译保留英文并标识；云层、山峰和地底轮廓按游戏截图重绘 SVG，非官方提取纹理；截图不随网站分发', retrievedAt: '2026-12-16T00:00:00.000Z' };
  const index = sources.findIndex((s) => s.id === editor.id);
  if (index < 0) sources.push(editor); else sources[index] = editor;
  await save('public/data/sources.json', sources);
  const manifest = await read('public/data/manifest.json');
  manifest.localization = report;
  manifest.knownLimitations = manifest.knownLimitations.map((text) => text.includes('中文本地化') ? '中文对照已覆盖；游戏文本经社区转储，少量自行翻译及上游疑误有单独标识，不等于官方授权或全部人工复核。' : text);
  await save('public/data/manifest.json', manifest);
  console.log('中文对照已写入；英文原文、逐字段来源与稳定 ID 保留。');
}
