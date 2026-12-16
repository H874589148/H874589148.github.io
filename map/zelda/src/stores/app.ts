import { defineStore } from 'pinia';
import type { DiscoveryFilter, GameId, LayerId, MapViewState, MarkerCategory, PersistedState } from '../types/data';
import { defaultPersistedState, loadState } from '../services/storage';

export const useAppStore = defineStore('app', {
  state: () => {
    const loaded = loadState();
    return {
      game: loaded.state.game,
      views: loaded.state.views,
      filters: loaded.state.filters,
      dlc: loaded.state.dlc,
      discoveryFilter: loaded.state.discoveryFilter,
      allMarkersHidden: loaded.state.allMarkersHidden,
      spoilersHidden: loaded.state.spoilersHidden,
      reducedMotion: loaded.state.reducedMotion,
      storageWarning: loaded.warning as string | undefined,
    };
  },
  getters: {
    currentView: (state): MapViewState => state.views[state.game],
    currentFilters: (state) => state.filters[state.game],
    dlcEnabled: (state) => state.game === 'botw' && state.dlc.botw,
  },
  actions: {
    setGame(game: GameId) {
      this.game = game;
      if (game === 'botw') this.views.botw.layer = 'surface';
    },
    setLayer(layer: LayerId) {
      if (this.game === 'botw' && layer !== 'surface') return;
      this.views[this.game].layer = layer;
    },
    updateView(center: [number, number], zoom: number) {
      this.views[this.game].center = center;
      this.views[this.game].zoom = zoom;
    },
    setFilter(category: MarkerCategory, enabled: boolean) {
      this.filters[this.game][category] = enabled;
    },
    setMajorQuests(enabled: boolean) {
      this.setFilter('mainQuest', enabled);
      if (this.game === 'totk') this.setFilter('sideAdventure', enabled);
    },
    setMinorQuests(enabled: boolean) {
      this.setFilter('sideQuest', enabled);
      this.setFilter('shrineQuest', enabled);
    },
    setDiscoveryFilter(value: DiscoveryFilter) {
      this.discoveryFilter = value;
    },
    setDlc(enabled: boolean) {
      if (this.game === 'botw') this.dlc.botw = enabled;
    },
    resetView() {
      this.views[this.game] = { center: [0, 0], zoom: 3, layer: this.game === 'totk' ? 'surface' : 'surface' };
    },
    persistedFields() {
      return {
        schemaVersion: 1 as const,
        game: this.game,
        views: this.views,
        filters: this.filters,
        dlc: this.dlc,
        discoveryFilter: this.discoveryFilter,
        allMarkersHidden: this.allMarkersHidden,
        spoilersHidden: this.spoilersHidden,
        reducedMotion: this.reducedMotion,
      };
    },
    applyState(state: PersistedState) {
      const defaults = defaultPersistedState();
      this.game = state.game;
      this.views = state.views;
      this.filters = state.filters;
      this.dlc = state.dlc;
      this.discoveryFilter = state.discoveryFilter ?? defaults.discoveryFilter;
      this.allMarkersHidden = state.allMarkersHidden;
      this.spoilersHidden = state.spoilersHidden;
      this.reducedMotion = state.reducedMotion;
    },
  },
});
