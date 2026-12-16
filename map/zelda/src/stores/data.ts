import { defineStore } from 'pinia';
import { loadCharacters, loadCompendium, loadGameDataset, loadMarkerRegions, loadSources } from '../services/data';
import type { Character, GameDataset, GameId, LayerId, SourceRecord, WorldBounds } from '../types/data';

export const useDataStore = defineStore('data', {
  state: () => ({
    datasets: { totk: undefined, botw: undefined } as Record<GameId, GameDataset | undefined>,
    compendiumLoaded: { totk: false, botw: false } as Record<GameId, boolean>,
    characters: [] as Character[],
    sources: [] as SourceRecord[],
    loading: {} as Record<string, boolean>,
    errors: {} as Record<string, string>,
  }),
  actions: {
    async ensureGame(game: GameId) {
      if (this.datasets[game]) return this.datasets[game]!;
      if (this.loading[game]) {
        while (this.loading[game]) await new Promise((resolve) => setTimeout(resolve, 30));
        if (this.datasets[game]) return this.datasets[game]!;
      }
      this.loading[game] = true;
      this.errors[game] = '';
      try {
        const dataset = await loadGameDataset(game);
        this.datasets[game] = dataset;
        return dataset;
      } catch (error) {
        this.errors[game] = error instanceof Error ? error.message : '地图数据加载失败';
        throw error;
      } finally {
        this.loading[game] = false;
      }
    },
    async loadRegions(game: GameId, regionIds: string[]) {
      const dataset = await this.ensureGame(game);
      const loaded = new Set(dataset.loadedRegionIds);
      const regions = dataset.regions.filter((region) => regionIds.includes(region.id) && !loaded.has(region.id));
      if (!regions.length) return dataset;
      const key = `${game}-regions`;
      this.loading[key] = true;
      this.errors[key] = '';
      try {
        const chunks = await loadMarkerRegions(regions);
        const markers = new Map(dataset.markers.map((marker) => [marker.id, marker]));
        for (const marker of chunks.flat()) markers.set(marker.id, marker);
        dataset.markers = [...markers.values()];
        dataset.loadedRegionIds = [...new Set([...dataset.loadedRegionIds, ...regions.map((region) => region.id)])];
        return dataset;
      } catch (error) {
        this.errors[key] = error instanceof Error ? error.message : '地图点位分块加载失败';
        throw error;
      } finally {
        this.loading[key] = false;
      }
    },
    async ensureRegions(game: GameId, layer: LayerId, bounds: WorldBounds) {
      const dataset = await this.ensureGame(game);
      const ids = dataset.regions.filter((region) => {
        return region.layer === layer && region.minX <= bounds.east && region.maxX >= bounds.west
          && region.minZ <= bounds.north && region.maxZ >= bounds.south;
      }).map((region) => region.id);
      return this.loadRegions(game, ids);
    },
    async ensureAllMarkers(game: GameId) {
      const dataset = await this.ensureGame(game);
      return this.loadRegions(game, dataset.regions.map((region) => region.id));
    },
    async ensureCompendium(game: GameId) {
      const dataset = await this.ensureGame(game);
      if (this.compendiumLoaded[game]) return dataset;
      const key = `${game}-compendium`;
      this.loading[key] = true;
      this.errors[key] = '';
      try {
        dataset.compendium = await loadCompendium(game);
        this.compendiumLoaded[game] = true;
        return dataset;
      } catch (error) {
        this.errors[key] = error instanceof Error ? error.message : '图鉴数据加载失败';
        throw error;
      } finally {
        this.loading[key] = false;
      }
    },
    async ensureCharacters() {
      if (this.characters.length) return;
      this.loading.characters = true;
      try {
        this.characters = await loadCharacters();
      } finally {
        this.loading.characters = false;
      }
    },
    async ensureSources() {
      if (this.sources.length) return;
      this.loading.sources = true;
      try {
        this.sources = await loadSources();
      } finally {
        this.loading.sources = false;
      }
    },
  },
});
