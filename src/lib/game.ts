import {
  AGE_BANDS,
  AGE_GAIN_BREAKDOWN,
  AGE_GAIN_MODEL,
  AGE_MULTIPLIERS,
  ARCHETYPE_META,
  AXIS_META,
  BASE_STATS,
  CATEGORIES,
  NODE_DATA as RAW_NODE_DATA,
  PRESETS,
  SKILL_META,
  STAT_META,
} from "./data";

export type AgeBand = (typeof AGE_BANDS)[number];
export type Category = (typeof CATEGORIES)[number];
export type ArchetypeKey = keyof typeof ARCHETYPE_META;
export type ProfileMode = "history" | "catchup" | "forced";

export interface NodeDefinition {
  id: string;
  label: string;
  ageBand: AgeBand;
  category: Category;
  archetypes?: ArchetypeKey[];
  effects: Record<string, number | undefined>;
  description: string;
  prereqs?: string[];
  prereqMode?: "any" | "all";
  pathFamily?: string;
  pathBranch?: string;
  pathLane?: string;
}

export const NODE_DATA = RAW_NODE_DATA as unknown as NodeDefinition[];

const AGE_MULTIPLIER_BY_BAND = AGE_MULTIPLIERS as Record<AgeBand, number>;
const ARCHETYPE_META_BY_KEY = ARCHETYPE_META as Record<ArchetypeKey, { label: string; className: string }>;

export interface SelectionMeta {
  acquiredAgeBand: AgeBand;
  penalty: number;
  forced: boolean;
  mode: ProfileMode;
}

export interface Profile {
  id: string;
  name: string;
  acquisitionMode: "history" | "catchup";
  catchUpAgeBand: AgeBand;
  selectedEntries: Record<string, SelectionMeta>;
}

export interface PendingUnlock {
  profileId: string;
  nodeId: string;
  missingIds: string[];
  acquiredAgeBand: AgeBand;
  penalty: number;
}

export interface MapCamera {
  cx: number;
  cy: number;
  zoom: number;
}

export interface MapNodeLayout {
  sector: (typeof MAP_SECTORS)[number];
  x: number;
  y: number;
  angle: number;
  radius: number;
  labelOffsetX?: number;
  labelOffsetY?: number;
}

export interface AppState {
  activeProfileId: string;
  profiles: Profile[];
  pendingUnlock: PendingUnlock | null;
  inspectedNodeId: string | null;
  mapCamera: MapCamera;
}

export interface SelectedNode extends NodeDefinition {
  acquiredAgeBand: AgeBand;
  penalty: number;
  forced: boolean;
  selectionMode: ProfileMode;
}

export interface MapDisplayState {
  mode: "overview" | "broad" | "band" | "detail";
  focusIndex: number | null;
  focusAgeBand: AgeBand | null;
  visibleWindow: { start: number; end: number };
  labelWindow: { start: number; end: number };
}

export interface RouteForecast {
  node: NodeDefinition;
  missingIds: string[];
  readiness: number;
  status: "Open now" | "1 root away" | "2 roots away" | "Long route";
  overlapScore: number;
}

export type MapNodeTier = "passive" | "notable" | "keystone";

export interface AgeStageMeta {
  key: "foundation" | "branch" | "lane" | "stabilize";
  label: string;
  scope: string;
  rule: string;
}

export const STORAGE_KEY = "life-rpg-career-tree-react-v1";
export const PROFILE_IDS = ["slot-1", "slot-2", "slot-3", "slot-4"];
export const FORCE_UNLOCK_MIN = 0.35;
export const FORCE_UNLOCK_MAX = 0.86;
export const MAP_CELL_WIDTH = 68;
export const MAP_CELL_HEIGHT = 52;
export const MAP_HEADER_COLS = 24;
export const MAP_HEADER_ROWS = 16;
export const MAP_TAIL_COLS = 8;
export const MAP_TAIL_ROWS = 6;
export const MAP_SECTOR_COL_SPAN = 30;
export const MAP_SECTOR_GAP_COLS = 6;
export const MAP_AGE_ROW_SPAN = 20;
export const MAP_AGE_GAP_ROWS = 6;
export const MAP_NODE_CLEARANCE_COLS = 5;
export const MAP_NODE_CLEARANCE_ROWS = 5;
export const MAP_GRID_TOTAL_COLS =
  MAP_HEADER_COLS +
  12 * MAP_SECTOR_COL_SPAN +
  11 * MAP_SECTOR_GAP_COLS +
  MAP_TAIL_COLS;
export const MAP_GRID_TOTAL_ROWS =
  MAP_HEADER_ROWS +
  AGE_BANDS.length * MAP_AGE_ROW_SPAN +
  (AGE_BANDS.length - 1) * MAP_AGE_GAP_ROWS +
  MAP_TAIL_ROWS;
export const MAP_WORLD_WIDTH = MAP_GRID_TOTAL_COLS * MAP_CELL_WIDTH;
export const MAP_WORLD_HEIGHT = MAP_GRID_TOTAL_ROWS * MAP_CELL_HEIGHT;
export const MAP_CENTER_X = MAP_WORLD_WIDTH / 2;
export const MAP_CENTER_Y = MAP_WORLD_HEIGHT / 2;
export const MAP_MIN_ZOOM = 0.8;
export const MAP_MAX_ZOOM = 8.4;

export interface MapBandGeometry {
  ageBand: AgeBand;
  index: number;
  innerRadius: number;
  outerRadius: number;
  midRadius: number;
  width: number;
  top: number;
  bottom: number;
  midY: number;
  startRow: number;
  endRow: number;
  rowSpan: number;
}

export const MAP_SECTORS = [
  { key: "activity", label: "Activity", angle: -90, spread: 20 },
  { key: "school", label: "School", angle: -60, spread: 14 },
  { key: "training", label: "Training", angle: -30, spread: 14 },
  { key: "events", label: "Events", angle: 0, spread: 16 },
  { key: "career", label: "Career", angle: 30, spread: 16 },
  { key: "social", label: "Social", angle: 60, spread: 22 },
  { key: "home", label: "Home", angle: 90, spread: 16 },
  { key: "identity", label: "Identity", angle: 120, spread: 22 },
  { key: "health", label: "Health", angle: 150, spread: 18 },
  { key: "money", label: "Money", angle: 180, spread: 18 },
  { key: "values", label: "Values", angle: 210, spread: 18 },
  { key: "digital", label: "Digital", angle: 240, spread: 18 },
] as const;

type SectorKey = (typeof MAP_SECTORS)[number]["key"];

const mapSectorByKey = Object.fromEntries(MAP_SECTORS.map((sector) => [sector.key, sector])) as Record<SectorKey, (typeof MAP_SECTORS)[number]>;

const EVENT_NODE_IDS = new Set([
  "family-move",
  "family-financial-pressure",
  "military-service",
]);

const HEALTH_NODE_IDS = new Set([
  "outdoor-chaos",
  "cycling-skating",
  "team-sports",
  "sleep-routine",
  "strength-training",
]);

const MONEY_NODE_IDS = new Set([
  "saving-habit",
  "family-financial-pressure",
  "part-time-job",
  "budgeting-independence",
  "freelance-gigs",
]);

const VALUES_NODE_IDS = new Set([
  "faith-youth-group",
  "philosophy-rabbit-hole",
]);

const DIGITAL_NODE_IDS = new Set([
  "online-fandom",
  "gaming-guild",
  "content-channel",
  "open-source-projects",
  "freelance-gigs",
  "developer-relations",
]);

const SOCIAL_NODE_IDS = new Set([
  "debate-club",
  "volunteer-club",
  "student-council",
  "museum-weekends",
  "community-builder",
  "public-speaking-academy",
  "platform-educator",
]);

const IDENTITY_NODE_IDS = new Set([
  "blocks-make-believe",
  "dance-rhythm",
  "music-hobby",
  "maker-hobby",
  "performance-club",
  "photography-hobby",
  "indie-projects",
  "design-major",
  "performance-major",
  "mfa",
]);

const FOCUS_ZOOM_BY_BAND: Record<AgeBand, number> = {
  "1-3": 4.6,
  "4-6": 3.85,
  "7-9": 3.2,
  "10-12": 2.7,
  "13-15": 2.25,
  "16-18": 1.9,
  "19-21": 1.62,
  "22-24": 1.4,
  "25-29": 1.24,
  "30-39": 1.12,
  "40-49": 1.04,
  "50+": 0.98,
};

export const nodeMap = Object.fromEntries(NODE_DATA.map((node) => [node.id, node])) as Record<string, NodeDefinition>;
export const ageIndex = Object.fromEntries(AGE_BANDS.map((age, index) => [age, index])) as Record<string, number>;
export const statMetaByKey = Object.fromEntries(STAT_META.map((stat) => [stat.key, stat])) as Record<string, (typeof STAT_META)[number]>;
export const MAP_BANDS: MapBandGeometry[] = AGE_BANDS.reduce<MapBandGeometry[]>((bands, ageBand, index) => {
  const startRow = MAP_HEADER_ROWS + index * (MAP_AGE_ROW_SPAN + MAP_AGE_GAP_ROWS);
  const endRow = startRow + MAP_AGE_ROW_SPAN;
  const top = startRow * MAP_CELL_HEIGHT;
  const bottom = endRow * MAP_CELL_HEIGHT;
  const midY = (top + bottom) / 2;
  const width = bottom - top;
  bands.push({
    ageBand,
    index,
    innerRadius: top,
    outerRadius: bottom,
    midRadius: midY,
    top,
    bottom,
    midY,
    startRow,
    endRow,
    rowSpan: MAP_AGE_ROW_SPAN,
    width,
  });
  return bands;
}, []);
export const MAP_OUTER_RADIUS = MAP_BANDS[MAP_BANDS.length - 1]?.outerRadius || MAP_WORLD_HEIGHT;
export const MAP_OUTER_MARGIN = MAP_CELL_HEIGHT * 4;

const AXIS_ARCHETYPE_WEIGHTS: Record<string, Record<string, number>> = {
  Scholar: { social: -1, reason: 3, order: 2, risk: -1, novelty: 1, trust: 1 },
  Athlete: { social: 2, reason: 0, order: 1, risk: 2, trust: 1, novelty: 1 },
  Performer: { social: 3, reason: -2, order: -1, risk: 1, novelty: 2 },
  Builder: { social: 0, reason: 1, order: 2, novelty: 1, trust: -1 },
  Engineer: { social: -1, reason: 3, order: 2, risk: -1, novelty: 1 },
  Leader: { social: 2, reason: 1, order: 1, risk: 1, trust: 1 },
  Operator: { social: 1, reason: 2, order: 2, risk: -1, trust: -1 },
  Mentor: { social: 1, reason: -2, order: 1, trust: 3, novelty: -1 },
};

const AXIS_NODE_OVERRIDES: Record<string, Record<string, number>> = {
  "play-with-parents": { trust: 4, reason: -1 },
  "family-reading-night": { trust: 2, novelty: 1 },
  kindergarten: { social: 2, trust: 2 },
  "exam-academy": { order: 4, novelty: -3, risk: -1 },
  "sports-medal": { social: 2, risk: 2 },
  "writing-prize": { reason: 1, trust: 1 },
  "hackathon-win": { reason: 2, novelty: 2 },
  "founder-track": { risk: 4, novelty: 2, trust: -1 },
  "career-upskilling": { order: 3, novelty: 1 },
  "community-mentor": { trust: 4, reason: -1 },
};

const SKILL_ARCHETYPE_WEIGHTS: Record<string, Record<string, number>> = {
  Scholar: { research: 1.4, writing: 0.8, strategy: 0.5 },
  Athlete: { athletics: 1.8, leadershipSkill: 0.4 },
  Performer: { performance: 1.7, design: 0.6, writing: 0.3 },
  Builder: { craft: 1.4, design: 0.8 },
  Engineer: { coding: 1.8, strategy: 0.8, research: 0.4 },
  Leader: { leadershipSkill: 1.6, strategy: 0.8 },
  Operator: { strategy: 1.5, leadershipSkill: 0.6, research: 0.4 },
  Mentor: { teaching: 1.7, leadershipSkill: 0.7, writing: 0.4 },
};

const SKILL_RULES = [
  { pattern: /(reading|essay|writing|humanities|research|scholar|education|scholarship)/i, effects: { research: 1.1, writing: 1.0 } },
  { pattern: /(coding|computer|frontend|software|data|ai|hackathon|bootcamp)/i, effects: { coding: 1.8, strategy: 0.8 } },
  { pattern: /(design|art|portfolio|ux|maker|studio|craft)/i, effects: { design: 1.2, craft: 1.3 } },
  { pattern: /(dance|music|performance|stage|rhythm)/i, effects: { performance: 1.7, design: 0.4 } },
  { pattern: /(sports|taekwondo|cycling|outdoor)/i, effects: { athletics: 1.7, leadershipSkill: 0.4 } },
  { pattern: /(debate|community|business|manager|founder|product|operator|mba)/i, effects: { strategy: 1.4, leadershipSkill: 1.2 } },
  { pattern: /(mentor|teaching|tutoring|coach|education)/i, effects: { teaching: 1.7, leadershipSkill: 0.5 } },
];

const FORECAST_CATEGORIES = new Set<Category>(["Major", "Graduate School", "Job Skill"]);

export const AGE_STAGE_META: Record<AgeBand, AgeStageMeta> = {
  "1-3": {
    key: "foundation",
    label: "Origin Foundation",
    scope: "Very broad exposure",
    rule: "Across all 12 life areas, early years should mostly record broad roots rather than narrow specialties.",
  },
  "4-6": {
    key: "foundation",
    label: "Broad Foundation",
    scope: "General patterns",
    rule: "This is still a wide-input period where home, play, school, and routine matter more than named tracks.",
  },
  "7-9": {
    key: "foundation",
    label: "Foundation Building",
    scope: "Broad clusters",
    rule: "Children usually accumulate clusters of activity rather than fixed identities or careers.",
  },
  "10-12": {
    key: "foundation",
    label: "Structured Foundation",
    scope: "Broad but organized",
    rule: "Habits and repeated exposure begin to matter, but most life areas are still better represented by big groups.",
  },
  "13-15": {
    key: "foundation",
    label: "Pre-specialization",
    scope: "Broad roots with hints",
    rule: "Identity starts leaning, but the model should still prefer large families over narrow permanent lanes.",
  },
  "16-18": {
    key: "branch",
    label: "Branch Choice",
    scope: "Subfamilies open",
    rule: "Across all life areas, this is when broader roots start splitting into more specific branches.",
  },
  "19-21": {
    key: "branch",
    label: "Emerging Branch",
    scope: "Specific options",
    rule: "Early adulthood usually supports several active branches at once, but they are now meaningfully chosen.",
  },
  "22-24": {
    key: "branch",
    label: "Focused Branch",
    scope: "Narrower selection",
    rule: "The system should favor fewer concurrent branches and stronger commitment signals than adolescence.",
  },
  "25-29": {
    key: "lane",
    label: "Committed Lane",
    scope: "Named lanes",
    rule: "Most areas now narrow into recognizable lanes such as a career role, creative form, or stable habit pattern.",
  },
  "30-39": {
    key: "lane",
    label: "Stable Lane",
    scope: "Selective commitment",
    rule: "People still can pivot, but time pressure usually compresses activity into one to three strong recurring lanes.",
  },
  "40-49": {
    key: "stabilize",
    label: "Reinforce or Return",
    scope: "Stable with comeback routes",
    rule: "Later adulthood usually reinforces existing lanes, revives old ones, or shifts into mentoring and stewardship.",
  },
  "50+": {
    key: "stabilize",
    label: "Legacy Pattern",
    scope: "Maintenance, teaching, legacy",
    rule: "The model should treat this stage as stable but not closed: maintenance, teaching, and late return nodes still matter.",
  },
};

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function createProfile(index: number): Profile {
  return {
    id: `slot-${index}`,
    name: `Profile ${index}`,
    acquisitionMode: "history",
    catchUpAgeBand: "30-39",
    selectedEntries: {},
  };
}

export function getPresetCamera(ageBand: AgeBand | null): MapCamera {
  if (!ageBand) {
    return { cx: MAP_CENTER_X, cy: MAP_CENTER_Y, zoom: 1 };
  }

  return clampMapCamera({ cx: MAP_CENTER_X, cy: MAP_CENTER_Y, zoom: FOCUS_ZOOM_BY_BAND[ageBand] || 1 });
}

export function getMapBand(ageBand: AgeBand) {
  return MAP_BANDS[ageIndex[ageBand]];
}

export function clampMapCamera(camera: MapCamera): MapCamera {
  const zoom = clamp(Number(camera.zoom) || 1, MAP_MIN_ZOOM, MAP_MAX_ZOOM);
  const halfWidth = MAP_WORLD_WIDTH / 2 / zoom;
  const halfHeight = MAP_WORLD_HEIGHT / 2 / zoom;
  const cx = clamp(Number(camera.cx) || MAP_CENTER_X, halfWidth, MAP_WORLD_WIDTH - halfWidth);
  const cy = clamp(Number(camera.cy) || MAP_CENTER_Y, halfHeight, MAP_WORLD_HEIGHT - halfHeight);
  return { cx, cy, zoom };
}

export function getDefaultState(): AppState {
  return {
    activeProfileId: PROFILE_IDS[0],
    profiles: PROFILE_IDS.map((_, index) => createProfile(index + 1)),
    pendingUnlock: null,
    inspectedNodeId: null,
    mapCamera: getPresetCamera(null),
  };
}

export function sanitizeSelectionMap(input: unknown): Record<string, SelectionMeta> {
  const clean: Record<string, SelectionMeta> = {};
  if (!input || typeof input !== "object") {
    return clean;
  }

  for (const [id, meta] of Object.entries(input as Record<string, any>)) {
    if (!nodeMap[id]) continue;
    const acquiredAgeBand = AGE_BANDS.includes(meta?.acquiredAgeBand) ? meta.acquiredAgeBand : nodeMap[id].ageBand;
    const penalty = Number.isFinite(meta?.penalty) ? clamp(Number(meta.penalty), FORCE_UNLOCK_MIN, 1) : 1;
    const forced = Boolean(meta?.forced) || meta?.mode === "forced";
    const mode: ProfileMode = forced ? "forced" : acquiredAgeBand === nodeMap[id].ageBand ? "history" : "catchup";
    clean[id] = { acquiredAgeBand, penalty, forced, mode };
  }

  return clean;
}

export function prereqsMet(node: NodeDefinition, selectedSet: Set<string>) {
  if (!node.prereqs?.length) return true;
  if (node.prereqMode === "any") {
    return node.prereqs.some((id) => selectedSet.has(id));
  }
  return node.prereqs.every((id) => selectedSet.has(id));
}

export function getMissingPrereqs(node: NodeDefinition, selectedSet: Set<string>) {
  if (!node.prereqs?.length) return [];
  if (node.prereqMode === "any") {
    return node.prereqs.some((id) => selectedSet.has(id)) ? [] : node.prereqs;
  }
  return node.prereqs.filter((id) => !selectedSet.has(id));
}

export function pruneInvalidSelections(selectionMap: Record<string, SelectionMeta>) {
  const next = { ...selectionMap };
  let changed = true;

  while (changed) {
    changed = false;
    const selectedSet = new Set(Object.keys(next));
    for (const id of Object.keys(next)) {
      const node = nodeMap[id];
      const meta = next[id];
      if (!node || !meta) {
        delete next[id];
        changed = true;
        continue;
      }
      if (meta.forced) continue;
      if (!prereqsMet(node, selectedSet)) {
        delete next[id];
        changed = true;
      }
    }
  }

  return next;
}

export function normalizeProfile(input: Partial<Profile> | undefined, index: number): Profile {
  const fallback = createProfile(index);
  return {
    id: PROFILE_IDS.includes(input?.id || "") ? (input?.id as string) : fallback.id,
    name: String(input?.name || fallback.name).slice(0, 32),
    acquisitionMode: input?.acquisitionMode === "catchup" ? "catchup" : "history",
    catchUpAgeBand: AGE_BANDS.includes(input?.catchUpAgeBand || "") ? (input?.catchUpAgeBand as string) : fallback.catchUpAgeBand,
    selectedEntries: pruneInvalidSelections(sanitizeSelectionMap(input?.selectedEntries)),
  };
}

export function loadState(): AppState {
  if (typeof localStorage === "undefined") return getDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const next = getDefaultState();
    const incomingProfiles = Array.isArray(parsed?.profiles) ? parsed.profiles : [];
    next.profiles = PROFILE_IDS.map((id, index) => {
      const saved = incomingProfiles.find((profile) => profile?.id === id);
      return normalizeProfile(saved, index + 1);
    });
    next.activeProfileId = PROFILE_IDS.includes(parsed?.activeProfileId || "") ? (parsed?.activeProfileId as string) : PROFILE_IDS[0];
    next.pendingUnlock = parsed?.pendingUnlock && nodeMap[parsed.pendingUnlock.nodeId] ? parsed.pendingUnlock : null;
    next.inspectedNodeId = parsed?.inspectedNodeId && nodeMap[parsed.inspectedNodeId] ? parsed.inspectedNodeId : null;
    next.mapCamera = clampMapCamera(parsed?.mapCamera || getPresetCamera(null));
    return next;
  } catch {
    return getDefaultState();
  }
}

export function saveState(state: AppState) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getActiveProfile(state: AppState) {
  return state.profiles.find((profile) => profile.id === state.activeProfileId) || state.profiles[0];
}

export function getNormalAcquiredAgeBand(profile: Profile, node: NodeDefinition) {
  if (profile.acquisitionMode !== "catchup") return node.ageBand;
  return ageIndex[profile.catchUpAgeBand] > ageIndex[node.ageBand] ? profile.catchUpAgeBand : node.ageBand;
}

export function getForcedAcquiredAgeBand(profile: Profile, node: NodeDefinition) {
  return ageIndex[profile.catchUpAgeBand] > ageIndex[node.ageBand] ? profile.catchUpAgeBand : node.ageBand;
}

export function getForcedPenalty(node: NodeDefinition, missingIds: string[], acquiredAgeBand: AgeBand) {
  const ageGap = Math.max(0, ageIndex[acquiredAgeBand] - ageIndex[node.ageBand]);
  let penalty = 1 - missingIds.length * 0.18 - ageGap * 0.04;
  if (node.category === "Scholar") penalty -= 0.06;
  if (node.category === "Award") penalty -= 0.04;
  return Number(clamp(penalty, FORCE_UNLOCK_MIN, FORCE_UNLOCK_MAX).toFixed(2));
}

export function getSelectedDetails(profile: Profile): SelectedNode[] {
  return Object.entries(profile.selectedEntries)
    .map(([id, meta]) => ({
      ...nodeMap[id],
      acquiredAgeBand: meta.acquiredAgeBand,
      penalty: meta.penalty ?? 1,
      forced: Boolean(meta.forced),
      selectionMode: meta.mode || (meta.acquiredAgeBand === nodeMap[id].ageBand ? "history" : "catchup"),
    }))
    .sort(sortNodes);
}

export function getEffectiveMultiplier(selectedNode: SelectedNode) {
  return (AGE_MULTIPLIER_BY_BAND[selectedNode.acquiredAgeBand] || 1) * (selectedNode.penalty ?? 1);
}

export function sortNodes(a: NodeDefinition, b: NodeDefinition) {
  return (
    ageIndex[a.ageBand] - ageIndex[b.ageBand] ||
    CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
    a.label.localeCompare(b.label)
  );
}

export function getAvailableNodes(selectedSet: Set<string>) {
  return NODE_DATA.filter((node) => !selectedSet.has(node.id) && prereqsMet(node, selectedSet)).sort(sortNodes);
}

export function getBlockedNodes(selectedSet: Set<string>) {
  return NODE_DATA.filter((node) => !selectedSet.has(node.id) && node.prereqs?.length && !prereqsMet(node, selectedSet)).sort(sortNodes);
}

export function getArchetypeScores(selectedNodes: SelectedNode[]) {
  const scores = Object.keys(ARCHETYPE_META).reduce<Record<string, number>>((acc, key) => {
    acc[key] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node);
    for (const archetype of node.archetypes || []) {
      scores[archetype] += multiplier;
    }
  }

  return scores;
}

export function getCoreStats(selectedNodes: SelectedNode[]) {
  const stats = { ...BASE_STATS } as Record<string, number>;
  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node);
    for (const [key, amount] of Object.entries(node.effects || {})) {
      stats[key] = (stats[key] || 0) + Number(amount || 0) * multiplier;
    }
  }
  return stats;
}

export function getAxisValues(selectedNodes: SelectedNode[]) {
  const axes = AXIS_META.reduce<Record<string, number>>((acc, axis) => {
    acc[axis.key] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node) * 4;
    for (const archetype of node.archetypes || []) {
      const weights = AXIS_ARCHETYPE_WEIGHTS[archetype];
      if (!weights) continue;
      for (const [axisKey, amount] of Object.entries(weights)) {
        axes[axisKey] += amount * multiplier;
      }
    }

    const override = AXIS_NODE_OVERRIDES[node.id];
    if (override) {
      for (const [axisKey, amount] of Object.entries(override)) {
        axes[axisKey] += amount * multiplier;
      }
    }
  }

  for (const axis of AXIS_META) {
    axes[axis.key] = clamp(Math.round(axes[axis.key]), -100, 100);
  }
  return axes;
}

export function getSkillLevels(selectedNodes: SelectedNode[]) {
  const skills = SKILL_META.reduce<Record<string, number>>((acc, skill) => {
    acc[skill.key] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node);
    const haystack = `${node.id} ${node.label}`.toLowerCase();

    for (const archetype of node.archetypes || []) {
      const weights = SKILL_ARCHETYPE_WEIGHTS[archetype];
      if (!weights) continue;
      for (const [skillKey, amount] of Object.entries(weights)) {
        skills[skillKey] += amount * multiplier;
      }
    }

    for (const rule of SKILL_RULES) {
      if (!rule.pattern.test(haystack)) continue;
      for (const [skillKey, amount] of Object.entries(rule.effects)) {
        skills[skillKey] += amount * multiplier;
      }
    }

    if (node.category === "Graduate School") skills.research += 0.7 * multiplier;
    if (node.category === "Academy") skills.strategy += 0.35 * multiplier;
    if (node.category === "Award") skills.leadershipSkill += 0.2 * multiplier;
  }

  for (const skill of SKILL_META) {
    skills[skill.key] = Math.round(skills[skill.key] * 10) / 10;
  }

  return skills;
}

export function getMeters(stats: Record<string, number>, axes: Record<string, number>, selectedNodes: SelectedNode[]) {
  const forcedCount = selectedNodes.filter((node) => node.forced).length;
  return {
    energy: clamp(Math.round(18 + stats.stamina * 1.05 + stats.resilience * 0.85), 0, 100),
    focusNow: clamp(Math.round(10 + stats.focus * 1.2 + stats.discipline * 1.0), 0, 100),
    socialBattery: clamp(Math.round(30 + stats.communication * 0.8 + stats.confidence * 0.45 + axes.social * 0.22), 0, 100),
    stressLoad: clamp(
      Math.round(66 - stats.resilience * 0.75 - stats.confidence * 0.4 + forcedCount * 5 + Math.max(0, -axes.trust) * 0.16),
      0,
      100
    ),
    momentum: clamp(Math.round(10 + stats.curiosity * 1.0 + stats.discipline * 0.85 + stats.confidence * 0.7), 0, 100),
    recovery: clamp(Math.round(8 + stats.stamina * 0.68 + stats.resilience * 1.12), 0, 100),
  };
}

export function getTopEntries<T extends { key: string }>(metaList: T[], values: Record<string, number>, limit = 4) {
  return [...metaList].sort((a, b) => (values[b.key] || 0) - (values[a.key] || 0)).slice(0, limit);
}

export function getTimingMetrics(selectedNodes: SelectedNode[]) {
  let nativeGain = 0;
  let actualGain = 0;
  let lateLearned = 0;
  let forcedUnlocks = 0;

  for (const node of selectedNodes) {
    const baseValue = Object.values(node.effects || {}).reduce<number>((sum, value) => sum + Number(value || 0), 0);
    nativeGain += baseValue * (AGE_MULTIPLIER_BY_BAND[node.ageBand] || 1);
    actualGain += baseValue * getEffectiveMultiplier(node);
    if (node.selectionMode !== "history") lateLearned += 1;
    if (node.forced) forcedUnlocks += 1;
  }

  return {
    lateLearned,
    forcedUnlocks,
    efficiency: nativeGain === 0 ? 100 : Math.round((actualGain / nativeGain) * 100),
  };
}

export function getFoundationSuggestions(blockedNodes: NodeDefinition[], selectedSet: Set<string>) {
  const counts: Record<string, { count: number; unlocks: string[] }> = {};
  for (const node of blockedNodes) {
    for (const missingId of getMissingPrereqs(node, selectedSet)) {
      counts[missingId] = counts[missingId] || { count: 0, unlocks: [] };
      counts[missingId].count += 1;
      counts[missingId].unlocks.push(node.label);
    }
  }

  return Object.entries(counts)
    .map(([id, meta]) => ({ node: nodeMap[id], count: meta.count, unlocks: meta.unlocks.slice(0, 4) }))
    .filter((item) => item.node)
    .sort((a, b) => b.count - a.count || a.node.label.localeCompare(b.node.label))
    .slice(0, 6);
}

export function getNodeUnlockImpact(selectedSet: Set<string>, nodeId: string) {
  const node = nodeMap[nodeId];
  if (!node || selectedSet.has(nodeId)) return [];

  const before = new Set(
    NODE_DATA.filter((candidate) => !selectedSet.has(candidate.id) && prereqsMet(candidate, selectedSet)).map((candidate) => candidate.id)
  );
  const afterSet = new Set(selectedSet);
  afterSet.add(nodeId);

  return NODE_DATA.filter((candidate) => {
    if (candidate.id === nodeId || selectedSet.has(candidate.id)) return false;
    return prereqsMet(candidate, afterSet) && !before.has(candidate.id);
  }).sort(sortNodes);
}

export function getAgeStage(ageBand: AgeBand) {
  return AGE_STAGE_META[ageBand];
}

export function getAgeGainBreakdown(ageBand: AgeBand) {
  return AGE_GAIN_BREAKDOWN[ageBand];
}

export function getFutureRouteForecasts(selectedSet: Set<string>, archetypeScores: Record<string, number>, limit = 6): RouteForecast[] {
  return NODE_DATA.filter((node) => !selectedSet.has(node.id) && FORECAST_CATEGORIES.has(node.category) && ageIndex[node.ageBand] >= ageIndex["19-21"])
    .map((node) => {
      const missingIds = getMissingPrereqs(node, selectedSet);
      const overlapScore = (node.archetypes || []).reduce((sum, archetype) => sum + (archetypeScores[archetype] || 0), 0);
      const averageOverlap = overlapScore / Math.max(1, (node.archetypes || []).length);
      const readiness = Math.round(
        clamp(
          28 + averageOverlap * 10 + (prereqsMet(node, selectedSet) ? 18 : 0) - missingIds.length * 14 - Math.max(0, ageIndex[node.ageBand] - ageIndex["25-29"]) * 2,
          0,
          100
        )
      );
      const status: RouteForecast["status"] = prereqsMet(node, selectedSet)
        ? "Open now"
        : missingIds.length <= 1
        ? "1 root away"
        : missingIds.length === 2
        ? "2 roots away"
        : "Long route";
      return { node, missingIds, readiness, status, overlapScore };
    })
    .sort((a, b) => b.readiness - a.readiness || b.overlapScore - a.overlapScore || sortNodes(a.node, b.node))
    .slice(0, limit);
}

export function getDisplayClass(archetypeScores: Record<string, number>) {
  const dominant = Object.entries(archetypeScores)
    .sort((a, b) => b[1] - a[1])
    .filter(([, value]) => value > 0)
    .slice(0, 2);

  if (!dominant.length) {
    return { label: "Unshaped Origin", className: "class-default", badges: [] as [string, number][] };
  }

  const primary = dominant[0][0] as ArchetypeKey;
  return {
    label: ARCHETYPE_META_BY_KEY[primary].label,
    className: ARCHETYPE_META_BY_KEY[primary].className,
    badges: dominant as [string, number][],
  };
}

export function getCategoryMix(selectedNodes: SelectedNode[]) {
  const counts = CATEGORIES.reduce<Record<string, number>>((acc, category) => {
    acc[category] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    counts[node.category] += 1;
  }

  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
}

export function buildProfileSummary(profile: Profile) {
  const selectedNodes = getSelectedDetails(profile);
  const stats = getCoreStats(selectedNodes);
  const skills = getSkillLevels(selectedNodes);
  const archetypeScores = getArchetypeScores(selectedNodes);
  const classMeta = getDisplayClass(archetypeScores);
  const totalPower = Object.values(stats).reduce((sum, value) => sum + value, 0) + Object.values(skills).reduce((sum, value) => sum + value, 0);
  return { profile, classMeta, level: Math.max(1, Math.floor(selectedNodes.length / 3) + 1), selectedCount: selectedNodes.length, totalPower: Math.round(totalPower) };
}

export function formatAxisLabel(axis: (typeof AXIS_META)[number], value: number) {
  if (Math.abs(value) < 6) return "Balanced";
  return value >= 0 ? `${axis.right} +${value}` : `${axis.left} ${value}`;
}

export function hashString(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function hashToUnit(seed: number) {
  return (seed % 100000) / 100000;
}

function getNodeClockAreaKey(node: NodeDefinition): SectorKey {
  if (node.category === "Activity & Hobby") return "activity";
  if (node.category === "Scholar" || node.category === "Major" || node.category === "Graduate School") return "school";
  if (node.category === "Academy") return "training";
  if (node.category === "Award") return "events";
  if (node.category === "Job Skill") return "career";
  if (node.category === "Family") return "home";
  return "activity";
}

export function getMapSector(node: NodeDefinition) {
  return mapSectorByKey[getNodeClockAreaKey(node)];
}

export function getSectorGridBounds(sectorKey: SectorKey) {
  const sectorIndex = MAP_SECTORS.findIndex((sector) => sector.key === sectorKey);
  const startCol = MAP_HEADER_COLS + sectorIndex * (MAP_SECTOR_COL_SPAN + MAP_SECTOR_GAP_COLS);
  const endCol = startCol + MAP_SECTOR_COL_SPAN;
  return {
    sectorIndex,
    startCol,
    endCol,
    x: startCol * MAP_CELL_WIDTH,
    width: MAP_SECTOR_COL_SPAN * MAP_CELL_WIDTH,
    midX: (startCol + MAP_SECTOR_COL_SPAN / 2) * MAP_CELL_WIDTH,
  };
}

export function getAgeBandGridBounds(ageBand: AgeBand) {
  const band = getMapBand(ageBand);
  return {
    startRow: band.startRow,
    endRow: band.endRow,
    y: band.top,
    height: band.width,
    midY: band.midY,
  };
}

export function getExcelColumnLabel(index: number) {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
}

export function getMapClusterId(node: NodeDefinition) {
  const sector = getMapSector(node);
  const stage = getAgeStage(node.ageBand).key;
  const clusterStem = node.pathLane || node.pathBranch || node.pathFamily || node.category;
  return `${sector.key}:${stage}:${node.ageBand}:${clusterStem}`;
}

export function getMapNodeTier(node: NodeDefinition): MapNodeTier {
  if (node.category === "Graduate School") return "keystone";
  if (node.category === "Major") return "keystone";
  if (node.category === "Job Skill" && ageIndex[node.ageBand] >= ageIndex["25-29"] && (node.prereqs?.length || 0) >= 2) return "keystone";
  if (node.category === "Job Skill") return "notable";
  if (node.category === "Award" || node.category === "Academy") return "notable";
  if (node.pathLane) return "notable";
  if ((node.prereqs?.length || 0) >= 2) return "notable";
  return "passive";
}

function getMapClusterAnchor(node: NodeDefinition) {
  const sector = getMapSector(node);
  const band = getMapBand(node.ageBand);
  const clusterKey = getMapClusterId(node);
  const clusterSeed = hashString(clusterKey);
  const anchorAngleDeg = sector.angle + (hashToUnit(clusterSeed) - 0.5) * sector.spread * 0.58;
  const anchorAngle = (anchorAngleDeg * Math.PI) / 180;
  const radialPadding = Math.max(10, Math.min(18, band.width * 0.22));
  const anchorRadius = clamp(
    band.midRadius + (hashToUnit(clusterSeed >>> 5) - 0.5) * Math.min(20, band.width * 0.18),
    band.innerRadius + radialPadding,
    band.outerRadius - radialPadding
  );
  return { sector, band, clusterSeed, anchorAngle, anchorRadius, radialPadding };
}

export function getMapNodeSpacing(node: NodeDefinition) {
  const tier = getMapNodeTier(node);
  const textUnits = Math.min(node.label.length, 22);
  const textFootprint = textUnits * 8.6;
  const base =
    tier === "keystone"
      ? 126
      : tier === "notable"
      ? 108
      : 90;
  return Math.max(base, 58 + textFootprint);
}

function getMapNodeFootprint(node: NodeDefinition) {
  const tier = getMapNodeTier(node);
  const textUnits = Math.min(node.label.length, 18);
  const baseWidth =
    tier === "keystone"
      ? 118
      : tier === "notable"
      ? 104
      : 92;
  const height =
    tier === "keystone"
      ? 48
      : tier === "notable"
      ? 44
      : 40;
  return {
    width: baseWidth + textUnits * 8.4,
    height,
  };
}

const MAP_GRID_CELL_WIDTH = 58;
const MAP_GRID_CELL_HEIGHT = 44;
const MAP_CLUSTER_PADDING_X = 46;
const MAP_CLUSTER_PADDING_Y = 30;
const MAP_NODE_PADDING_X = 42;
const MAP_NODE_PADDING_Y = 24;

interface MapClusterEntry {
  clusterKey: string;
  orderedNodes: NodeDefinition[];
  sector: (typeof MAP_SECTORS)[number];
  band: MapBandGeometry;
  clusterSeed: number;
  radialPadding: number;
  maxSpacing: number;
  pairSpacing: number;
  clusterFootprint: { width: number; height: number };
  semanticKey: string;
}

function normalizeAngleDelta(delta: number) {
  let next = delta;
  while (next <= -Math.PI) next += Math.PI * 2;
  while (next > Math.PI) next -= Math.PI * 2;
  return next;
}

function normalizeDegrees(angle: number) {
  let next = angle % 360;
  if (next < 0) next += 360;
  return next;
}

function getSectorMaxDriftRadians(sector: (typeof MAP_SECTORS)[number], paddingDeg = 1.4) {
  const sectorIndex = MAP_SECTORS.findIndex((candidate) => candidate.key === sector.key);
  const previousSector = MAP_SECTORS[(sectorIndex - 1 + MAP_SECTORS.length) % MAP_SECTORS.length];
  const nextSector = MAP_SECTORS[(sectorIndex + 1) % MAP_SECTORS.length];
  const centerDeg = normalizeDegrees(sector.angle);
  let previousDeg = normalizeDegrees(previousSector.angle);
  let nextDeg = normalizeDegrees(nextSector.angle);

  if (previousDeg > centerDeg) previousDeg -= 360;
  if (nextDeg < centerDeg) nextDeg += 360;

  const leftBoundary = (previousDeg + centerDeg) / 2;
  const rightBoundary = (centerDeg + nextDeg) / 2;
  const leftDrift = centerDeg - leftBoundary;
  const rightDrift = rightBoundary - centerDeg;
  const maxDriftDeg = Math.max(4, Math.min(leftDrift, rightDrift) - paddingDeg);
  return (maxDriftDeg * Math.PI) / 180;
}

function clampPointToSectorBand(
  worldX: number,
  worldY: number,
  sector: (typeof MAP_SECTORS)[number],
  band: MapBandGeometry,
  radialPadding: number
) {
  const dx = worldX - MAP_CENTER_X;
  const dy = worldY - MAP_CENTER_Y;
  const rawRadius = Math.hypot(dx, dy);
  const rawAngle = Math.atan2(dy, dx);
  const centerAngle = (sector.angle * Math.PI) / 180;
  const maxDrift = getSectorMaxDriftRadians(sector);
  const angle = centerAngle + clamp(normalizeAngleDelta(rawAngle - centerAngle), -maxDrift, maxDrift);
  const radius = clamp(rawRadius, band.innerRadius + radialPadding, band.outerRadius - radialPadding);
  return {
    x: MAP_CENTER_X + Math.cos(angle) * radius,
    y: MAP_CENTER_Y + Math.sin(angle) * radius,
    angle,
    radius,
  };
}

function getClusterLayoutPoints(entry: MapClusterEntry) {
  const smallClusterPatterns: Record<number, Array<{ x: number; y: number }>> = {
    1: [{ x: 0, y: 0 }],
    2: [
      { x: -entry.pairSpacing * 0.62, y: 0 },
      { x: entry.pairSpacing * 0.62, y: 0 },
    ],
    3: [
      { x: -entry.pairSpacing * 0.72, y: entry.pairSpacing * 0.26 },
      { x: 0, y: -entry.pairSpacing * 0.54 },
      { x: entry.pairSpacing * 0.72, y: entry.pairSpacing * 0.26 },
    ],
    4: [
      { x: -entry.pairSpacing * 0.76, y: -entry.pairSpacing * 0.4 },
      { x: entry.pairSpacing * 0.76, y: -entry.pairSpacing * 0.4 },
      { x: -entry.pairSpacing * 0.76, y: entry.pairSpacing * 0.4 },
      { x: entry.pairSpacing * 0.76, y: entry.pairSpacing * 0.4 },
    ],
  };

  if (entry.orderedNodes.length <= 4) {
    return smallClusterPatterns[entry.orderedNodes.length];
  }

  const points: Array<{ x: number; y: number }> = [];
  const ringGap = Math.max(74, entry.maxSpacing * 1.02);
  let consumed = 0;
  let ringIndex = 0;

  while (consumed < entry.orderedNodes.length) {
    const ringRadius = ringIndex === 0 ? 0 : ringGap * ringIndex;
    const circumference = Math.max(entry.maxSpacing * 3.6, Math.PI * 2 * Math.max(ringRadius, entry.maxSpacing * 1.08));
    const capacity = ringIndex === 0 ? 1 : Math.max(5, Math.floor(circumference / (entry.maxSpacing * 0.96)));
    const take = Math.min(capacity, entry.orderedNodes.length - consumed);
    const phase = hashToUnit(entry.clusterSeed >>> (ringIndex + 1)) * Math.PI * 2;

    for (let localIndex = 0; localIndex < take; localIndex += 1) {
      const angleOnRing = ringIndex === 0 ? 0 : phase + (localIndex / take) * Math.PI * 2;
      points.push({
        x: ringIndex === 0 ? 0 : Math.cos(angleOnRing) * ringRadius,
        y: ringIndex === 0 ? 0 : Math.sin(angleOnRing) * ringRadius * 0.88,
      });
    }

    consumed += take;
    ringIndex += 1;
  }

  return points;
}

function getClusterPreferredOffsets(entry: MapClusterEntry, cellEntries: MapClusterEntry[], zone: { width: number; height: number }, spanCols: number, spanRows: number) {
  const tangentRange = Math.max(0, zone.width - spanCols * MAP_GRID_CELL_WIDTH);
  const radialRange = Math.max(0, zone.height - spanRows * MAP_GRID_CELL_HEIGHT);

  if (entry.sector.key === "school") {
    const semanticKeys = Array.from(new Set(cellEntries.map((candidate) => candidate.semanticKey))).sort((left, right) => left.localeCompare(right));
    const branchIndex = semanticKeys.findIndex((candidate) => candidate === entry.semanticKey);
    const centerBias = branchIndex < 0 || semanticKeys.length <= 1
      ? 0
      : ((branchIndex / (semanticKeys.length - 1)) - 0.5) * tangentRange * 0.78;
    return {
      x: centerBias,
      y: 0,
    };
  }

  return {
    x: (hashToUnit(entry.clusterSeed >>> 7) - 0.5) * tangentRange * 0.8,
    y: (hashToUnit(entry.clusterSeed >>> 11) - 0.5) * radialRange * 0.84,
  };
}

function canReserveGridRect(occupied: Set<string>, col: number, row: number, spanCols: number, spanRows: number, cols: number, rows: number) {
  const startCol = col - MAP_NODE_CLEARANCE_COLS;
  const endCol = col + spanCols + MAP_NODE_CLEARANCE_COLS;
  const startRow = row - MAP_NODE_CLEARANCE_ROWS;
  const endRow = row + spanRows + MAP_NODE_CLEARANCE_ROWS;
  if (startCol < 0 || startRow < 0 || endCol > cols || endRow > rows) return false;
  for (let y = startRow; y < endRow; y += 1) {
    for (let x = startCol; x < endCol; x += 1) {
      if (occupied.has(`${x}:${y}`)) return false;
    }
  }
  return true;
}

function reserveGridRect(occupied: Set<string>, col: number, row: number, spanCols: number, spanRows: number) {
  const startCol = col - MAP_NODE_CLEARANCE_COLS;
  const endCol = col + spanCols + MAP_NODE_CLEARANCE_COLS;
  const startRow = row - MAP_NODE_CLEARANCE_ROWS;
  const endRow = row + spanRows + MAP_NODE_CLEARANCE_ROWS;
  for (let y = startRow; y < endRow; y += 1) {
    for (let x = startCol; x < endCol; x += 1) {
      occupied.add(`${x}:${y}`);
    }
  }
}

function findNearestGridSlot(
  occupied: Set<string>,
  cols: number,
  rows: number,
  spanCols: number,
  spanRows: number,
  preferredCol: number,
  preferredRow: number
): { col: number; row: number } | null {
  const safePreferredCol = clamp(preferredCol, MAP_NODE_CLEARANCE_COLS, Math.max(MAP_NODE_CLEARANCE_COLS, cols - spanCols - MAP_NODE_CLEARANCE_COLS));
  const safePreferredRow = clamp(preferredRow, MAP_NODE_CLEARANCE_ROWS, Math.max(MAP_NODE_CLEARANCE_ROWS, rows - spanRows - MAP_NODE_CLEARANCE_ROWS));
  const maxRadius = Math.max(cols, rows);

  for (let radius = 0; radius <= maxRadius; radius += 1) {
    const minCol = Math.max(0, safePreferredCol - radius);
    const maxCol = Math.min(cols - spanCols, safePreferredCol + radius);
    const minRow = Math.max(0, safePreferredRow - radius);
    const maxRow = Math.min(rows - spanRows, safePreferredRow + radius);

    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const onRing = row === minRow || row === maxRow || col === minCol || col === maxCol;
        if (!onRing) continue;
        if (canReserveGridRect(occupied, col, row, spanCols, spanRows, cols, rows)) {
          return { col, row };
        }
      }
    }
  }

  return null;
}

function getCellZoneSize(cellEntries: MapClusterEntry[]) {
  const band = cellEntries[0].band;
  const sector = cellEntries[0].sector;
  const bandHeight = Math.max(120, band.width - Math.max(34, band.width * 0.16));
  const reservedAreas = cellEntries.map((entry) => ({
    cols: Math.max(3, Math.ceil((entry.clusterFootprint.width + MAP_CLUSTER_PADDING_X) / MAP_GRID_CELL_WIDTH)),
    rows: Math.max(2, Math.ceil((entry.clusterFootprint.height + MAP_CLUSTER_PADDING_Y) / MAP_GRID_CELL_HEIGHT)),
  }));
  const maxRowsByBand = Math.max(4, Math.floor(bandHeight / MAP_GRID_CELL_HEIGHT));
  const totalArea = reservedAreas.reduce((sum, area) => sum + area.cols * area.rows, 0);
  const maxClusterCols = Math.max(...reservedAreas.map((area) => area.cols));
  const minColsFromArc = Math.max(
    10,
    Math.ceil(Math.max(560, band.midRadius * ((sector.spread * Math.PI) / 180) * 8.4) / MAP_GRID_CELL_WIDTH)
  );
  const cols = Math.max(minColsFromArc, maxClusterCols + 2, Math.ceil(totalArea / maxRowsByBand) + 4);
  const rows = Math.max(maxRowsByBand, Math.ceil(totalArea / Math.max(6, cols - 2)) + 2);

  return {
    width: cols * MAP_GRID_CELL_WIDTH,
    height: rows * MAP_GRID_CELL_HEIGHT,
    cols,
    rows,
  };
}

function getNodeZoneSize(cellNodes: NodeDefinition[]) {
  const firstNode = cellNodes[0];
  const band = getMapBand(firstNode.ageBand);
  const sector = getMapSector(firstNode);
  const radialPadding = Math.max(18, Math.min(28, band.width * 0.18));
  const bandHeight = Math.max(140, band.width - radialPadding * 2);
  const rows = Math.max(4, Math.floor(bandHeight / MAP_GRID_CELL_HEIGHT));
  const spans = cellNodes.map((node) => {
    const box = getMapNodeFootprint(node);
    return {
      cols: Math.max(3, Math.ceil((box.width + MAP_NODE_PADDING_X) / MAP_GRID_CELL_WIDTH)),
      rows: Math.max(2, Math.ceil((box.height + MAP_NODE_PADDING_Y) / MAP_GRID_CELL_HEIGHT)),
    };
  });
  const totalArea = spans.reduce((sum, span) => sum + span.cols * span.rows, 0);
  const maxNodeCols = Math.max(...spans.map((span) => span.cols));
  const minColsFromArc = Math.max(
    18,
    Math.ceil(Math.max(920, band.midRadius * ((sector.spread * Math.PI) / 180) * 12.5) / MAP_GRID_CELL_WIDTH)
  );
  const cols = Math.max(minColsFromArc, maxNodeCols + 3, Math.ceil(totalArea / rows) + 10);

  return {
    cols,
    rows,
    width: cols * MAP_GRID_CELL_WIDTH,
    height: rows * MAP_GRID_CELL_HEIGHT,
  };
}

function compareNodesForSectorBandLayout(a: NodeDefinition, b: NodeDefinition) {
  const familyCompare = (a.pathFamily || a.category).localeCompare(b.pathFamily || b.category);
  if (familyCompare !== 0) return familyCompare;
  const branchCompare = (a.pathBranch || "").localeCompare(b.pathBranch || "");
  if (branchCompare !== 0) return branchCompare;
  const laneCompare = (a.pathLane || "").localeCompare(b.pathLane || "");
  if (laneCompare !== 0) return laneCompare;
  return sortNodes(a, b);
}

function getNodeSectorLaneKey(node: NodeDefinition) {
  const sectorKey = getMapSector(node).key;

  if (sectorKey === "school") return node.pathBranch || node.pathFamily || node.pathLane || node.category;
  if (sectorKey === "activity") return node.pathBranch || node.pathFamily || node.pathLane || node.category;
  if (sectorKey === "training") return node.pathBranch || node.pathFamily || node.pathLane || node.label;
  if (sectorKey === "career") return node.pathBranch || node.pathFamily || node.pathLane || node.label;
  if (sectorKey === "home") return node.pathBranch || node.pathFamily || node.pathLane || node.label;
  return node.pathFamily || node.pathBranch || node.pathLane || node.category;
}

function getSectorLaneOrder(nodes: NodeDefinition[]) {
  const laneOrder = new Map<SectorKey, string[]>();
  const seen = new Map<SectorKey, Set<string>>();
  const orderedNodes = [...nodes].sort(compareNodesForSectorBandLayout);

  orderedNodes.forEach((node) => {
    const sectorKey = getMapSector(node).key;
    const laneKey = getNodeSectorLaneKey(node);
    if (!laneOrder.has(sectorKey)) {
      laneOrder.set(sectorKey, []);
      seen.set(sectorKey, new Set<string>());
    }
    const sectorSeen = seen.get(sectorKey)!;
    if (!sectorSeen.has(laneKey)) {
      sectorSeen.add(laneKey);
      laneOrder.get(sectorKey)!.push(laneKey);
    }
  });

  return laneOrder;
}

interface PackedRowItem {
  node: NodeDefinition;
  width: number;
  height: number;
}

interface PackedRow {
  items: PackedRowItem[];
  width: number;
  maxHeight: number;
}

function packNodesIntoSectorRows(
  orderedNodes: NodeDefinition[],
  rowCapacity: number,
  maxRows: number
) {
  const items = orderedNodes.map((node) => {
    const box = getMapNodeFootprint(node);
    return {
      node,
      width: box.width + MAP_NODE_PADDING_X,
      height: box.height + MAP_NODE_PADDING_Y,
    };
  });

  const attemptPack = (rowCount: number) => {
    const rows: PackedRow[] = Array.from({ length: rowCount }, () => ({
      items: [],
      width: 0,
      maxHeight: 0,
    }));

    let rowIndex = 0;
    for (const item of items) {
      while (rowIndex < rowCount - 1 && rows[rowIndex].width > 0 && rows[rowIndex].width + item.width > rowCapacity) {
        rowIndex += 1;
      }

      const targetRow = rows[rowIndex];
      if (targetRow.width > 0 && targetRow.width + item.width > rowCapacity) {
        return null;
      }

      targetRow.items.push(item);
      targetRow.width += item.width;
      targetRow.maxHeight = Math.max(targetRow.maxHeight, item.height);
    }

    return rows.filter((row) => row.items.length > 0);
  };

  for (let rowCount = 1; rowCount <= maxRows; rowCount += 1) {
    const rows = attemptPack(rowCount);
    if (rows) return rows;
  }

  const fallbackRows: PackedRow[] = [];
  for (const item of items) {
    const target =
      fallbackRows.find((row) => row.width + item.width <= rowCapacity) ||
      (() => {
        const row: PackedRow = { items: [], width: 0, maxHeight: 0 };
        fallbackRows.push(row);
        return row;
      })();
    target.items.push(item);
    target.width += item.width;
    target.maxHeight = Math.max(target.maxHeight, item.height);
  }
  return fallbackRows;
}

function placeClustersInCell(layout: Record<string, MapNodeLayout>, cellEntries: MapClusterEntry[]) {
  if (!cellEntries.length) return;

  const band = cellEntries[0].band;
  const sector = cellEntries[0].sector;
  const sectorAngle = (sector.angle * Math.PI) / 180;
  const tangentAngle = sectorAngle + Math.PI / 2;
  const radialUnit = { x: Math.cos(sectorAngle), y: Math.sin(sectorAngle) };
  const tangentUnit = { x: Math.cos(tangentAngle), y: Math.sin(tangentAngle) };
  const cellCenterX = MAP_CENTER_X + radialUnit.x * band.midRadius;
  const cellCenterY = MAP_CENTER_Y + radialUnit.y * band.midRadius;
  const zone = getCellZoneSize(cellEntries);
  const occupied = new Set<string>();
  const orderedEntries = [...cellEntries].sort((a, b) => {
    const leftArea = a.clusterFootprint.width * a.clusterFootprint.height;
    const rightArea = b.clusterFootprint.width * b.clusterFootprint.height;
    return rightArea - leftArea || a.clusterKey.localeCompare(b.clusterKey);
  });

  orderedEntries.forEach((entry) => {
    const spanCols = Math.max(3, Math.ceil((entry.clusterFootprint.width + MAP_CLUSTER_PADDING_X) / MAP_GRID_CELL_WIDTH));
    const spanRows = Math.max(2, Math.ceil((entry.clusterFootprint.height + MAP_CLUSTER_PADDING_Y) / MAP_GRID_CELL_HEIGHT));
    const preferredOffsets = getClusterPreferredOffsets(entry, orderedEntries, zone, spanCols, spanRows);
    const preferredLocalX = preferredOffsets.x;
    const preferredLocalY = preferredOffsets.y;
    const preferredCol = Math.round((preferredLocalX + zone.width / 2 - spanCols * MAP_GRID_CELL_WIDTH / 2) / MAP_GRID_CELL_WIDTH);
    const preferredRow = Math.round((preferredLocalY + zone.height / 2 - spanRows * MAP_GRID_CELL_HEIGHT / 2) / MAP_GRID_CELL_HEIGHT);
    const slot = findNearestGridSlot(occupied, zone.cols, zone.rows, spanCols, spanRows, preferredCol, preferredRow);
    if (!slot) return;
    reserveGridRect(occupied, slot.col, slot.row, spanCols, spanRows);

    const clusterLocalX = -zone.width / 2 + slot.col * MAP_GRID_CELL_WIDTH + (spanCols * MAP_GRID_CELL_WIDTH) / 2;
    const clusterLocalY = -zone.height / 2 + slot.row * MAP_GRID_CELL_HEIGHT + (spanRows * MAP_GRID_CELL_HEIGHT) / 2;
    const clusterPoints = getClusterLayoutPoints(entry);

    entry.orderedNodes.forEach((node, index) => {
      const point = clusterPoints[index] || { x: 0, y: 0 };
      const worldX = cellCenterX + tangentUnit.x * (clusterLocalX + point.x) + radialUnit.x * (clusterLocalY + point.y);
      const worldY = cellCenterY + tangentUnit.y * (clusterLocalX + point.x) + radialUnit.y * (clusterLocalY + point.y);
      const clamped = clampPointToSectorBand(worldX, worldY, sector, band, entry.radialPadding);
      layout[node.id] = {
        sector,
        x: clamped.x,
        y: clamped.y,
        angle: clamped.angle,
        radius: clamped.radius,
      };
    });
  });
}

function enforceNodeGridOccupancy(layout: Record<string, MapNodeLayout>, nodes: NodeDefinition[]) {
  const nodesByCell = new Map<string, NodeDefinition[]>();
  const sectorLaneOrder = getSectorLaneOrder(nodes);
  nodes.forEach((node) => {
    const key = `${getMapSector(node).key}:${node.ageBand}`;
    const list = nodesByCell.get(key);
    if (list) {
      list.push(node);
    } else {
      nodesByCell.set(key, [node]);
    }
  });

  nodesByCell.forEach((cellNodes) => {
    if (!cellNodes.length) return;

    const firstNode = cellNodes[0];
    const band = getMapBand(firstNode.ageBand);
    const sector = getMapSector(firstNode);
    const radialPadding = Math.max(24, Math.min(36, band.width * 0.18));
    const centerAngle = (sector.angle * Math.PI) / 180;
    const maxDrift = getSectorMaxDriftRadians(sector, 2.4);
    const safeDrift = Math.max(0.08, maxDrift * 0.94);
    const usableInnerRadius = band.innerRadius + radialPadding;
    const usableOuterRadius = band.outerRadius - radialPadding;
    const usableHeight = Math.max(40, usableOuterRadius - usableInnerRadius);
    const laneKeys = sectorLaneOrder.get(sector.key) || [getNodeSectorLaneKey(firstNode)];
    const laneIndexByKey = new Map(laneKeys.map((key, index) => [key, index]));
    const laneCount = Math.max(1, laneKeys.length);
    const laneGap = laneCount <= 1 ? 0 : (safeDrift * 2) / (laneCount - 1);
    const laneGroups = new Map<string, NodeDefinition[]>();

    [...cellNodes].sort(compareNodesForSectorBandLayout).forEach((node) => {
      const laneKey = getNodeSectorLaneKey(node);
      const list = laneGroups.get(laneKey);
      if (list) {
        list.push(node);
      } else {
        laneGroups.set(laneKey, [node]);
      }
    });

    laneGroups.forEach((laneNodes, laneKey) => {
      const laneIndex = laneIndexByKey.get(laneKey) ?? Math.floor(laneCount / 2);
      const baseAngleOffset = laneCount <= 1 ? 0 : -safeDrift + laneIndex * laneGap;
      const maxNodeHeight = Math.max(...laneNodes.map((node) => getMapNodeFootprint(node).height + MAP_NODE_PADDING_Y));
      const maxRowsPerColumn = Math.max(1, Math.floor(usableHeight / Math.max(52, maxNodeHeight)));
      const columnCount = Math.max(1, Math.ceil(laneNodes.length / maxRowsPerColumn));
      const localSubSpread = laneCount <= 1 ? safeDrift * 0.36 : Math.min(laneGap * 0.42, safeDrift * 0.24);
      const columnStep = columnCount <= 1 ? 0 : (localSubSpread * 2) / (columnCount - 1);
      const columns = Array.from({ length: columnCount }, () => [] as NodeDefinition[]);

      laneNodes.forEach((node, index) => {
        const columnIndex = Math.floor(index / maxRowsPerColumn);
        columns[columnIndex].push(node);
      });

      columns.forEach((columnNodes, columnIndex) => {
        const angleOffset = baseAngleOffset + (columnCount <= 1 ? 0 : -localSubSpread + columnIndex * columnStep);
        const angle = centerAngle + clamp(angleOffset, -safeDrift, safeDrift);
        const count = columnNodes.length;

        columnNodes.forEach((node, rowIndex) => {
          const radius =
            count === 1
              ? usableInnerRadius + usableHeight / 2
              : usableInnerRadius + (usableHeight * (rowIndex + 1)) / (count + 1);
          const x = MAP_CENTER_X + Math.cos(angle) * radius;
          const y = MAP_CENTER_Y + Math.sin(angle) * radius;

          layout[node.id] = {
            sector,
            x,
            y,
            angle,
            radius,
          };
        });
      });
    });
  });
}

export function getMapLayout(nodes: NodeDefinition[]) {
  const layout: Record<string, MapNodeLayout> = {};
  const nodesBySector = new Map<SectorKey, NodeDefinition[]>();
  const sectorLaneOrder = getSectorLaneOrder(nodes);

  nodes.forEach((node) => {
    const sector = getMapSector(node);
    const list = nodesBySector.get(sector.key);
    if (list) {
      list.push(node);
    } else {
      nodesBySector.set(sector.key, [node]);
    }
  });

  nodesBySector.forEach((sectorNodes, sectorKey) => {
    if (!sectorNodes.length) return;

    const sector = mapSectorByKey[sectorKey];
    const sectorBounds = getSectorGridBounds(sector.key);
    const laneKeys = sectorLaneOrder.get(sector.key) || [getNodeSectorLaneKey(sectorNodes[0])];
    const laneCount = Math.max(1, laneKeys.length);
    const laneIndexByKey = new Map(laneKeys.map((key, index) => [key, index]));
    const occupied = new Set<string>();
    const sectorRowCount = MAP_GRID_TOTAL_ROWS - MAP_HEADER_ROWS;
    const orderedNodes = [...sectorNodes].sort((a, b) => {
      const ageCompare = ageIndex[a.ageBand] - ageIndex[b.ageBand];
      if (ageCompare !== 0) return ageCompare;
      const left = getMapNodeFootprint(a);
      const right = getMapNodeFootprint(b);
      return right.width * right.height - left.width * left.height || compareNodesForSectorBandLayout(a, b);
    });

    orderedNodes.forEach((node) => {
      const box = getMapNodeFootprint(node);
      const spanCols = clamp(Math.ceil((box.width + MAP_NODE_PADDING_X) / MAP_CELL_WIDTH), 3, MAP_SECTOR_COL_SPAN);
      const spanRows = clamp(Math.ceil((box.height + MAP_NODE_PADDING_Y) / MAP_CELL_HEIGHT), 2, Math.max(2, sectorRowCount - 1));
      const laneKey = getNodeSectorLaneKey(node);
      const laneIndex = laneIndexByKey.get(laneKey) ?? Math.floor(laneCount / 2);
      const preferredCol =
        laneCount <= 1
          ? Math.round((MAP_SECTOR_COL_SPAN - spanCols) / 2)
          : Math.round((laneIndex / Math.max(1, laneCount - 1)) * Math.max(0, MAP_SECTOR_COL_SPAN - spanCols));
      const bandBounds = getAgeBandGridBounds(node.ageBand);
      const preferredWorldRow = Math.round(
        bandBounds.startRow + (bandBounds.endRow - bandBounds.startRow - spanRows) / 2
      );
      const preferredRow = preferredWorldRow - MAP_HEADER_ROWS;
      const slot = findNearestGridSlot(
        occupied,
        MAP_SECTOR_COL_SPAN,
        sectorRowCount,
        spanCols,
        spanRows,
        preferredCol,
        preferredRow
      );
      if (!slot) return;
      reserveGridRect(occupied, slot.col, slot.row, spanCols, spanRows);

      const x = (sectorBounds.startCol + slot.col + spanCols / 2) * MAP_CELL_WIDTH;
      const y = (MAP_HEADER_ROWS + slot.row + spanRows / 2) * MAP_CELL_HEIGHT;

      layout[node.id] = {
        sector,
        x,
        y,
        angle: 0,
        radius: 0,
      };
    });
  });

  return layout;
}

export function getTrailingWindow(focusIndex: number, span: number) {
  const start = Math.max(0, focusIndex - span + 1);
  const end = Math.min(AGE_BANDS.length - 1, start + span - 1);
  return { start, end };
}

export function getAutoFocusAgeIndex(camera: MapCamera) {
  const focusBand =
    MAP_BANDS.find((band) => camera.cy >= band.top && camera.cy <= band.bottom) ||
    [...MAP_BANDS].sort((left, right) => Math.abs(left.midY - camera.cy) - Math.abs(right.midY - camera.cy))[0];
  const bandIndex = focusBand?.index ?? 0;

  let zoomIndex = 0;
  let smallestGap = Number.POSITIVE_INFINITY;
  for (const ageBand of AGE_BANDS) {
    const gap = Math.abs(camera.zoom - FOCUS_ZOOM_BY_BAND[ageBand]);
    if (gap < smallestGap) {
      smallestGap = gap;
      zoomIndex = ageIndex[ageBand];
    }
  }

  return Math.max(bandIndex, zoomIndex);
}

export function getMapDisplayState(camera: MapCamera): MapDisplayState {
  const safe = clampMapCamera(camera);
  const zoom = safe.zoom;
  if (zoom < 1.12) {
    return { mode: "overview", focusIndex: null, focusAgeBand: null, visibleWindow: { start: 0, end: AGE_BANDS.length - 1 }, labelWindow: { start: 0, end: AGE_BANDS.length - 1 } };
  }
  const focusIndex = getAutoFocusAgeIndex(safe);
  const focusAgeBand = AGE_BANDS[focusIndex];
  if (zoom < 1.45) return { mode: "broad", focusIndex, focusAgeBand, visibleWindow: getTrailingWindow(focusIndex, 4), labelWindow: getTrailingWindow(focusIndex, 3) };
  if (zoom < 1.95) return { mode: "band", focusIndex, focusAgeBand, visibleWindow: getTrailingWindow(focusIndex, 3), labelWindow: getTrailingWindow(focusIndex, 2) };
  return { mode: "detail", focusIndex, focusAgeBand, visibleWindow: getTrailingWindow(focusIndex, 2), labelWindow: { start: focusIndex, end: focusIndex } };
}

function isLayoutNearViewport(layout: MapNodeLayout | undefined, camera: MapCamera, margin: number) {
  if (!layout) return false;
  const view = getViewBoxFromCamera(camera);
  return (
    layout.x >= view.x - margin &&
    layout.x <= view.x + view.width + margin &&
    layout.y >= view.y - margin &&
    layout.y <= view.y + view.height + margin
  );
}

export function shouldShowMapNode(
  node: NodeDefinition,
  displayState: MapDisplayState,
  selectedSet: Set<string>,
  inspectedNodeId: string | null,
  layout: MapNodeLayout | undefined,
  camera: MapCamera
) {
  if (displayState.mode === "overview") return true;
  if (selectedSet.has(node.id) || node.id === inspectedNodeId) return true;
  if (isLayoutNearViewport(layout, camera, Math.max(90, 180 / camera.zoom))) return true;
  const nodeAgeIndex = ageIndex[node.ageBand];
  return nodeAgeIndex >= displayState.visibleWindow.start && nodeAgeIndex <= displayState.visibleWindow.end;
}

export function shouldShowMapLabel(
  node: NodeDefinition,
  displayState: MapDisplayState,
  selectedSet: Set<string>,
  inspectedNodeId: string | null,
  layout: MapNodeLayout | undefined,
  camera: MapCamera
) {
  if (!shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId, layout, camera)) return false;
  if (displayState.mode === "overview") return selectedSet.has(node.id) || node.id === inspectedNodeId || ageIndex[node.ageBand] <= 2;
  if (selectedSet.has(node.id) || node.id === inspectedNodeId) return true;
  if (isLayoutNearViewport(layout, camera, Math.max(56, 120 / camera.zoom))) return true;
  const nodeAgeIndex = ageIndex[node.ageBand];
  return nodeAgeIndex >= displayState.labelWindow.start && nodeAgeIndex <= displayState.labelWindow.end;
}

export function getMapNodeStatus(node: NodeDefinition, selectedMeta: SelectionMeta | undefined, selectedSet: Set<string>, inspectedNodeId: string | null) {
  const selected = Boolean(selectedMeta);
  const unlocked = selected || prereqsMet(node, selectedSet);
  const inspected = node.id === inspectedNodeId;
  return { selected, unlocked, inspected, forced: Boolean(selectedMeta?.forced), late: Boolean(selectedMeta?.mode === "catchup") };
}

export function truncateNodeTitle(label: string) {
  return label.length > 18 ? `${label.slice(0, 17)}...` : label;
}

export function getViewBoxFromCamera(camera: MapCamera) {
  const safe = clampMapCamera(camera);
  const width = MAP_WORLD_WIDTH / safe.zoom;
  const height = MAP_WORLD_HEIGHT / safe.zoom;
  return { x: safe.cx - width / 2, y: safe.cy - height / 2, width, height };
}

export function getMapButtonStyle(
  worldX: number,
  worldY: number,
  camera: MapCamera,
  renderFrame: { left: number; top: number; width: number; height: number }
) {
  const view = getViewBoxFromCamera(camera);
  return {
    left: `${renderFrame.left + ((worldX - view.x) / view.width) * renderFrame.width}px`,
    top: `${renderFrame.top + ((worldY - view.y) / view.height) * renderFrame.height}px`,
  };
}

export function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export {
  AGE_BANDS,
  AGE_GAIN_MODEL,
  AGE_MULTIPLIERS,
  ARCHETYPE_META,
  AXIS_META,
  CATEGORIES,
  PRESETS,
  SKILL_META,
  STAT_META,
};
