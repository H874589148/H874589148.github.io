export type GameId = 'totk' | 'botw';
export type LayerId = 'sky' | 'surface' | 'depths';
export type MarkerCategory = 'shrine' | 'korok' | 'mainQuest' | 'sideAdventure' | 'sideQuest' | 'shrineQuest' | 'dragonTear' | 'skyviewTower' | 'cave' | 'dispenser' | 'techLab' | 'village' | 'shop' | 'chasm';
export type CompendiumCategory = 'creatures' | 'monsters' | 'materials' | 'equipment' | 'treasure';
export type DiscoveryFilter = 'all' | 'undiscovered' | 'discovered';

export interface WorldPosition {
  X: number;
  Y: number;
  Z: number;
}

export interface TranslationEvidence {
  kind: 'game-text' | 'project-translation' | 'project';
  source: string;
  textId?: string;
  method?: string;
  qualifier?: string;
}

export type LocalizationEvidence = Record<string, TranslationEvidence | TranslationEvidence[]>;

export interface MapMarker {
  id: string;
  game: GameId;
  category: MarkerCategory;
  layer: LayerId | null;
  name: string;
  nameEn: string;
  x: number | null;
  y: number | null;
  z: number | null;
  region: string;
  regionZh: string;
  dlc: boolean;
  seedWeight: number;
  description?: string;
  descriptionEn?: string;
  subtitle?: string;
  subtitleEn?: string;
  puzzleType?: string;
  puzzleTypeEn?: string;
  guideUrl?: string;
  source: string;
  verification: string;
  localizationStatus: 'pending' | 'reviewed' | 'translated';
  localization?: LocalizationEvidence;
  messageId?: string;
  icon?: string;
  route?: { end: WorldPosition };
}

export interface LocationLabel {
  id: string;
  game: GameId;
  messageId: string;
  name: string;
  nameEn: string;
  x: number;
  y: number;
  z: number;
  layer: LayerId;
  showLevel: 1 | 2 | 4 | 8;
  kind: number | string;
  localizationStatus: 'pending' | 'reviewed' | 'translated';
  localization?: LocalizationEvidence;
}

export interface CompendiumEntry {
  id: string;
  game: GameId;
  entryId: number;
  name: string;
  nameEn: string;
  category: CompendiumCategory;
  description: string;
  descriptionEn: string;
  commonLocations: string[];
  commonLocationsEn?: string[];
  drops: string[];
  dropsEn?: string[];
  dlc: boolean;
  image: string;
  source: string;
  verification: string;
  localizationStatus: 'pending' | 'reviewed' | 'translated';
  localization?: LocalizationEvidence;
}

export interface Character {
  id: string;
  game: GameId;
  name: string;
  role: string;
  summary: string;
  spoiler: string;
  relatedQuests: string[];
  relatedQuestsZh?: string[];
  image: string;
  source: string;
  verification: string;
}

export interface MarkerRegion {
  id: string;
  game: GameId;
  layer: LayerId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  count: number;
  url: string;
}

export interface WorldBounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

export interface GameDataset {
  markers: MapMarker[];
  locations: LocationLabel[];
  compendium: CompendiumEntry[];
  regions: MarkerRegion[];
  loadedRegionIds: string[];
}

export interface SourceRecord {
  id: string;
  title: string;
  author: string;
  url: string;
  license: string;
  usage: string;
  localFiles: string;
  modification: string;
  retrievedAt: string;
}

export interface MapViewState {
  center: [number, number];
  zoom: number;
  layer: LayerId;
}

export type FilterState = Record<MarkerCategory, boolean>;

export interface PersistedState {
  schemaVersion: 1;
  game: GameId;
  views: Record<GameId, MapViewState>;
  filters: Record<GameId, FilterState>;
  dlc: Record<GameId, boolean>;
  discoveryFilter: DiscoveryFilter;
  allMarkersHidden: boolean;
  spoilersHidden: boolean;
  reducedMotion: boolean;
  discovered: Record<GameId, string[]>;
}
