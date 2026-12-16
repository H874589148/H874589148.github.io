import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Character, CompendiumEntry, LocationLabel, MapMarker } from '../src/types/data';

const data = <T>(file: string): T => JSON.parse(readFileSync(path.resolve('public/data', file), 'utf8')) as T;
const hasChinese = (text: string) => /[\u3400-\u9fff]/.test(text);

describe('中英文对照与翻译来源', () => {
  for (const game of ['totk', 'botw']) {
    it(`${game} 图鉴所有面向读者的字段有中文且保留英文`, () => {
      const entries = data<CompendiumEntry[]>(`${game}/compendium.json`);
      for (const entry of entries) {
        expect(hasChinese(entry.name), entry.id).toBe(true);
        expect(hasChinese(entry.description), entry.id).toBe(true);
        expect(entry.nameEn).toBeTruthy();
        expect(entry.descriptionEn).toBeTruthy();
        expect(entry.commonLocations.every(hasChinese), entry.id).toBe(true);
        expect(entry.drops.every(hasChinese), entry.id).toBe(true);
        expect(entry.commonLocationsEn).toHaveLength(entry.commonLocations.length);
        expect(entry.dropsEn).toHaveLength(entry.drops.length);
        expect(entry.localization?.description).toMatchObject({ kind: 'game-text', source: `${game}-game-text` });
      }
    });
    it(`${game} 所有地名、神庙、任务、解谜类型均有中文`, () => {
      const entries = [...data<MapMarker[]>(`${game}/markers.json`), ...data<LocationLabel[]>(`${game}/locations.json`)];
      for (const entry of entries) {
        expect(hasChinese(entry.name), entry.id).toBe(true);
        expect(entry.localizationStatus).not.toBe('pending');
        if ('regionZh' in entry) expect(hasChinese(entry.regionZh), entry.id).toBe(true);
        if ('subtitle' in entry && entry.subtitle) expect(hasChinese(entry.subtitle), entry.id).toBe(true);
        if ('puzzleType' in entry && entry.puzzleType) expect(hasChinese(entry.puzzleType), entry.id).toBe(true);
      }
    });
  }

  it('标点不同的鼓隆提亚任务不混为同一条翻译', () => {
    const quests = data<MapMarker[]>('totk/quests.json');
    expect(quests.find((entry) => entry.nameEn === 'The Ancient City of Gorondia!')?.name).toBe('古代都市鼓隆提亚！');
    expect(quests.find((entry) => entry.nameEn === 'The Ancient City of Gorondia?')?.name).toBe('发现古代都市鼓隆提亚！？');
    expect(quests.every((entry) => entry.x === null && entry.layer === null)).toBe(true);
  });

  it('同名神兽的地点文本与任务文本按上下文区分', () => {
    const quest = data<MapMarker[]>('botw/quests.json').find((entry) => entry.nameEn === 'Divine Beast Vah Ruta');
    expect(quest?.name).toBe('水之神兽瓦·露塔');
    const boss = data<CompendiumEntry[]>('botw/compendium.json').find((entry) => entry.nameEn === 'Waterblight Ganon');
    expect(boss?.commonLocationsEn).toContain('Divine Beast Vah Ruta');
    expect(boss?.commonLocations).toContain('神兽瓦·露塔');
  });

  it('未腐蚀武器补充词和自译地名不伪标官方翻译', () => {
    const entries = data<CompendiumEntry[]>('totk/compendium.json');
    const pristine = entries.find((entry) => entry.nameEn === "Traveler'S Sword (New)");
    const decayed = entries.find((entry) => entry.nameEn === "Traveler'S Sword");
    expect(pristine?.name).toBe('旅人之剑（未腐蚀）');
    expect(pristine?.localization?.name).toMatchObject({ kind: 'project-translation' });
    expect(pristine?.description).not.toBe(decayed?.description);
    const tablet = data<LocationLabel[]>('totk/locations.json').find((entry) => entry.nameEn === 'Ancient Tablet');
    expect(tablet?.localizationStatus).toBe('translated');
    expect(tablet?.name).toBe('古代石碑');
  });

  it('七类设施点位数量、中文、原图标和分层完整', () => {
    const expected = {
      totk: { skyviewTower: 15, cave: 197, dispenser: 30, techLab: 2, village: 26, shop: 46, chasm: 36 },
      botw: { skyviewTower: 15, cave: 0, dispenser: 0, techLab: 2, village: 24, shop: 37, chasm: 0 },
    } as const;
    for (const game of ['totk', 'botw'] as const) {
      const markers = data<MapMarker[]>(`${game}/markers.json`);
      for (const [category, count] of Object.entries(expected[game])) {
        const entries = markers.filter((entry) => entry.category === category);
        expect(entries, `${game}/${category}`).toHaveLength(count);
        for (const entry of entries) {
          expect(hasChinese(entry.name), entry.id).toBe(true);
          expect(entry.icon, entry.id).toBeTruthy();
          expect(entry.verification).toBe('verified');
          if (category === 'dispenser') expect(['sky', 'surface']).toContain(entry.layer);
          else expect(entry.layer).toBe('surface');
        }
      }
      expect(markers.filter((entry) => entry.category === 'dispenser' && entry.layer === 'sky')).toHaveLength(game === 'totk' ? 25 : 0);
    }
  });

  it('人物关联任务保留英文跳转键，中文逐项对应', () => {
    for (const character of data<Character[]>('characters.json')) {
      expect(character.relatedQuestsZh).toHaveLength(character.relatedQuests.length);
      expect(character.relatedQuestsZh?.every(hasChinese)).toBe(true);
      expect(character.relatedQuests.every((quest) => !hasChinese(quest))).toBe(true);
    }
  });
});
