import {
  AGE_BANDS,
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

export const STORAGE_KEY = "life-rpg-career-tree-react-v1";
export const PROFILE_IDS = ["slot-1", "slot-2", "slot-3", "slot-4"];
export const FORCE_UNLOCK_MIN = 0.35;
export const FORCE_UNLOCK_MAX = 0.86;
export const MAP_CENTER = 600;
export const MAP_BASE_RADIUS = 110;
export const MAP_RING_GAP = 36;

export const MAP_SECTORS = [
  { key: "activity", label: "Activity & Hobby", angle: -90, spread: 22 },
  { key: "school", label: "School", angle: -45, spread: 18 },
  { key: "academy", label: "Academy", angle: 0, spread: 18 },
  { key: "award", label: "Award", angle: 45, spread: 18 },
  { key: "job", label: "Job Skill", angle: 90, spread: 20 },
  { key: "community", label: "Community & Service", angle: 135, spread: 20 },
  { key: "family", label: "Family & Home", angle: 180, spread: 18 },
  { key: "creative", label: "Creative Identity", angle: 225, spread: 20 },
] as const;

export const nodeMap = Object.fromEntries(NODE_DATA.map((node) => [node.id, node])) as Record<string, NodeDefinition>;
export const ageIndex = Object.fromEntries(AGE_BANDS.map((age, index) => [age, index])) as Record<string, number>;
export const statMetaByKey = Object.fromEntries(STAT_META.map((stat) => [stat.key, stat])) as Record<string, (typeof STAT_META)[number]>;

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
    return { cx: MAP_CENTER, cy: MAP_CENTER, zoom: 1 };
  }

  const presets: Record<string, number> = {
    "1-3": 2.35,
    "4-6": 2.05,
    "7-9": 1.75,
    "10-12": 1.5,
    "13-15": 1.34,
    "16-18": 1.2,
    "19-21": 1.08,
    "22-24": 1,
    "25-29": 0.95,
    "30-39": 0.92,
    "40-49": 0.9,
    "50+": 0.88,
  };

  return clampMapCamera({ cx: MAP_CENTER, cy: MAP_CENTER, zoom: presets[ageBand] || 1 });
}

export function clampMapCamera(camera: MapCamera): MapCamera {
  const zoom = clamp(Number(camera.zoom) || 1, 0.85, 3.4);
  const halfSize = MAP_CENTER / zoom;
  const cx = clamp(Number(camera.cx) || MAP_CENTER, halfSize, 1200 - halfSize);
  const cy = clamp(Number(camera.cy) || MAP_CENTER, halfSize, 1200 - halfSize);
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

export function getMapSector(node: NodeDefinition) {
  if (node.category === "Family") return MAP_SECTORS.find((sector) => sector.key === "family")!;
  if (["Scholar", "Major", "Graduate School"].includes(node.category)) return MAP_SECTORS.find((sector) => sector.key === "school")!;
  if (node.category === "Academy") return MAP_SECTORS.find((sector) => sector.key === "academy")!;
  if (node.category === "Award") return MAP_SECTORS.find((sector) => sector.key === "award")!;
  if (node.category === "Job Skill") return MAP_SECTORS.find((sector) => sector.key === "job")!;
  if (node.category === "Activity & Hobby") {
    if (node.archetypes?.includes("Mentor") || node.archetypes?.includes("Leader")) return MAP_SECTORS.find((sector) => sector.key === "community")!;
    if (node.archetypes?.includes("Performer") || node.archetypes?.includes("Builder")) return MAP_SECTORS.find((sector) => sector.key === "creative")!;
    return MAP_SECTORS.find((sector) => sector.key === "activity")!;
  }
  return MAP_SECTORS[0];
}

export function getMapNodePosition(node: NodeDefinition) {
  const sector = getMapSector(node);
  const seed = hashString(node.id);
  const angleOffset = (hashToUnit(seed) - 0.5) * sector.spread;
  const radiusOffset = (hashToUnit(seed >>> 4) - 0.5) * 18;
  const angle = ((sector.angle + angleOffset) * Math.PI) / 180;
  const radius = MAP_BASE_RADIUS + ageIndex[node.ageBand] * MAP_RING_GAP + radiusOffset;
  return { sector, x: MAP_CENTER + Math.cos(angle) * radius, y: MAP_CENTER + Math.sin(angle) * radius, angle, radius };
}

export function getTrailingWindow(focusIndex: number, span: number) {
  const start = Math.max(0, focusIndex - span + 1);
  const end = Math.min(AGE_BANDS.length - 1, start + span - 1);
  return { start, end };
}

export function getAutoFocusAgeIndex(camera: MapCamera) {
  const dx = camera.cx - MAP_CENTER;
  const dy = camera.cy - MAP_CENTER;
  const radius = Math.max(0, Math.hypot(dx, dy) - 10);
  const inferred = Math.round((radius - MAP_BASE_RADIUS) / MAP_RING_GAP);
  return clamp(inferred, 0, AGE_BANDS.length - 1);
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

export function shouldShowMapNode(node: NodeDefinition, displayState: MapDisplayState, selectedSet: Set<string>, inspectedNodeId: string | null) {
  if (displayState.mode === "overview") return true;
  if (selectedSet.has(node.id) || node.id === inspectedNodeId) return true;
  const nodeAgeIndex = ageIndex[node.ageBand];
  return nodeAgeIndex >= displayState.visibleWindow.start && nodeAgeIndex <= displayState.visibleWindow.end;
}

export function shouldShowMapLabel(node: NodeDefinition, displayState: MapDisplayState, selectedSet: Set<string>, inspectedNodeId: string | null) {
  if (!shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId)) return false;
  if (displayState.mode === "overview") return selectedSet.has(node.id) || node.id === inspectedNodeId || ageIndex[node.ageBand] <= 2;
  if (selectedSet.has(node.id) || node.id === inspectedNodeId) return true;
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
  const size = 1200 / safe.zoom;
  return { x: safe.cx - size / 2, y: safe.cy - size / 2, width: size, height: size };
}

export function getMapButtonStyle(worldX: number, worldY: number, camera: MapCamera) {
  const view = getViewBoxFromCamera(camera);
  return {
    left: `${((worldX - view.x) / view.width) * 100}%`,
    top: `${((worldY - view.y) / view.height) * 100}%`,
  };
}

export function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export { AGE_BANDS, AGE_MULTIPLIERS, ARCHETYPE_META, AXIS_META, CATEGORIES, PRESETS, SKILL_META, STAT_META };
