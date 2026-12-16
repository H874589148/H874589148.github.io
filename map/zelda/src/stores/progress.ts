import { defineStore } from 'pinia';
import type { GameId, PersistedState } from '../types/data';
import { loadState } from '../services/storage';

interface LastAction {
  id: string;
  game: GameId;
  wasDiscovered: boolean;
}

export const useProgressStore = defineStore('progress', {
  state: () => {
    const loaded = loadState();
    return {
      discovered: loaded.state.discovered,
      lastAction: null as LastAction | null,
      notice: '',
    };
  },
  getters: {
    discoveredSet: (state) => (game: GameId): ReadonlySet<string> => new Set(state.discovered[game]),
  },
  actions: {
    isDiscovered(id: string, game: GameId): boolean {
      return this.discovered[game].includes(id);
    },
    setDiscovered(id: string, game: GameId, value: boolean) {
      const current = this.discovered[game].includes(id);
      if (current === value) return;
      this.lastAction = { id, game, wasDiscovered: current };
      if (value) this.discovered[game].push(id);
      else this.discovered[game] = this.discovered[game].filter((item) => item !== id);
      this.notice = value ? '已标记为发现' : '已恢复为未发现';
    },
    toggle(id: string, game: GameId) {
      this.setDiscovered(id, game, !this.isDiscovered(id, game));
    },
    undo() {
      if (!this.lastAction) return;
      const action = this.lastAction;
      this.lastAction = null;
      this.setDiscovered(action.id, action.game, action.wasDiscovered);
      this.lastAction = null;
      this.notice = '已撤销上一次标记';
    },
    resetGame(game: GameId) {
      this.discovered[game] = [];
      this.lastAction = null;
      this.notice = game === 'totk' ? '已重置王国之泪进度' : '已重置旷野之息进度';
    },
    replaceAll(discovered: PersistedState['discovered']) {
      this.discovered = { totk: [...discovered.totk], botw: [...discovered.botw] };
      this.lastAction = null;
      this.notice = '进度备份已导入';
    },
  },
});

