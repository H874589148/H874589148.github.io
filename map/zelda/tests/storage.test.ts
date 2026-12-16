import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPersistedState, exportState, importState, loadState, saveState, STORAGE_KEY } from '../src/services/storage';

const memory = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
  clear: () => memory.clear(),
};

describe('版本化本地状态', () => {
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('localStorage', localStorageMock);
  });

  it('保存并恢复两作独立进度', () => {
    const state = defaultPersistedState();
    state.discovered.totk = ['a', 'a', 'b'];
    state.discovered.botw = ['c'];
    expect(saveState(state)).toBeUndefined();
    const loaded = loadState().state;
    expect(loaded.discovered.totk).toEqual(['a', 'b']);
    expect(loaded.discovered.botw).toEqual(['c']);
  });

  it('旧备份合并新增设施筛选键且不改变进度 schema', () => {
    const state = defaultPersistedState();
    state.filters.totk.cave = true;
    state.filters.botw.village = true;
    const imported = importState(JSON.stringify(state));
    expect(imported.schemaVersion).toBe(1);
    expect(imported.filters.totk.cave).toBe(true);
    expect(imported.filters.botw.village).toBe(true);
    expect(imported.filters.totk.dispenser).toBe(false);
    expect(imported.filters.botw.chasm).toBe(false);
  });

  it('损坏数据回退默认值并给出提示', () => {
    memory.set(STORAGE_KEY, '{broken');
    const loaded = loadState();
    expect(loaded.state.game).toBe('totk');
    expect(loaded.warning).toContain('恢复默认值');
  });

  it('导入强制旷野之息为地面，导出包含 schema', () => {
    const state = defaultPersistedState();
    state.views.botw.layer = 'sky';
    const imported = importState(JSON.stringify(state));
    expect(imported.views.botw.layer).toBe('surface');
    expect(JSON.parse(exportState(imported)).schemaVersion).toBe(1);
  });
});
