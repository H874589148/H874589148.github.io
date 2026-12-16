import type { Character, CompendiumEntry, GameDataset, GameId, MapMarker, MarkerRegion, SourceRecord } from '../types/data';
import { staticUrl } from './static-url';

const datasetCache = new Map<GameId, Promise<GameDataset>>();
const compendiumCache = new Map<GameId, Promise<CompendiumEntry[]>>();
const regionCache = new Map<string, Promise<MapMarker[]>>();
let characterCache: Promise<Character[]> | undefined;
let sourceCache: Promise<SourceRecord[]> | undefined;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(staticUrl(url));
  if (!response.ok) throw new Error(`资源加载失败（${response.status}）：${url}`);
  return await response.json() as T;
}

export function loadGameDataset(game: GameId): Promise<GameDataset> {
  if (!datasetCache.has(game)) {
    datasetCache.set(game, Promise.all([
      fetchJson<GameDataset['markers']>(`/data/${game}/quests.json`),
      fetchJson<GameDataset['locations']>(`/data/${game}/locations.json`),
      fetchJson<MarkerRegion[]>(`/data/${game}/marker-regions.json`),
    ]).then(([markers, locations, regions]) => ({
      markers, locations, regions, loadedRegionIds: [], compendium: [],
    })).catch((error) => {
      datasetCache.delete(game);
      throw error;
    }));
  }
  return datasetCache.get(game)!;
}

export function loadMarkerRegions(regions: MarkerRegion[]): Promise<MapMarker[][]> {
  return Promise.all(regions.map((region) => {
    if (!regionCache.has(region.id)) {
      regionCache.set(region.id, fetchJson<MapMarker[]>(region.url).catch((error) => {
        regionCache.delete(region.id);
        throw error;
      }));
    }
    return regionCache.get(region.id)!;
  }));
}

export function loadCompendium(game: GameId): Promise<CompendiumEntry[]> {
  if (!compendiumCache.has(game)) {
    compendiumCache.set(game, fetchJson<CompendiumEntry[]>(`/data/${game}/compendium.json`).then((entries) => (
      entries.map((entry) => ({ ...entry, image: staticUrl(entry.image) }))
    )).catch((error) => {
      compendiumCache.delete(game);
      throw error;
    }));
  }
  return compendiumCache.get(game)!;
}

export function loadCharacters(): Promise<Character[]> {
  characterCache ??= fetchJson<Character[]>('/data/characters.json').catch((error) => {
    characterCache = undefined;
    throw error;
  });
  return characterCache;
}

export function loadSources(): Promise<SourceRecord[]> {
  sourceCache ??= fetchJson<SourceRecord[]>('/data/sources.json').catch((error) => {
    sourceCache = undefined;
    throw error;
  });
  return sourceCache;
}
