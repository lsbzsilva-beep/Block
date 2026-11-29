import type * as THREE from 'three';
import type { ChunkBiome } from './terrain';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  disabled?: boolean;
}

export type LootType = 'food' | 'water' | 'medkit' | 'ammo' | 'scrap' | 'grenade';

export type WeaponId = 'm4' | 'shotgun' | 'rifle' | 'crowbar';

export type KeyId = 'police' | 'hospital' | 'quarantine';

export const KEY_LABELS: Record<KeyId, string> = {
  police: 'Chave Delegacia',
  hospital: 'Chave Farmácia',
  quarantine: 'Cartão Quarentena',
};

export interface WeaponDefinition {
  id: WeaponId;
  shortName: string;
  label: string;
  damageHead: number;
  damageBody: number;
  cooldown: number;
  clipSize: number;
  pellets: number;
  spread: number;
  range: number;
  adsFov: number;
  melee: boolean;
}

export const WEAPON_STATS: Record<WeaponId, WeaponDefinition> = {
  m4: {
    id: 'm4',
    shortName: 'M4',
    label: 'Carabina M4A1',
    damageHead: 88,
    damageBody: 36,
    cooldown: 0.135,
    clipSize: 30,
    pellets: 1,
    spread: 0.008,
    range: 160,
    adsFov: 48,
    melee: false,
  },
  shotgun: {
    id: 'shotgun',
    shortName: '12G',
    label: 'Escopeta Tática 12G',
    damageHead: 34,
    damageBody: 22,
    cooldown: 0.72,
    clipSize: 8,
    pellets: 6,
    spread: 0.068,
    range: 42,
    adsFov: 56,
    melee: false,
  },
  rifle: {
    id: 'rifle',
    shortName: 'RFL',
    label: 'Rifle de Caça',
    damageHead: 185,
    damageBody: 92,
    cooldown: 0.85,
    clipSize: 6,
    pellets: 1,
    spread: 0.001,
    range: 220,
    adsFov: 32,
    melee: false,
  },
  crowbar: {
    id: 'crowbar',
    shortName: 'PÉ',
    label: 'Pé de Cabra',
    damageHead: 85,
    damageBody: 58,
    cooldown: 0.46,
    clipSize: 0,
    pellets: 1,
    spread: 0,
    range: 3.3,
    adsFov: 62,
    melee: true,
  },
};

export type InteractableKind =
  | 'door'
  | 'drawer'
  | 'trunk'
  | 'fridge'
  | 'safe'
  | 'campfire'
  | 'weapon_pickup'
  | 'key_pickup';

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  z: number;
  pivot: THREE.Object3D;
  isOpen: boolean;
  isBroken: boolean;
  looted: boolean;
  animProgress: number;
  openDir: { x: number; z: number };
  openAngle: number;
  closedAngle: number;
  spawnOffsetY: number;
  lootPool: LootType[];
  lootChance: number;
  doorCollider?: AABB;
  label: string;
  locked?: boolean;
  requiredKey?: KeyId;
  buildingIdx?: number;
  weaponId?: WeaponId;
  keyId?: KeyId;
}

export interface ExplosiveBarrel {
  id: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  exploded: boolean;
  mesh: THREE.Group;
  collider: AABB;
}

export interface UndergroundZone {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface AlarmZone {
  id?: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
  triggered: boolean;
}

export interface ChunkSavedState {
  lootedIds: Set<string>;
  openedDoorIds: Set<string>;
  unlockedDoorIds: Set<string>;
  explodedBarrelIds: Set<string>;
  collectedLootIds: Set<string>;
  triggeredAlarmIds: Set<string>;
}

export interface BuiltWorldChunk {
  cx: number;
  cz: number;
  key: string;
  biome: ChunkBiome;
  group: THREE.Group;
  colliders: AABB[];
  interactables: WorldInteractable[];
  explosiveBarrels: ExplosiveBarrel[];
  lightAnchors: LightSourceAnchor[];
  smokeAnchors: Array<{ x: number; y: number; z: number; kind?: 'smoke' | 'mist' }>;
  lootSpawns: Array<{ id: string; x: number; y: number; z: number; type: LootType }>;
  alarmZones: Array<AlarmZone & { id: string }>;
  undergroundZones: UndergroundZone[];
  minimapBuildings: MinimapBuilding[];
  minimapRoads: MinimapRoad[];
  minimapMarkers: MinimapMarker[];
  animalSpawns: Array<{ species: AnimalSpecies; x: number; y: number; z: number; angle: number }>;
  beaconLight: THREE.Mesh | null;
  workbenchPos: THREE.Vector3 | null;
  dispose: () => void;
}

export interface MinimapMarker {
  x: number;
  z: number;
  kind: 'metro' | 'campfire' | 'barrel' | 'vault' | 'weapon' | 'watchtower' | 'bridge';
  label?: string;
}

export interface LootDefinition {
  color: number;
  label: string;
  shortName: string;
}

export const LOOT_DEFINITIONS: Record<LootType, LootDefinition> = {
  food: { color: 0xc2652a, label: 'Ração Enlatada (+35 Fome, +10 Vida)', shortName: 'Ração' },
  water: { color: 0x3b7ea1, label: 'Água Purificada (+40 Sede, +30 Energia)', shortName: 'Água' },
  medkit: { color: 0xb53737, label: 'Kit Médico (+45 Vida, Cura Sangramento)', shortName: 'Kit Médico' },
  ammo: { color: 0xa68b36, label: 'Caixa de Munição (+45 Balas)', shortName: 'Munição' },
  scrap: { color: 0x717d8c, label: 'Sucata Tática (+1 Sucata · Bancada)', shortName: 'Sucata' },
  grenade: { color: 0x5b7a32, label: 'Granada Improvisada (+1 Granada)', shortName: 'Granada' },
};

export type ZombieClass = 'walker' | 'runner' | 'brute' | 'spitter';

export interface ZombieRig {
  root: THREE.Group;
  head: THREE.Mesh;
  torso: THREE.Mesh;
  headHit: THREE.Mesh;
  bodyHit: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
}

export interface ZombieEntity {
  rig: ZombieRig;
  zClass: ZombieClass;
  name: string;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  damage: number;
  scale: number;
  walkPhase: number;
  wanderAngle: number;
  wanderTimer: number;
  hurtTimer: number;
  alertTimer: number;
  losTimer: number;
  hasLos: boolean;
  lungeTimer: number;
  lungeCooldown: number;
  spitCooldown: number;
  dead: boolean;
  deathTimer: number;
  attackCooldown: number;
  groanTimer: number;
}

export interface ToxicProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export interface ThrownGrenade {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  fuse: number;
}

export interface LightSourceAnchor {
  pos: THREE.Vector3;
  color: number;
  baseIntensity: number;
  phase: number;
  flicker: boolean;
  nightOnly: boolean;
  flameMesh?: THREE.Mesh;
}

export interface MinimapBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'building' | 'ruin' | 'house' | 'special' | 'hospital' | 'police' | 'military';
  label?: string;
  containerTotal?: number;
  containerLooted?: number;
  looted?: boolean;
}

export type AnimalSpecies = 'deer' | 'fox' | 'rabbit' | 'bird';

export interface AnimalEntity {
  id: number;
  root: THREE.Group;
  headPivot?: THREE.Group;
  tailPivot?: THREE.Group;
  leftWingPivot?: THREE.Group;
  rightWingPivot?: THREE.Group;
  legPivots: THREE.Group[];
  species: AnimalSpecies;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  baseY: number;
  angle: number;
  speed: number;
  wanderTimer: number;
  idleTimer: number;
  fleeTimer: number;
  phase: number;
}

export interface MinimapRoad {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'road' | 'sidewalk' | 'creek' | 'trail';
}

export type StartTimePreset = 'sunset' | 'day' | 'night';
export type DifficultyMode = 'normal' | 'hard' | 'nightmare';

export interface MatchStartConfig {
  seed: string;
  startTime: StartTimePreset;
  difficulty: DifficultyMode;
}

export type MapItemType =
  | 'asphalt_6'
  | 'asphalt_12'
  | 'asphalt_lane'
  | 'sidewalk_6'
  | 'crosswalk'
  | 'manhole'
  | 'asphalt_rect'
  | 'sidewalk_rect'
  | 'plaza_central'
  | 'house_1'
  | 'house_2'
  | 'house_ruined'
  | 'building_apt'
  | 'building_office'
  | 'skyscraper'
  | 'corner_shop'
  | 'church'
  | 'watchtower'
  | 'overpass'
  | 'ferris_wheel'
  | 'construction_site'
  | 'skybridge'
  | 'cabin_forest'
  | 'campsite_forest'
  | 'ranger_post'
  | 'hospital'
  | 'police_station'
  | 'supermarket'
  | 'gas_station'
  | 'fire_station'
  | 'bank'
  | 'pharmacy'
  | 'school'
  | 'warehouse'
  | 'diner'
  | 'motel'
  | 'military_camp'
  | 'military_checkpoint'
  | 'quarantine_zone'
  | 'metro_entrance'
  | 'car_police'
  | 'car_red'
  | 'car_yellow'
  | 'car_blue'
  | 'car_silver'
  | 'van_white'
  | 'school_bus'
  | 'crashed_heli'
  | 'wreck_pile'
  | 'sign_stop'
  | 'sign_warning'
  | 'sign_highway'
  | 'trail_sign'
  | 'traffic_light'
  | 'barrier'
  | 'sandbag_wall'
  | 'chain_fence'
  | 'tree_oak'
  | 'tree_pine'
  | 'tree_sequoia'
  | 'tree_dead'
  | 'tree_stump'
  | 'tall_grass'
  | 'boulder'
  | 'fallen_log'
  | 'bush'
  | 'planter'
  | 'bench'
  | 'bus_stop'
  | 'newsstand'
  | 'street_lamp'
  | 'trash_bin'
  | 'dumpster'
  | 'hydrant'
  | 'fire_barrel'
  | 'explosive_barrel'
  | 'campfire'
  | 'loot_crate';

export interface PlacedMapItem {
  id: string;
  type: MapItemType;
  x: number;
  z: number;
  rotY: number;
  w?: number;
  d?: number;
  floors?: number;
  variant?: number;
}

export interface MapCatalogItem {
  type: MapItemType;
  category: string;
  label: string;
  w: number;
  h: number;
  d: number;
  defaultSnap: number;
  paintable?: boolean;
  color: string;
}

export const MAP_CATALOG: MapCatalogItem[] = [
  // Vias & Terreno
  { type: 'asphalt_6', category: 'roads', label: 'Asfalto 6×6m', w: 6, h: 0.15, d: 6, defaultSnap: 6, paintable: true, color: '#475569' },
  { type: 'asphalt_12', category: 'roads', label: 'Avenida 12×12m', w: 12, h: 0.15, d: 12, defaultSnap: 6, paintable: true, color: '#334155' },
  { type: 'asphalt_lane', category: 'roads', label: 'Rua c/ Faixa 6×12m', w: 6, h: 0.18, d: 12, defaultSnap: 6, paintable: true, color: '#eab308' },
  { type: 'sidewalk_6', category: 'roads', label: 'Calçada 6×6m', w: 6, h: 0.24, d: 6, defaultSnap: 6, paintable: true, color: '#94a3b8' },
  { type: 'crosswalk', category: 'roads', label: 'Faixa Pedestres', w: 8, h: 0.18, d: 2.6, defaultSnap: 2, color: '#e2e8f0' },
  { type: 'manhole', category: 'roads', label: 'Bueiro', w: 1.4, h: 0.2, d: 1.4, defaultSnap: 1, color: '#64748b' },
  { type: 'plaza_central', category: 'roads', label: 'Praça c/ Fonte', w: 26, h: 2.6, d: 26, defaultSnap: 6, color: '#60a5fa' },

  // Casas & Prédios
  { type: 'house_1', category: 'buildings', label: 'Casa Térrea', w: 10, h: 7.2, d: 8, defaultSnap: 2, color: '#d97706' },
  { type: 'house_2', category: 'buildings', label: 'Sobrado 2 Pisos', w: 10, h: 11, d: 10, defaultSnap: 2, color: '#b45309' },
  { type: 'house_ruined', category: 'buildings', label: 'Casa Abandonada', w: 10, h: 7.2, d: 8, defaultSnap: 2, color: '#78716c' },
  { type: 'cabin_forest', category: 'buildings', label: 'Cabana Floresta', w: 8, h: 5.5, d: 8, defaultSnap: 2, color: '#92400e' },
  { type: 'campsite_forest', category: 'buildings', label: 'Acampamento Floresta', w: 7, h: 2.6, d: 7, defaultSnap: 2, color: '#65a30d' },
  { type: 'ranger_post', category: 'buildings', label: 'Posto de Vigia Florestal', w: 6.4, h: 14.0, d: 6.4, defaultSnap: 2, color: '#b45309' },
  { type: 'building_apt', category: 'buildings', label: 'Prédio 3 Andares', w: 14, h: 12.6, d: 12, defaultSnap: 2, color: '#c2410c' },
  { type: 'building_office', category: 'buildings', label: 'Torre Escritório', w: 14, h: 16.4, d: 12, defaultSnap: 2, color: '#64748b' },
  { type: 'skyscraper', category: 'buildings', label: 'Arranha-Céu Ruínas', w: 14, h: 20, d: 14, defaultSnap: 2, color: '#52525b' },
  { type: 'skybridge', category: 'buildings', label: 'Passarela Aérea', w: 10, h: 3.0, d: 3.6, defaultSnap: 2, color: '#94a3b8' },
  { type: 'corner_shop', category: 'buildings', label: 'Loja de Esquina', w: 12, h: 4.8, d: 10, defaultSnap: 2, color: '#16a34a' },
  { type: 'church', category: 'buildings', label: 'Igreja Gótica', w: 12, h: 18, d: 18, defaultSnap: 2, color: '#a8a29e' },
  { type: 'watchtower', category: 'buildings', label: 'Torre de Vigia', w: 5.2, h: 11.6, d: 5.2, defaultSnap: 2, color: '#92400e' },
  { type: 'construction_site', category: 'buildings', label: 'Obra / Andaimes', w: 14, h: 15, d: 12, defaultSnap: 2, color: '#eab308' },

  // Serviços Públicos & POIs
  { type: 'hospital', category: 'services', label: 'Hospital', w: 14, h: 6.4, d: 12, defaultSnap: 2, color: '#ef4444' },
  { type: 'police_station', category: 'services', label: 'Delegacia', w: 14, h: 6.2, d: 12, defaultSnap: 2, color: '#2563eb' },
  { type: 'supermarket', category: 'services', label: 'Supermercado', w: 16, h: 6.4, d: 12, defaultSnap: 2, color: '#10b981' },
  { type: 'gas_station', category: 'services', label: 'Posto de Gasolina', w: 14, h: 4.8, d: 12, defaultSnap: 2, color: '#f97316' },
  { type: 'fire_station', category: 'services', label: 'Bombeiros', w: 16, h: 8.6, d: 14, defaultSnap: 2, color: '#dc2626' },
  { type: 'bank', category: 'services', label: 'Banco Central', w: 16, h: 8.4, d: 14, defaultSnap: 2, color: '#eab308' },
  { type: 'pharmacy', category: 'services', label: 'Farmácia', w: 12, h: 4.8, d: 10, defaultSnap: 2, color: '#22c55e' },
  { type: 'school', category: 'services', label: 'Escola', w: 16, h: 8.6, d: 14, defaultSnap: 2, color: '#f59e0b' },
  { type: 'warehouse', category: 'buildings', label: 'Galpão Industrial', w: 16, h: 7.4, d: 14, defaultSnap: 2, color: '#78716c' },
  { type: 'diner', category: 'services', label: 'Lanchonete', w: 12, h: 4.8, d: 10, defaultSnap: 2, color: '#fb7185' },
  { type: 'motel', category: 'buildings', label: 'Motel 2 Andares', w: 16, h: 8.4, d: 12, defaultSnap: 2, color: '#0ea5e9' },
  { type: 'military_camp', category: 'services', label: 'Base Militar', w: 14, h: 4.2, d: 12, defaultSnap: 2, color: '#4d7c0f' },
  { type: 'military_checkpoint', category: 'services', label: 'Bloqueio Militar', w: 12, h: 4.5, d: 8, defaultSnap: 2, color: '#65a30d' },
  { type: 'quarantine_zone', category: 'services', label: 'Zona Quarentena', w: 18, h: 5.0, d: 16, defaultSnap: 2, color: '#eab308' },
  { type: 'metro_entrance', category: 'services', label: 'Entrada de Metrô', w: 8, h: 4.0, d: 10, defaultSnap: 2, color: '#1d4ed8' },

  // Veículos & Destroços
  { type: 'car_police', category: 'vehicles', label: 'Viatura Polícia', w: 2.2, h: 1.7, d: 4.2, defaultSnap: 1, color: '#3b82f6' },
  { type: 'car_red', category: 'vehicles', label: 'Carro Enferrujado', w: 2.2, h: 1.6, d: 4.2, defaultSnap: 1, color: '#dc2626' },
  { type: 'car_yellow', category: 'vehicles', label: 'Táxi Amarelo', w: 2.2, h: 1.6, d: 4.2, defaultSnap: 1, color: '#eab308' },
  { type: 'car_blue', category: 'vehicles', label: 'Carro Azul', w: 2.2, h: 1.6, d: 4.2, defaultSnap: 1, color: '#0284c7' },
  { type: 'car_silver', category: 'vehicles', label: 'Carro Prata', w: 2.2, h: 1.6, d: 4.2, defaultSnap: 1, color: '#9ca3af' },
  { type: 'van_white', category: 'vehicles', label: 'Van / Ambulância', w: 2.4, h: 2.1, d: 5.2, defaultSnap: 1, color: '#e2e8f0' },
  { type: 'school_bus', category: 'vehicles', label: 'Ônibus Escolar', w: 3.2, h: 2.9, d: 9.0, defaultSnap: 1, color: '#f59e0b' },
  { type: 'wreck_pile', category: 'vehicles', label: 'Carros Batidos', w: 5.2, h: 2.0, d: 6.2, defaultSnap: 1, color: '#b91c1c' },
  { type: 'crashed_heli', category: 'vehicles', label: 'Helicóptero Caído', w: 7.0, h: 3.4, d: 11.0, defaultSnap: 1, color: '#65a30d' },

  // Placas & Sinalização
  { type: 'sign_stop', category: 'signs', label: 'Placa PARE', w: 0.9, h: 3.0, d: 0.4, defaultSnap: 1, color: '#dc2626' },
  { type: 'sign_warning', category: 'signs', label: 'Placa Alerta', w: 0.9, h: 3.0, d: 0.4, defaultSnap: 1, color: '#facc15' },
  { type: 'sign_highway', category: 'signs', label: 'Placa Rodovia', w: 4.6, h: 4.8, d: 0.6, defaultSnap: 1, color: '#15803d' },
  { type: 'trail_sign', category: 'signs', label: 'Placa de Trilha', w: 1.4, h: 2.8, d: 0.6, defaultSnap: 1, color: '#92400e' },
  { type: 'traffic_light', category: 'signs', label: 'Semáforo', w: 1.8, h: 5.2, d: 0.8, defaultSnap: 1, color: '#f97316' },
  { type: 'barrier', category: 'signs', label: 'Barreira Trânsito', w: 2.2, h: 1.1, d: 0.75, defaultSnap: 1, color: '#ea580c' },
  { type: 'sandbag_wall', category: 'signs', label: 'Barricada Sacos', w: 3.6, h: 1.1, d: 1.0, defaultSnap: 1, color: '#a3906b' },
  { type: 'chain_fence', category: 'signs', label: 'Cerca Alambrado', w: 6.0, h: 2.2, d: 0.4, defaultSnap: 2, paintable: true, color: '#94a3b8' },

  // Natureza & Mobiliário Urbano
  { type: 'tree_oak', category: 'nature', label: 'Árvore Carvalho', w: 5.0, h: 6.8, d: 5.0, defaultSnap: 2, paintable: true, color: '#22c55e' },
  { type: 'tree_pine', category: 'nature', label: 'Pinheiro', w: 5.0, h: 8.2, d: 5.0, defaultSnap: 2, paintable: true, color: '#15803d' },
  { type: 'tree_sequoia', category: 'nature', label: 'Secoia Gigante', w: 7.0, h: 24.0, d: 7.0, defaultSnap: 2, paintable: true, color: '#9a3412' },
  { type: 'tree_dead', category: 'nature', label: 'Árvore Seca', w: 2.4, h: 4.4, d: 1.0, defaultSnap: 1, color: '#78350f' },
  { type: 'tree_stump', category: 'nature', label: 'Toco com Musgo', w: 2.2, h: 1.5, d: 2.2, defaultSnap: 1, paintable: true, color: '#7c2d12' },
  { type: 'tall_grass', category: 'nature', label: 'Grama Alta', w: 6.0, h: 1.5, d: 6.0, defaultSnap: 2, paintable: true, color: '#65a30d' },
  { type: 'boulder', category: 'nature', label: 'Rocha Musgosa', w: 3.2, h: 2.2, d: 3.2, defaultSnap: 1, color: '#64748b' },
  { type: 'fallen_log', category: 'nature', label: 'Tronco Caído', w: 6.0, h: 1.4, d: 1.8, defaultSnap: 1, color: '#7c2d12' },
  { type: 'bush', category: 'nature', label: 'Arbusto Florido', w: 1.6, h: 1.4, d: 1.6, defaultSnap: 1, paintable: true, color: '#4ade80' },
  { type: 'planter', category: 'nature', label: 'Jardineira', w: 1.8, h: 1.3, d: 1.8, defaultSnap: 1, color: '#84cc16' },
  { type: 'bench', category: 'nature', label: 'Banco de Praça', w: 2.2, h: 1.0, d: 0.8, defaultSnap: 1, color: '#b45309' },
  { type: 'bus_stop', category: 'nature', label: 'Ponto de Ônibus', w: 4.2, h: 2.8, d: 1.8, defaultSnap: 1, color: '#0ea5e9' },
  { type: 'newsstand', category: 'nature', label: 'Banca / Quiosque', w: 3.6, h: 2.8, d: 2.6, defaultSnap: 1, color: '#fb923c' },
  { type: 'street_lamp', category: 'nature', label: 'Poste de Luz', w: 1.6, h: 5.4, d: 1.6, defaultSnap: 1, color: '#fde047' },
  { type: 'trash_bin', category: 'nature', label: 'Lixeira', w: 0.8, h: 1.1, d: 0.8, defaultSnap: 1, color: '#166534' },
  { type: 'dumpster', category: 'nature', label: 'Caçamba Lixo', w: 2.6, h: 1.5, d: 1.6, defaultSnap: 1, color: '#14532d' },
  { type: 'hydrant', category: 'nature', label: 'Hidrante', w: 0.6, h: 0.8, d: 0.6, defaultSnap: 1, color: '#ef4444' },
  { type: 'fire_barrel', category: 'nature', label: 'Tambor de Fogo', w: 0.9, h: 1.5, d: 0.9, defaultSnap: 1, color: '#f97316' },
  { type: 'explosive_barrel', category: 'nature', label: 'Barril Explosivo', w: 0.9, h: 1.3, d: 0.9, defaultSnap: 1, color: '#dc2626' },
  { type: 'campfire', category: 'nature', label: 'Fogueira Abrigo', w: 1.4, h: 0.9, d: 1.4, defaultSnap: 1, color: '#fb923c' },
  { type: 'loot_crate', category: 'nature', label: 'Caixa Suprimentos', w: 1.0, h: 1.0, d: 1.0, defaultSnap: 1, color: '#facc15' },
];

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  hunger: number;
  thirst: number;
  bleeding: boolean;
  scrap: number;
  kills: number;
  grenades: number;
  weaponLevel: number;
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  keys: KeyId[];
  ammoClip: number;
  maxClip: number;
  ammoReserve: number;
  reloading: boolean;
  sprinting: boolean;
  ads: boolean;
  flyMode: boolean;
  flashlightOn: boolean;
  hour: number;
  day: number;
  isNight: boolean;
  zoneName: string;
  nearWorkbench: boolean;
  interactPrompt: {
    kind:
      | 'loot'
      | 'door'
      | 'drawer'
      | 'trunk'
      | 'fridge'
      | 'safe'
      | 'campfire'
      | 'weapon_pickup'
      | 'key_pickup'
      | 'workbench';
    label: string;
    sub?: string;
  } | null;
  threatAlert: string | null;
  bashReady: boolean;
  backpack: Record<LootType, number>;
  backpackUsed: number;
  backpackMax: number;
}

export interface BannerMessage {
  title: string;
  sub: string;
  id: number;
}
