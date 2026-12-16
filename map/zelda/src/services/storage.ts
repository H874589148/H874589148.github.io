import { z } from 'zod';
import type { FilterState, GameId, PersistedState } from '../types/data';

export const STORAGE_KEY = 'zelda-pad:v1:state';

const filters: FilterState = {
  shrine: true,
  korok: true,
  mainQuest: false,
  sideAdventure: false,
  sideQuest: false,
  shrineQuest: false,
  dragonTear: false,
  skyviewTower: false,
  cave: false,
  dispenser: false,
  techLab: false,
  village: false,
  shop: false,
  chasm: false,
};

export function defaultPersistedState(): PersistedState {
  return {
    schemaVersion: 1,
    game: 'totk',
    views: {
      totk: { center: [0, 0], zoom: 3, layer: 'surface' },
      botw: { center: [0, 0], zoom: 3, layer: 'surface' },
    },
    filters: { totk: { ...filters }, botw: { ...filters } },
    dlc: { totk: false, botw: false },
    discoveryFilter: 'all',
    allMarkersHidden: false,
    spoilersHidden: true,
    reducedMotion: false,
    discovered: { totk: [], botw: [] },
  };
}

const stateSchema = z.object({
  schemaVersion: z.literal(1),
  game: z.enum(['totk', 'botw']),
  views: z.record(z.string(), z.object({ center: z.tuple([z.number(), z.number()]), zoom: z.number().min(2).max(10), layer: z.enum(['sky', 'surface', 'depths']) })),
  filters: z.record(z.string(), z.record(z.string(), z.boolean())),
  dlc: z.record(z.string(), z.boolean()),
  discoveryFilter: z.enum(['all', 'undiscovered', 'discovered']),
  allMarkersHidden: z.boolean(),
  spoilersHidden: z.boolean(),
  reducedMotion: z.boolean(),
  discovered: z.record(z.string(), z.array(z.string())),
});

function normalize(value: unknown): PersistedState {
  const defaults = defaultPersistedState();
  const parsed = stateSchema.parse(value);
  const game = parsed.game as GameId;
  return {
    ...defaults,
    ...parsed,
    game,
    views: {
      totk: { ...defaults.views.totk, ...parsed.views.totk },
      botw: { ...defaults.views.botw, ...parsed.views.botw, layer: 'surface' },
    },
    filters: {
      totk: { ...defaults.filters.totk, ...parsed.filters.totk },
      botw: { ...defaults.filters.botw, ...parsed.filters.botw },
    },
    dlc: { totk: false, botw: Boolean(parsed.dlc.botw) },
    discovered: {
      totk: [...new Set(parsed.discovered.totk ?? [])],
      botw: [...new Set(parsed.discovered.botw ?? [])],
    },
  };
}

export function loadState(): { state: PersistedState; warning?: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: defaultPersistedState() };
    return { state: normalize(JSON.parse(raw)) };
  } catch {
    return { state: defaultPersistedState(), warning: '本地设置无法读取，已恢复默认值。可导入此前导出的进度备份。' };
  }
}

export function saveState(state: PersistedState): string | undefined {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return undefined;
  } catch {
    return '浏览器存储不可用或空间不足；本次更改仅在当前页面有效，请导出进度备份。';
  }
}

export function exportState(state: PersistedState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString(), application: 'zelda-purah-pad' }, null, 2);
}

export function importState(raw: string): PersistedState {
  return normalize(JSON.parse(raw));
}
