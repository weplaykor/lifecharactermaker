import {
  AGE_BANDS,
  CATEGORIES,
  AGE_MULTIPLIERS,
  STAT_META,
  BASE_STATS,
  AXIS_META,
  SKILL_META,
  ARCHETYPE_META,
  NODE_DATA,
  PRESETS,
} from "./data.mjs";

const STORAGE_KEY = "life-rpg-career-tree-state-v2";
const PROFILE_IDS = ["slot-1", "slot-2", "slot-3", "slot-4"];
const FORCE_UNLOCK_MIN = 0.35;
const FORCE_UNLOCK_MAX = 0.86;
const MAP_CENTER = 600;
const MAP_BASE_RADIUS = 110;
const MAP_RING_GAP = 36;

const MAP_SECTORS = [
  { key: "activity", label: "Activity & Hobby", angle: -90, spread: 22 },
  { key: "school", label: "School", angle: -45, spread: 18 },
  { key: "academy", label: "Academy", angle: 0, spread: 18 },
  { key: "award", label: "Award", angle: 45, spread: 18 },
  { key: "job", label: "Job Skill", angle: 90, spread: 20 },
  { key: "community", label: "Community & Service", angle: 135, spread: 20 },
  { key: "family", label: "Family & Home", angle: 180, spread: 18 },
  { key: "creative", label: "Creative Identity", angle: 225, spread: 20 },
];

const root = typeof document !== "undefined" ? document.getElementById("app") : null;
const nodeMap = Object.fromEntries(NODE_DATA.map((node) => [node.id, node]));
const ageIndex = Object.fromEntries(AGE_BANDS.map((age, index) => [age, index]));
const statMetaByKey = Object.fromEntries(STAT_META.map((stat) => [stat.key, stat]));
const activityByCell = buildActivityGrid();
const mapInteraction = {
  active: false,
  pointerId: null,
  startClientX: 0,
  startClientY: 0,
  startCx: MAP_CENTER,
  startCy: MAP_CENTER,
  moved: false,
  suppressClick: false,
  captureElement: null,
};
let cameraAnimationFrame = null;

const AXIS_ARCHETYPE_WEIGHTS = {
  Scholar: { social: -1, reason: 3, order: 2, risk: -1, novelty: 1, trust: 1 },
  Athlete: { social: 2, reason: 0, order: 1, risk: 2, trust: 1, novelty: 1 },
  Performer: { social: 3, reason: -2, order: -1, risk: 1, novelty: 2 },
  Builder: { social: 0, reason: 1, order: 2, novelty: 1, trust: -1 },
  Engineer: { social: -1, reason: 3, order: 2, risk: -1, novelty: 1 },
  Leader: { social: 2, reason: 1, order: 1, risk: 1, trust: 1 },
  Operator: { social: 1, reason: 2, order: 2, risk: -1, trust: -1 },
  Mentor: { social: 1, reason: -2, order: 1, trust: 3, novelty: -1 },
};

const AXIS_NODE_OVERRIDES = {
  "play-with-parents": { trust: 4, reason: -1 },
  "family-reading-night": { trust: 2, novelty: 1 },
  "kindergarten": { social: 2, trust: 2 },
  "exam-academy": { order: 4, novelty: -3, risk: -1 },
  "sports-medal": { social: 2, risk: 2 },
  "writing-prize": { reason: 1, trust: 1 },
  "hackathon-win": { reason: 2, novelty: 2 },
  "founder-track": { risk: 4, novelty: 2, trust: -1 },
  "career-upskilling": { order: 3, novelty: 1 },
  "community-mentor": { trust: 4, reason: -1 },
};

const SKILL_ARCHETYPE_WEIGHTS = {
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

const state = loadState();

function buildActivityGrid() {
  const table = {};
  for (const category of CATEGORIES) {
    table[category] = {};
    for (const age of AGE_BANDS) {
      table[category][age] = [];
    }
  }

  for (const node of NODE_DATA) {
    table[node.category][node.ageBand].push(node);
  }

  return table;
}

function createProfile(index) {
  return {
    id: `slot-${index}`,
    name: `Profile ${index}`,
    acquisitionMode: "history",
    catchUpAgeBand: "30-39",
    selectedEntries: {},
  };
}

function getDefaultState() {
  return {
    activeProfileId: PROFILE_IDS[0],
    profiles: PROFILE_IDS.map((_, index) => createProfile(index + 1)),
    pendingUnlock: null,
    inspectedNodeId: null,
    mapFocusAgeBand: null,
    mapCamera: { cx: MAP_CENTER, cy: MAP_CENTER, zoom: 1 },
    mapCameraTarget: { cx: MAP_CENTER, cy: MAP_CENTER, zoom: 1 },
  };
}

function loadState() {
  if (typeof localStorage === "undefined") {
    return getDefaultState();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultState();
    }

    const parsed = JSON.parse(raw);
    const next = getDefaultState();
    const incomingProfiles = Array.isArray(parsed?.profiles) ? parsed.profiles : [];

    next.profiles = PROFILE_IDS.map((id, index) => {
      const saved = incomingProfiles.find((profile) => profile?.id === id);
      return normalizeProfile(saved || createProfile(index + 1));
    });

    next.activeProfileId = PROFILE_IDS.includes(parsed?.activeProfileId) ? parsed.activeProfileId : PROFILE_IDS[0];
    next.inspectedNodeId = nodeMap[parsed?.inspectedNodeId] ? parsed.inspectedNodeId : null;
    next.mapFocusAgeBand = AGE_BANDS.includes(parsed?.mapFocusAgeBand) ? parsed.mapFocusAgeBand : null;
    next.mapCamera = getPresetCamera(next.mapFocusAgeBand);
    next.mapCameraTarget = { ...next.mapCamera };
    return next;
  } catch {
    return getDefaultState();
  }
}

function normalizeProfile(input) {
  const fallback = createProfile(Number.parseInt(String(input?.id || "").replace("slot-", ""), 10) || 1);
  return {
    id: PROFILE_IDS.includes(input?.id) ? input.id : fallback.id,
    name: String(input?.name || fallback.name).slice(0, 32),
    acquisitionMode: input?.acquisitionMode === "catchup" ? "catchup" : "history",
    catchUpAgeBand: AGE_BANDS.includes(input?.catchUpAgeBand) ? input.catchUpAgeBand : fallback.catchUpAgeBand,
    selectedEntries: pruneInvalidSelections(sanitizeSelectionMap(input?.selectedEntries)),
  };
}

function sanitizeSelectionMap(input) {
  const clean = {};
  if (!input || typeof input !== "object") {
    return clean;
  }

  for (const [id, meta] of Object.entries(input)) {
    if (!nodeMap[id]) {
      continue;
    }

    const acquiredAgeBand = AGE_BANDS.includes(meta?.acquiredAgeBand) ? meta.acquiredAgeBand : nodeMap[id].ageBand;
    const penalty = Number.isFinite(meta?.penalty) ? clamp(Number(meta.penalty), FORCE_UNLOCK_MIN, 1) : 1;
    const forced = Boolean(meta?.forced) || meta?.mode === "forced";
    const mode = forced ? "forced" : acquiredAgeBand === nodeMap[id].ageBand ? "history" : "catchup";

    clean[id] = {
      acquiredAgeBand,
      penalty,
      forced,
      mode,
    };
  }

  return clean;
}

function saveState() {
  if (typeof localStorage === "undefined") {
    return;
  }

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      activeProfileId: state.activeProfileId,
      profiles: state.profiles,
      inspectedNodeId: state.inspectedNodeId,
      mapFocusAgeBand: state.mapFocusAgeBand,
    })
  );
}

function getActiveProfile() {
  return state.profiles.find((profile) => profile.id === state.activeProfileId) || state.profiles[0];
}

function updateActiveProfile(mutator) {
  const activeProfile = getActiveProfile();
  const nextProfile = normalizeProfile(mutator(structuredClone(activeProfile)));
  state.profiles = state.profiles.map((profile) => (profile.id === nextProfile.id ? nextProfile : profile));
  saveState();
  render();
}

function switchProfile(profileId) {
  if (!PROFILE_IDS.includes(profileId)) {
    return;
  }

  state.activeProfileId = profileId;
  state.pendingUnlock = null;
  state.inspectedNodeId = null;
  saveState();
  render();
}

function resetActiveProfile() {
  state.inspectedNodeId = null;
  updateActiveProfile((profile) => ({
    ...profile,
    acquisitionMode: "history",
    catchUpAgeBand: "30-39",
    selectedEntries: {},
  }));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sortNodes(a, b) {
  return (
    ageIndex[a.ageBand] - ageIndex[b.ageBand] ||
    CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
    a.label.localeCompare(b.label)
  );
}

function prereqsMet(node, selectedSet) {
  if (!node.prereqs || node.prereqs.length === 0) {
    return true;
  }

  if (node.prereqMode === "any") {
    return node.prereqs.some((id) => selectedSet.has(id));
  }

  return node.prereqs.every((id) => selectedSet.has(id));
}

function getMissingPrereqs(node, selectedSet) {
  if (!node.prereqs || node.prereqs.length === 0) {
    return [];
  }

  if (node.prereqMode === "any") {
    return node.prereqs.some((id) => selectedSet.has(id)) ? [] : node.prereqs;
  }

  return node.prereqs.filter((id) => !selectedSet.has(id));
}

function pruneInvalidSelections(selectionMap) {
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

      if (meta.forced) {
        continue;
      }

      if (!prereqsMet(node, selectedSet)) {
        delete next[id];
        changed = true;
      }
    }
  }

  return next;
}

function getNormalAcquiredAgeBand(profile, node) {
  if (profile.acquisitionMode !== "catchup") {
    return node.ageBand;
  }

  return ageIndex[profile.catchUpAgeBand] > ageIndex[node.ageBand] ? profile.catchUpAgeBand : node.ageBand;
}

function getForcedAcquiredAgeBand(profile, node) {
  return ageIndex[profile.catchUpAgeBand] > ageIndex[node.ageBand] ? profile.catchUpAgeBand : node.ageBand;
}

function getForcedPenalty(node, missingIds, acquiredAgeBand) {
  const ageGap = Math.max(0, ageIndex[acquiredAgeBand] - ageIndex[node.ageBand]);
  let penalty = 1 - missingIds.length * 0.18 - ageGap * 0.04;

  if (node.category === "Scholar") {
    penalty -= 0.06;
  }

  if (node.category === "Award") {
    penalty -= 0.04;
  }

  return Number(clamp(penalty, FORCE_UNLOCK_MIN, FORCE_UNLOCK_MAX).toFixed(2));
}

function getEffectiveMultiplier(selectedNode) {
  return (AGE_MULTIPLIERS[selectedNode.acquiredAgeBand] || 1) * (selectedNode.penalty ?? 1);
}

function applyPreset(name) {
  updateActiveProfile((profile) => {
    const selectedEntries = {};
    for (const id of PRESETS[name] || []) {
      const node = nodeMap[id];
      if (!node) {
        continue;
      }

      selectedEntries[id] = {
        acquiredAgeBand: node.ageBand,
        penalty: 1,
        forced: false,
        mode: "history",
      };
    }

    profile.selectedEntries = pruneInvalidSelections(selectedEntries);
    return profile;
  });
}

function removeNode(nodeId) {
  const profile = getActiveProfile();
  if (!profile.selectedEntries[nodeId]) {
    return;
  }

  const next = { ...profile.selectedEntries };
  delete next[nodeId];

  if (state.inspectedNodeId === nodeId) {
    state.inspectedNodeId = null;
  }

  updateActiveProfile((draft) => {
    draft.selectedEntries = pruneInvalidSelections(next);
    return draft;
  });
}

function applyNode(nodeId) {
  const profile = getActiveProfile();
  const node = nodeMap[nodeId];

  if (!node) {
    return;
  }

  const next = { ...profile.selectedEntries };
  if (next[nodeId]) {
    return;
  }

  const selectedSet = new Set(Object.keys(next));
  if (prereqsMet(node, selectedSet)) {
    const acquiredAgeBand = getNormalAcquiredAgeBand(profile, node);
    next[nodeId] = {
      acquiredAgeBand,
      penalty: 1,
      forced: false,
      mode: acquiredAgeBand === node.ageBand ? "history" : "catchup",
    };

    updateActiveProfile((draft) => {
      draft.selectedEntries = next;
      return draft;
    });
    return;
  }

  openForcedUnlock(node, profile, selectedSet);
}

function openForcedUnlock(node, profile, selectedSet) {
  const missingIds = getMissingPrereqs(node, selectedSet);
  const acquiredAgeBand = getForcedAcquiredAgeBand(profile, node);
  const penalty = getForcedPenalty(node, missingIds, acquiredAgeBand);

  state.pendingUnlock = {
    profileId: profile.id,
    nodeId: node.id,
    missingIds,
    acquiredAgeBand,
    penalty,
  };

  render();
}

function cancelPendingUnlock() {
  state.pendingUnlock = null;
  render();
}

function confirmPendingUnlock() {
  const pending = state.pendingUnlock;
  if (!pending) {
    return;
  }

  const profile = state.profiles.find((item) => item.id === pending.profileId);
  if (!profile) {
    state.pendingUnlock = null;
    render();
    return;
  }

  const next = {
    ...profile.selectedEntries,
    [pending.nodeId]: {
      acquiredAgeBand: pending.acquiredAgeBand,
      penalty: pending.penalty,
      forced: true,
      mode: "forced",
    },
  };

  state.profiles = state.profiles.map((item) =>
    item.id === profile.id ? normalizeProfile({ ...item, selectedEntries: next }) : item
  );
  state.pendingUnlock = null;
  saveState();
  render();
}

function getSelectedDetails(profile) {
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

function getAvailableNodes(selectedSet) {
  return NODE_DATA.filter((node) => !selectedSet.has(node.id) && prereqsMet(node, selectedSet)).sort(sortNodes);
}

function getBlockedNodes(selectedSet) {
  return NODE_DATA.filter((node) => !selectedSet.has(node.id) && node.prereqs?.length && !prereqsMet(node, selectedSet)).sort(sortNodes);
}

function getArchetypeScores(selectedNodes) {
  const scores = Object.keys(ARCHETYPE_META).reduce((acc, key) => {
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

function getCoreStats(selectedNodes) {
  const stats = { ...BASE_STATS };

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node);
    for (const [key, amount] of Object.entries(node.effects || {})) {
      stats[key] = (stats[key] || 0) + amount * multiplier;
    }
  }

  return stats;
}

function getAxisValues(selectedNodes) {
  const axes = AXIS_META.reduce((acc, axis) => {
    acc[axis.key] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node) * 4;

    for (const archetype of node.archetypes || []) {
      const weights = AXIS_ARCHETYPE_WEIGHTS[archetype];
      if (!weights) {
        continue;
      }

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

function getSkillLevels(selectedNodes) {
  const skills = SKILL_META.reduce((acc, skill) => {
    acc[skill.key] = 0;
    return acc;
  }, {});

  for (const node of selectedNodes) {
    const multiplier = getEffectiveMultiplier(node);
    const haystack = `${node.id} ${node.label}`.toLowerCase();

    for (const archetype of node.archetypes || []) {
      const weights = SKILL_ARCHETYPE_WEIGHTS[archetype];
      if (!weights) {
        continue;
      }

      for (const [skillKey, amount] of Object.entries(weights)) {
        skills[skillKey] += amount * multiplier;
      }
    }

    for (const rule of SKILL_RULES) {
      if (!rule.pattern.test(haystack)) {
        continue;
      }

      for (const [skillKey, amount] of Object.entries(rule.effects)) {
        skills[skillKey] += amount * multiplier;
      }
    }

    if (node.category === "Graduate School") {
      skills.research += 0.7 * multiplier;
    }

    if (node.category === "Academy") {
      skills.strategy += 0.35 * multiplier;
    }

    if (node.category === "Award") {
      skills.leadershipSkill += 0.2 * multiplier;
    }
  }

  for (const skill of SKILL_META) {
    skills[skill.key] = Math.round(skills[skill.key] * 10) / 10;
  }

  return skills;
}

function getMeters(stats, axes, selectedNodes) {
  const forcedCount = selectedNodes.filter((node) => node.forced).length;

  return {
    energy: clamp(Math.round(18 + stats.stamina * 1.05 + stats.resilience * 0.85), 0, 100),
    focusNow: clamp(Math.round(10 + stats.focus * 1.2 + stats.discipline * 1.0), 0, 100),
    socialBattery: clamp(
      Math.round(30 + stats.communication * 0.8 + stats.confidence * 0.45 + axes.social * 0.22),
      0,
      100
    ),
    stressLoad: clamp(
      Math.round(66 - stats.resilience * 0.75 - stats.confidence * 0.4 + forcedCount * 5 + Math.max(0, -axes.trust) * 0.16),
      0,
      100
    ),
    momentum: clamp(
      Math.round(10 + stats.curiosity * 1.0 + stats.discipline * 0.85 + stats.confidence * 0.7),
      0,
      100
    ),
    recovery: clamp(Math.round(8 + stats.stamina * 0.68 + stats.resilience * 1.12), 0, 100),
  };
}

function getTopEntries(metaList, values, limit = 4) {
  return [...metaList]
    .sort((a, b) => (values[b.key] || 0) - (values[a.key] || 0))
    .slice(0, limit);
}

function getTimingMetrics(selectedNodes) {
  let nativeGain = 0;
  let actualGain = 0;
  let lateLearned = 0;
  let forcedUnlocks = 0;

  for (const node of selectedNodes) {
    const baseValue = Object.values(node.effects || {}).reduce((sum, value) => sum + value, 0);
    nativeGain += baseValue * (AGE_MULTIPLIERS[node.ageBand] || 1);
    actualGain += baseValue * getEffectiveMultiplier(node);

    if (node.selectionMode !== "history") {
      lateLearned += 1;
    }

    if (node.forced) {
      forcedUnlocks += 1;
    }
  }

  return {
    lateLearned,
    forcedUnlocks,
    efficiency: nativeGain === 0 ? 100 : Math.round((actualGain / nativeGain) * 100),
  };
}

function getFoundationSuggestions(blockedNodes, selectedSet) {
  const counts = {};

  for (const node of blockedNodes) {
    for (const missingId of getMissingPrereqs(node, selectedSet)) {
      counts[missingId] = counts[missingId] || { count: 0, unlocks: [] };
      counts[missingId].count += 1;
      counts[missingId].unlocks.push(node.label);
    }
  }

  return Object.entries(counts)
    .map(([id, meta]) => ({
      node: nodeMap[id],
      count: meta.count,
      unlocks: meta.unlocks.slice(0, 4),
    }))
    .filter((item) => item.node)
    .sort((a, b) => b.count - a.count || a.node.label.localeCompare(b.node.label))
    .slice(0, 6);
}

function getDisplayClass(archetypeScores) {
  const dominant = Object.entries(archetypeScores)
    .sort((a, b) => b[1] - a[1])
    .filter(([, value]) => value > 0)
    .slice(0, 2);

  if (!dominant.length) {
    return {
      label: "Unshaped Origin",
      className: "class-default",
      badges: [],
    };
  }

  const primary = dominant[0][0];
  return {
    label: ARCHETYPE_META[primary].label,
    className: ARCHETYPE_META[primary].className,
    badges: dominant,
  };
}

function getCategoryMix(selectedNodes) {
  const counts = CATEGORIES.reduce((acc, category) => {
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

function buildProfileSummary(profile) {
  const selectedNodes = getSelectedDetails(profile);
  const stats = getCoreStats(selectedNodes);
  const skills = getSkillLevels(selectedNodes);
  const archetypeScores = getArchetypeScores(selectedNodes);
  const classMeta = getDisplayClass(archetypeScores);
  const totalPower =
    Object.values(stats).reduce((sum, value) => sum + value, 0) +
    Object.values(skills).reduce((sum, value) => sum + value, 0);

  return {
    profile,
    classMeta,
    level: Math.max(1, Math.floor(selectedNodes.length / 3) + 1),
    selectedCount: selectedNodes.length,
    totalPower: Math.round(totalPower),
  };
}

function clampMapCamera(camera) {
  const zoom = clamp(Number(camera?.zoom) || 1, 0.85, 3.4);
  const halfSize = MAP_CENTER / zoom;
  const cx = clamp(Number(camera?.cx) || MAP_CENTER, halfSize, 1200 - halfSize);
  const cy = clamp(Number(camera?.cy) || MAP_CENTER, halfSize, 1200 - halfSize);

  return { cx, cy, zoom };
}

function getPresetCamera(ageBand) {
  if (!ageBand) {
    return { cx: MAP_CENTER, cy: MAP_CENTER, zoom: 1 };
  }

  const presets = {
    "1-3": 2.35,
    "4-6": 2.05,
    "7-9": 1.75,
    "10-12": 1.5,
    "13-15": 1.34,
    "16-18": 1.2,
    "19-21": 1.08,
    "22-24": 1.0,
    "25-29": 0.95,
    "30-39": 0.92,
    "40-49": 0.9,
    "50+": 0.88,
  };

  return clampMapCamera({ cx: MAP_CENTER, cy: MAP_CENTER, zoom: presets[ageBand] || 1 });
}

function getViewBoxFromCamera(camera) {
  const safe = clampMapCamera(camera);
  const size = 1200 / safe.zoom;
  return {
    x: safe.cx - size / 2,
    y: safe.cy - size / 2,
    width: size,
    height: size,
  };
}

function applyMapCameraToDom() {
  if (!root) {
    return;
  }

  const svg = root.querySelector(".radial-map-svg");
  const mapWrap = root.querySelector(".radial-map-wrap");
  if (!svg || !mapWrap) {
    return;
  }

  const safe = clampMapCamera(state.mapCamera);
  const view = getViewBoxFromCamera(safe);
  svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.width} ${view.height}`);

  const rect = mapWrap.getBoundingClientRect();
  const nodeButtons = root.querySelectorAll("[data-map-node-button]");

  nodeButtons.forEach((button) => {
    const worldX = Number(button.getAttribute("data-world-x"));
    const worldY = Number(button.getAttribute("data-world-y"));
    const screenX = ((worldX - view.x) / view.width) * rect.width;
    const screenY = ((worldY - view.y) / view.height) * rect.height;

    button.style.left = `${screenX}px`;
    button.style.top = `${screenY}px`;
  });
}

function stopCameraAnimation() {
  if (cameraAnimationFrame) {
    cancelAnimationFrame(cameraAnimationFrame);
    cameraAnimationFrame = null;
  }
}

function setMapCamera(camera, options = {}) {
  const safe = clampMapCamera(camera);
  state.mapCamera = safe;
  state.mapCameraTarget = safe;
  applyMapCameraToDom();

  if (options.persist !== false) {
    saveState();
  }
}

function animateMapCameraTo(camera) {
  const target = clampMapCamera(camera);
  state.mapCameraTarget = target;
  stopCameraAnimation();

  const step = () => {
    const current = clampMapCamera(state.mapCamera);
    const next = {
      cx: current.cx + (target.cx - current.cx) * 0.18,
      cy: current.cy + (target.cy - current.cy) * 0.18,
      zoom: current.zoom + (target.zoom - current.zoom) * 0.18,
    };

    const done =
      Math.abs(target.cx - current.cx) < 0.5 &&
      Math.abs(target.cy - current.cy) < 0.5 &&
      Math.abs(target.zoom - current.zoom) < 0.003;

    state.mapCamera = done ? target : clampMapCamera(next);
    applyMapCameraToDom();

    if (done) {
      cameraAnimationFrame = null;
      saveState();
      return;
    }

    cameraAnimationFrame = requestAnimationFrame(step);
  };

  cameraAnimationFrame = requestAnimationFrame(step);
}

function inspectNode(nodeId) {
  if (!nodeMap[nodeId]) {
    return;
  }

  state.inspectedNodeId = nodeId;
  saveState();
  render();
}

function setMapFocus(ageBand) {
  state.mapFocusAgeBand = AGE_BANDS.includes(ageBand) ? ageBand : null;
  animateMapCameraTo(getPresetCamera(state.mapFocusAgeBand));
  saveState();
  render();
}

function hashString(input) {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function hashToUnit(seed) {
  return (seed % 100000) / 100000;
}

function getMapSector(node) {
  if (node.category === "Family") {
    return MAP_SECTORS.find((sector) => sector.key === "family");
  }

  if (["Scholar", "Major", "Graduate School"].includes(node.category)) {
    return MAP_SECTORS.find((sector) => sector.key === "school");
  }

  if (node.category === "Academy") {
    return MAP_SECTORS.find((sector) => sector.key === "academy");
  }

  if (node.category === "Award") {
    return MAP_SECTORS.find((sector) => sector.key === "award");
  }

  if (node.category === "Job Skill") {
    return MAP_SECTORS.find((sector) => sector.key === "job");
  }

  if (node.category === "Activity & Hobby") {
    if (node.archetypes?.includes("Mentor") || node.archetypes?.includes("Leader")) {
      return MAP_SECTORS.find((sector) => sector.key === "community");
    }

    if (node.archetypes?.includes("Performer") || node.archetypes?.includes("Builder")) {
      return MAP_SECTORS.find((sector) => sector.key === "creative");
    }

    return MAP_SECTORS.find((sector) => sector.key === "activity");
  }

  return MAP_SECTORS[0];
}

function getMapNodePosition(node) {
  const sector = getMapSector(node);
  const seed = hashString(node.id);
  const angleOffset = (hashToUnit(seed) - 0.5) * sector.spread;
  const radiusOffset = (hashToUnit(seed >>> 4) - 0.5) * 18;
  const angle = ((sector.angle + angleOffset) * Math.PI) / 180;
  const radius = MAP_BASE_RADIUS + ageIndex[node.ageBand] * MAP_RING_GAP + radiusOffset;

  return {
    sector,
    x: MAP_CENTER + Math.cos(angle) * radius,
    y: MAP_CENTER + Math.sin(angle) * radius,
    angle,
    radius,
  };
}

function getTrailingWindow(focusIndex, span) {
  const start = Math.max(0, focusIndex - span + 1);
  const end = Math.min(AGE_BANDS.length - 1, start + span - 1);
  return { start, end };
}

function getAutoFocusAgeIndex(camera) {
  const dx = camera.cx - MAP_CENTER;
  const dy = camera.cy - MAP_CENTER;
  const radius = Math.max(0, Math.hypot(dx, dy) - 10);
  const inferred = Math.round((radius - MAP_BASE_RADIUS) / MAP_RING_GAP);
  return clamp(inferred, 0, AGE_BANDS.length - 1);
}

function getMapDisplayState(camera) {
  const safe = clampMapCamera(camera);
  const zoom = safe.zoom;

  if (zoom < 1.12) {
    return {
      mode: "overview",
      focusIndex: null,
      focusAgeBand: null,
      visibleWindow: { start: 0, end: AGE_BANDS.length - 1 },
      labelWindow: { start: 0, end: AGE_BANDS.length - 1 },
    };
  }

  const focusIndex = getAutoFocusAgeIndex(safe);
  const focusAgeBand = AGE_BANDS[focusIndex];

  if (zoom < 1.45) {
    return {
      mode: "broad",
      focusIndex,
      focusAgeBand,
      visibleWindow: getTrailingWindow(focusIndex, 4),
      labelWindow: getTrailingWindow(focusIndex, 3),
    };
  }

  if (zoom < 1.95) {
    return {
      mode: "band",
      focusIndex,
      focusAgeBand,
      visibleWindow: getTrailingWindow(focusIndex, 3),
      labelWindow: getTrailingWindow(focusIndex, 2),
    };
  }

  return {
    mode: "detail",
    focusIndex,
    focusAgeBand,
    visibleWindow: getTrailingWindow(focusIndex, 2),
    labelWindow: { start: focusIndex, end: focusIndex },
  };
}

function shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId) {
  if (displayState.mode === "overview") {
    return true;
  }

  if (selectedSet.has(node.id) || node.id === inspectedNodeId) {
    return true;
  }

  const nodeAgeIndex = ageIndex[node.ageBand];
  return nodeAgeIndex >= displayState.visibleWindow.start && nodeAgeIndex <= displayState.visibleWindow.end;
}

function shouldShowMapLabel(node, displayState, selectedSet, inspectedNodeId) {
  if (!shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId)) {
    return false;
  }

  if (displayState.mode === "overview") {
    return selectedSet.has(node.id) || node.id === inspectedNodeId || ageIndex[node.ageBand] <= 2;
  }

  if (selectedSet.has(node.id) || node.id === inspectedNodeId) {
    return true;
  }

  const nodeAgeIndex = ageIndex[node.ageBand];
  return nodeAgeIndex >= displayState.labelWindow.start && nodeAgeIndex <= displayState.labelWindow.end;
}

function getMapNodeStatus(node, selectedMeta, selectedSet, inspectedNodeId) {
  const selected = Boolean(selectedMeta);
  const unlocked = selected || prereqsMet(node, selectedSet);
  const inspected = node.id === inspectedNodeId;

  return {
    selected,
    unlocked,
    inspected,
    forced: Boolean(selectedMeta?.forced),
    late: Boolean(selectedMeta?.mode === "catchup"),
  };
}

function truncateNodeTitle(label) {
  return label.length > 18 ? `${label.slice(0, 17)}…` : label;
}

function renderRadialMap(profile, selectedSet, inspectedNodeId, displayState) {
  const layoutById = Object.fromEntries(NODE_DATA.map((node) => [node.id, getMapNodePosition(node)]));
  const visibleNodes = NODE_DATA.filter((node) => shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId));
  const visibleSet = new Set(visibleNodes.map((node) => node.id));
  const outerRadius = MAP_BASE_RADIUS + (AGE_BANDS.length - 1) * MAP_RING_GAP + 48;

  const ringMarkup = AGE_BANDS.map((age, index) => {
    const radius = MAP_BASE_RADIUS + index * MAP_RING_GAP;
    const focused = index >= displayState.visibleWindow.start && index <= displayState.visibleWindow.end;
    return `
      <g>
        <circle class="map-ring ${focused ? "is-focus" : ""}" cx="${MAP_CENTER}" cy="${MAP_CENTER}" r="${radius}"></circle>
        ${
          displayState.mode === "overview" || focused
            ? `<text class="map-ring-label ${focused ? "is-focus" : ""}" x="${MAP_CENTER}" y="${MAP_CENTER - radius + 12}">${escapeHtml(age)}</text>`
            : ""
        }
      </g>
    `;
  }).join("");

  const sectorMarkup = MAP_SECTORS.map((sector) => {
    const angle = (sector.angle * Math.PI) / 180;
    const x = MAP_CENTER + Math.cos(angle) * (outerRadius + 34);
    const y = MAP_CENTER + Math.sin(angle) * (outerRadius + 34);
    return `<text class="map-sector-label" x="${x}" y="${y}">${escapeHtml(sector.label)}</text>`;
  }).join("");

  const lineMarkup = NODE_DATA.flatMap((node) => {
    if (!visibleSet.has(node.id) || !node.prereqs?.length) {
      return [];
    }

    return node.prereqs
      .filter((prereqId) => visibleSet.has(prereqId))
      .map((prereqId) => {
        const from = layoutById[prereqId];
        const to = layoutById[node.id];
        const active = selectedSet.has(prereqId) && selectedSet.has(node.id);
        const inspected = inspectedNodeId === node.id || inspectedNodeId === prereqId;

        return `
          <line
            class="map-line ${active ? "is-active" : inspected ? "is-inspected" : ""}"
            x1="${from.x}"
            y1="${from.y}"
            x2="${to.x}"
            y2="${to.y}"
          ></line>
        `;
      });
  }).join("");

  const nodeMarkup = NODE_DATA.map((node) => {
    const visible = shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId);
    if (!visible) {
      return "";
    }

    const layout = layoutById[node.id];
    const meta = profile.selectedEntries[node.id];
    const status = getMapNodeStatus(node, meta, selectedSet, inspectedNodeId);
    const labelVisible = shouldShowMapLabel(node, displayState, selectedSet, inspectedNodeId);
    const buttonClass = [
      "map-node-button",
      status.selected ? "is-selected" : status.unlocked ? "is-open" : "is-locked",
      status.forced ? "is-forced" : "",
      status.inspected ? "is-inspected" : "",
      labelVisible ? "" : "is-compact",
    ]
      .filter(Boolean)
      .join(" ");

    return `
      <button
        type="button"
        class="${buttonClass}"
        data-map-node-button
        data-node-id="${node.id}"
        data-world-x="${layout.x}"
        data-world-y="${layout.y}"
      >
        <span class="map-node-dot"></span>
        ${labelVisible ? `<span class="map-node-text">${escapeHtml(truncateNodeTitle(node.label))}</span>` : ""}
      </button>
    `;
  }).join("");

  return `
    <div class="radial-map-wrap">
      <svg class="radial-map-svg" viewBox="0 0 1200 1200" role="img" aria-label="Life world map">
        <defs>
          <radialGradient id="mapCoreGlow" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stop-color="rgba(106,215,255,0.18)"></stop>
            <stop offset="100%" stop-color="rgba(106,215,255,0)"></stop>
          </radialGradient>
        </defs>
        <circle class="map-origin-glow" cx="${MAP_CENTER}" cy="${MAP_CENTER}" r="96"></circle>
        ${ringMarkup}
        ${sectorMarkup}
        ${lineMarkup}
        <circle class="map-origin-core" cx="${MAP_CENTER}" cy="${MAP_CENTER}" r="56"></circle>
        <text class="map-origin-label" x="${MAP_CENTER}" y="${MAP_CENTER - 4}">ORIGIN</text>
        <text class="map-origin-sub" x="${MAP_CENTER}" y="${MAP_CENTER + 18}">Family Core</text>
      </svg>
      <div class="map-node-layer">${nodeMarkup}</div>
    </div>
  `;
}

function renderNodeInspector(inspectedNode, profile, selectedSet) {
  if (!inspectedNode) {
    return `
      <div class="inspector-card empty-state">
        Select a node title on the map first. Details stay here, and the node is only applied after you press the action button.
      </div>
    `;
  }

  const selectedMeta = profile.selectedEntries[inspectedNode.id];
  const selected = Boolean(selectedMeta);
  const unlocked = selected || prereqsMet(inspectedNode, selectedSet);
  const missing = getMissingPrereqs(inspectedNode, selectedSet);
  const forcedPreview = getForcedPenalty(
    inspectedNode,
    missing,
    getForcedAcquiredAgeBand(profile, inspectedNode)
  );

  return `
    <div class="inspector-card">
      <div class="inspector-top">
        <div>
          <div class="panel-kicker">Node Detail</div>
          <h3 class="inspector-title">${escapeHtml(inspectedNode.label)}</h3>
        </div>
        <div class="chip-row">
          <span class="chip ${selected ? selectedMeta?.forced ? "is-forced" : "is-accent" : unlocked ? "" : "is-catchup"}">
            ${
              selected
                ? selectedMeta?.forced
                  ? "Forced Active"
                  : selectedMeta?.mode === "catchup"
                    ? "Late Active"
                    : "Active"
                : unlocked
                  ? "Open"
                  : "Locked"
            }
          </span>
        </div>
      </div>
      <div class="chip-row" style="margin-top: 12px;">
        <span class="chip">${escapeHtml(inspectedNode.ageBand)}</span>
        <span class="chip">${escapeHtml(inspectedNode.category)}</span>
        ${(inspectedNode.archetypes || []).map((tag) => `<span class="chip is-accent">${escapeHtml(tag)}</span>`).join("")}
      </div>
      <p class="panel-copy" style="margin-top: 14px;">${escapeHtml(inspectedNode.description)}</p>
      <div class="inspector-section">
        <div class="field-label">Stat Effects</div>
        <div class="effect-row">
          ${Object.entries(inspectedNode.effects || {}).map(([key, amount]) => `<span class="effect-pill">+${amount} ${statMetaByKey[key]?.short || key}</span>`).join("")}
        </div>
      </div>
      <div class="inspector-section">
        <div class="field-label">Requirements</div>
        ${
          missing.length
            ? `<div class="missing-box">Missing ${inspectedNode.prereqMode === "any" ? "one of" : "all"}: ${missing
                .map((id) => nodeMap[id]?.label)
                .filter(Boolean)
                .map((label) => escapeHtml(label))
                .join(", ")}</div>`
            : `<div class="chip-row"><span class="chip is-accent">No missing roots</span></div>`
        }
      </div>
      ${
        selected && selectedMeta?.forced
          ? `<div class="missing-box is-forced">Forced unlock penalty active: -${Math.round((1 - selectedMeta.penalty) * 100)}% permanent gain.</div>`
          : !selected && !unlocked
            ? `<div class="missing-box">Force unlock is possible. Current penalty preview: -${Math.round((1 - forcedPreview) * 100)}%.</div>`
            : ""
      }
      <div class="inspector-actions">
        ${
          selected
            ? `<button type="button" class="danger-button" data-action="remove-node" data-target-node="${inspectedNode.id}">Remove Node</button>`
            : unlocked
              ? `<button type="button" class="force-button" data-action="apply-node" data-target-node="${inspectedNode.id}">Apply Node</button>`
              : `<button type="button" class="force-button" data-action="apply-node" data-target-node="${inspectedNode.id}">Force Unlock</button>`
        }
      </div>
    </div>
  `;
}

function formatAxisLabel(axis, value) {
  if (Math.abs(value) < 6) {
    return "Balanced";
  }

  return value >= 0 ? `${axis.right} +${value}` : `${axis.left} ${value}`;
}

function renderBarCard({ label, value, max = 100, meta = "", stress = false }) {
  const width = clamp((value / max) * 100, 0, 100);
  return `
    <div class="bar-card">
      <div class="bar-head">
        <span class="label">${label}</span>
        <span class="value">${Math.round(value)}</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill${stress ? " is-stress" : ""}" style="width:${width}%"></div>
      </div>
      ${meta ? `<div class="bar-meta">${meta}</div>` : ""}
    </div>
  `;
}

function renderAxisCard(axis, value) {
  const fillWidth = Math.abs(value) / 2;
  const left = value < 0 ? 50 - fillWidth : 50;

  return `
    <div class="axis-card">
      <div class="axis-head">
        <span class="axis-label">${axis.left} / ${axis.right}</span>
        <span class="axis-value">${formatAxisLabel(axis, value)}</span>
      </div>
      <div class="axis-track">
        <div class="axis-fill" style="left:${left}%; width:${fillWidth}%"></div>
      </div>
      <div class="axis-ends">
        <span>${axis.left}</span>
        <span>${axis.right}</span>
      </div>
    </div>
  `;
}

function renderSaveSlot(summary, active) {
  const classLabel = escapeHtml(summary.classMeta.label);
  const profileName = escapeHtml(summary.profile.name);
  return `
    <button type="button" class="slot-card ${active ? "is-active" : ""}" data-profile-id="${summary.profile.id}">
      <div class="slot-top">
        <span class="slot-name">${profileName}</span>
        <span class="slot-level">LV ${summary.level}</span>
      </div>
      <div class="slot-class">${classLabel}</div>
      <div class="slot-meta">
        <span>Nodes ${summary.selectedCount}</span>
        <span>Power ${summary.totalPower}</span>
      </div>
    </button>
  `;
}

function renderNodeCard(node, selectedMeta, selectedSet) {
  const selected = Boolean(selectedMeta);
  const unlocked = selected || prereqsMet(node, selectedSet);
  const missing = getMissingPrereqs(node, selectedSet);
  const statusLabel = selected
    ? selectedMeta.forced
      ? `Forced ${selectedMeta.acquiredAgeBand}`
      : selectedMeta.mode === "catchup"
        ? `Late ${selectedMeta.acquiredAgeBand}`
        : `Lived ${selectedMeta.acquiredAgeBand}`
    : unlocked
      ? "Open"
      : "Gate Locked";

  const stateClass = selected
    ? `is-selected${selectedMeta.forced ? " is-forced" : selectedMeta.mode === "catchup" ? " is-catchup" : ""}`
    : unlocked
      ? "is-available"
      : "is-locked";

  const shortEffects = Object.entries(node.effects || {})
    .slice(0, 4)
    .map(([key, amount]) => `<span class="effect-pill">+${amount} ${statMetaByKey[key]?.short || key}</span>`)
    .join("");

  return `
    <button class="node-card ${stateClass}" data-node-id="${node.id}" type="button">
      <div class="node-head">
        <div>
          <h4 class="node-title">${escapeHtml(node.label)}</h4>
          <div class="node-category">${escapeHtml(node.category)}</div>
        </div>
        <div class="node-state${selectedMeta?.forced ? " is-forced" : selectedMeta?.mode === "catchup" ? " is-catchup" : selected ? " is-native" : ""}">
          ${escapeHtml(statusLabel)}
        </div>
      </div>
      <div class="node-copy">${escapeHtml(node.description)}</div>
      <div class="tag-row">
        ${(node.archetypes || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
      </div>
      <div class="effect-row">${shortEffects}</div>
      ${
        selected && selectedMeta.forced
          ? `<div class="missing-box is-forced">Forced unlock penalty: -${Math.round((1 - selectedMeta.penalty) * 100)}% permanent gain.</div>`
          : ""
      }
      ${
        !selected && !unlocked && missing.length
          ? `<div class="missing-box">Missing ${node.prereqMode === "any" ? "one of" : "all"}: ${missing
              .map((id) => nodeMap[id]?.label)
              .filter(Boolean)
              .join(", ")}. Click to override with penalty.</div>`
          : ""
      }
    </button>
  `;
}

function renderRouteCard(node, kind, selectedSet) {
  const missing = getMissingPrereqs(node, selectedSet);
  return `
    <div class="route-card ${kind === "open" ? "is-open" : "is-locked"}">
      <h4>${escapeHtml(node.label)}</h4>
      <div class="route-meta">${escapeHtml(node.ageBand)} / ${escapeHtml(node.category)}</div>
      <div class="route-copy">
        ${
          kind === "open"
            ? escapeHtml(node.description)
            : `Missing ${node.prereqMode === "any" ? "one of" : "all of"}: ${missing
                .map((id) => nodeMap[id]?.label)
                .filter(Boolean)
                .map((label) => escapeHtml(label))
                .join(", ")}`
        }
      </div>
      <div class="chip-row" style="margin-top:12px;">
        ${(node.archetypes || []).map((tag) => `<span class="chip ${kind === "open" ? "is-accent" : "is-catchup"}">${escapeHtml(tag)}</span>`).join("")}
      </div>
    </div>
  `;
}

function renderPendingUnlock(pending) {
  if (!pending) {
    return "";
  }

  const node = nodeMap[pending.nodeId];
  if (!node) {
    return "";
  }

  return `
    <div class="overlay">
      <div class="unlock-modal">
        <div class="unlock-header">
          <div>
            <div class="panel-kicker">Gate Override</div>
            <h3>${escapeHtml(node.label)}</h3>
          </div>
          <button type="button" class="icon-button" data-action="cancel-force">X</button>
        </div>
        <p class="unlock-copy">
          This node is locked because its foundation path is incomplete. You can still learn it later, but the permanent stat gain will be reduced.
        </p>
        <div class="unlock-grid">
          <div class="unlock-card">
            <div class="unlock-label">Late-training age</div>
            <div class="unlock-value">${escapeHtml(pending.acquiredAgeBand)}</div>
          </div>
          <div class="unlock-card">
            <div class="unlock-label">Gain penalty</div>
            <div class="unlock-value">-${Math.round((1 - pending.penalty) * 100)}%</div>
          </div>
          <div class="unlock-card">
            <div class="unlock-label">Missing roots</div>
            <div class="unlock-value">${pending.missingIds.length}</div>
          </div>
        </div>
        <div class="unlock-list">
          Missing route pieces: ${pending.missingIds
            .map((id) => nodeMap[id]?.label)
            .filter(Boolean)
            .map((label) => escapeHtml(label))
            .join(", ")}
        </div>
        <div class="chip-row" style="margin-bottom:16px;">
          <span class="chip is-catchup">Use this for late pivots like learning coding in your 30s.</span>
          <span class="chip">You can still go back and rebuild the roots later.</span>
        </div>
        <div class="unlock-actions">
          <button type="button" class="ghost-button" data-action="cancel-force">Cancel</button>
          <button type="button" class="force-button" data-action="confirm-force">Force Unlock Node</button>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const profile = getActiveProfile();
  const selectedSet = new Set(Object.keys(profile.selectedEntries));
  const selectedNodes = getSelectedDetails(profile);
  const availableNodes = getAvailableNodes(selectedSet);
  const blockedNodes = getBlockedNodes(selectedSet);
  const stats = getCoreStats(selectedNodes);
  const axes = getAxisValues(selectedNodes);
  const skills = getSkillLevels(selectedNodes);
  const meters = getMeters(stats, axes, selectedNodes);
  const archetypeScores = getArchetypeScores(selectedNodes);
  const classMeta = getDisplayClass(archetypeScores);
  const timing = getTimingMetrics(selectedNodes);
  const topStats = getTopEntries(STAT_META, stats, 4);
  const topSkills = getTopEntries(SKILL_META, skills, 5);
  const categoryMix = getCategoryMix(selectedNodes);
  const foundations = getFoundationSuggestions(blockedNodes, selectedSet);
  const totalPower =
    Object.values(stats).reduce((sum, value) => sum + value, 0) +
    Object.values(skills).reduce((sum, value) => sum + value, 0);
  const level = Math.max(1, Math.floor(selectedNodes.length / 3) + 1);
  const saveSummaries = state.profiles.map((item) => buildProfileSummary(item));
  const mapDisplay = getMapDisplayState(state.mapCamera);
  const inspectedNode = nodeMap[state.inspectedNodeId] || null;

  root.innerHTML = `
    <main class="app-shell">
      <header class="masthead">
        <div class="title-block">
          <div class="eyebrow">Life Sim HUD</div>
          <h1 class="title">Build a real-life character like a game menu, then test both lived roots and late pivots.</h1>
          <p class="subtitle">
            Family roots start the tree. School before age 15 is merged into broad Scholar nodes. Academy gives stronger gains than casual hobbies.
            Awards hit identity hard. Locked nodes can still be opened later, but only with permanent penalties.
          </p>
        </div>
        <div class="title-side">
          <div class="hud-rank ${classMeta.className}">
            <span class="hud-rank-label">Current Class</span>
            <strong>${escapeHtml(classMeta.label)}</strong>
            <span>LV ${level} / ${selectedNodes.length} lived nodes</span>
          </div>
        </div>
      </header>

      <section class="hud-layout">
        <aside class="sidebar">
          <article class="panel panel-indigo save-panel">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <p class="panel-kicker">Save Bank</p>
                <h2 class="panel-title">Character Profiles</h2>
              </div>
              <span class="header-tag">${state.profiles.length} Slots</span>
            </div>
            <div class="panel-body">
              <div class="save-grid">
                ${saveSummaries.map((summary) => renderSaveSlot(summary, summary.profile.id === profile.id)).join("")}
              </div>
              <div class="rename-stack">
                <label class="field-label" for="profile-name">Active name</label>
                <input id="profile-name" class="hud-input" data-control="profile-name" maxlength="32" value="${escapeHtml(profile.name)}" />
              </div>
              <div class="chip-row">
                <span class="chip is-accent">Auto-saves inside each slot</span>
                <span class="chip">Switch slots to compare alternate lives</span>
              </div>
            </div>
          </article>

          <article class="panel panel-cyan">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <p class="panel-kicker">Command Deck</p>
                <h2 class="panel-title">Build Controls</h2>
              </div>
            </div>
            <div class="panel-body">
              <div class="mode-row">
                <button type="button" class="mode-toggle ${profile.acquisitionMode === "history" ? "is-active" : ""}" data-mode="history">
                  Record History
                </button>
                <button type="button" class="mode-toggle is-catchup ${profile.acquisitionMode === "catchup" ? "is-active" : ""}" data-mode="catchup">
                  Late Training
                </button>
              </div>
              <div class="rename-stack">
                <label class="field-label" for="catchup-age">Late-training age band</label>
                <select id="catchup-age" class="mode-select" data-control="catchup-age" aria-label="Late-training age band">
                  ${AGE_BANDS.map((age) => `<option value="${age}" ${profile.catchUpAgeBand === age ? "selected" : ""}>${age}</option>`).join("")}
                </select>
              </div>
              <div class="mode-note">
                ${
                  profile.acquisitionMode === "history"
                    ? "History mode records open nodes at their native age. Use this to reconstruct what really happened."
                    : `Late Training mode records open nodes at ${profile.catchUpAgeBand} when that is later than the native age band.`
                }
              </div>
              <div class="preset-grid">
                ${Object.keys(PRESETS).map((preset) => `<button type="button" class="preset-button" data-preset="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`).join("")}
              </div>
              <button type="button" class="danger-button full-width" data-action="reset-profile">Wipe Active Profile</button>
            </div>
          </article>

          <article class="panel panel-amber">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <p class="panel-kicker">Override Logic</p>
                <h2 class="panel-title">Penalty System</h2>
              </div>
            </div>
            <div class="panel-body">
              <ul class="notes-list">
                <li>Locked nodes are no longer dead ends. Click them to open a force-unlock panel.</li>
                <li>The later you learn and the more roots you skipped, the harder the permanent stat penalty.</li>
                <li>This makes "I ignored coding until 30, then pivoted" possible without pretending it happened the same way as childhood learning.</li>
                <li>Academy nodes are stronger than casual activities because they represent paid, structured, intentional training.</li>
              </ul>
            </div>
          </article>
        </aside>

        <div class="main-column">
          <article class="panel panel-blue hero-panel">
            <div class="hero-grid">
              <div class="hero-left ${classMeta.className}">
                <div class="portrait-frame">
                  <div class="portrait-core"></div>
                  <div class="level-badge"><span>LV</span><strong>${level}</strong></div>
                </div>
                <div class="hero-copy">
                  <div class="character-label">Character Class</div>
                  <h2 class="character-class">${escapeHtml(classMeta.label)}</h2>
                  <p class="character-blurb">
                    This profile is shaped by family, school, paid training, awards, and job-skill pivots rather than a one-shot personality quiz.
                  </p>
                  <div class="badge-row">
                    ${
                      classMeta.badges.length
                        ? classMeta.badges.map(([name, score]) => `<span class="status-badge is-accent">${escapeHtml(name)} ${score.toFixed(1)}</span>`).join("")
                        : `<span class="status-badge">Select roots to reveal the build.</span>`
                    }
                  </div>
                </div>
              </div>
              <div class="hero-right">
                <div class="hero-bars">
                  ${renderBarCard({ label: "Energy", value: meters.energy, meta: "Stamina and resilience drive physical uptime." })}
                  ${renderBarCard({ label: "Focus", value: meters.focusNow, meta: "Broad scholar nodes and discipline raise this fast." })}
                  ${renderBarCard({ label: "Social Battery", value: meters.socialBattery, meta: "Communication, confidence, and social axis." })}
                  ${renderBarCard({ label: "Stress Load", value: meters.stressLoad, meta: "Forced pivots add strain. Lower is better.", stress: true })}
                </div>
                <div class="metrics-grid">
                  <div class="metric-card"><dt>Total Power</dt><dd>${Math.round(totalPower)}</dd></div>
                  <div class="metric-card"><dt>Open Routes</dt><dd>${availableNodes.length}</dd></div>
                  <div class="metric-card"><dt>Timing Efficiency</dt><dd>${timing.efficiency}%</dd></div>
                  <div class="metric-card"><dt>Forced Unlocks</dt><dd>${timing.forcedUnlocks}</dd></div>
                </div>
              </div>
            </div>
            <div class="panel-body hero-footer">
              <div class="chip-row">
                ${topStats.map((stat) => `<span class="chip is-accent">${escapeHtml(stat.label)} ${Math.round(stats[stat.key])}</span>`).join("")}
              </div>
              <div class="chip-row">
                ${categoryMix.length ? categoryMix.map(([name, count]) => `<span class="chip">${escapeHtml(name)} ${count}</span>`).join("") : `<span class="chip">No category mix yet</span>`}
              </div>
            </div>
          </article>

          <section class="dashboard-grid">
            <article class="panel panel-cyan">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Layer 1</p>
                  <h2 class="panel-title">Core Attributes</h2>
                </div>
              </div>
              <div class="panel-body">
                <div class="stat-grid">
                  ${STAT_META.map((stat) => renderBarCard({ label: stat.label, value: stats[stat.key], max: 100, meta: `${stat.group} stat` })).join("")}
                </div>
              </div>
            </article>

            <article class="panel panel-violet">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Layer 2</p>
                  <h2 class="panel-title">Personality Axes</h2>
                </div>
              </div>
              <div class="panel-body">
                <div class="axis-stack">
                  ${AXIS_META.map((axis) => renderAxisCard(axis, axes[axis.key])).join("")}
                </div>
              </div>
            </article>

            <article class="panel panel-emerald">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Layer 3</p>
                  <h2 class="panel-title">Trainable Skills</h2>
                </div>
              </div>
              <div class="panel-body">
                <div class="skill-grid">
                  ${SKILL_META.map((skill) =>
                    renderBarCard({
                      label: skill.label,
                      value: skills[skill.key],
                      max: 30,
                      meta: "Built from archetype overlap and selected routes",
                    })
                  ).join("")}
                </div>
                <div class="chip-row" style="margin-top: 14px;">
                  ${topSkills.map((skill) => `<span class="chip is-accent">${escapeHtml(skill.label)} ${Math.round(skills[skill.key])}</span>`).join("")}
                </div>
              </div>
            </article>
          </section>

          <article class="panel panel-gold">
            <div class="panel-header">
              <div class="panel-title-wrap">
                <p class="panel-kicker">World Map</p>
                <h2 class="panel-title">Radial Life Map</h2>
              </div>
              <div class="legend">
                <span class="legend-chip is-accent">Blue = active route</span>
                <span class="legend-chip is-forced">Gold = forced pivot</span>
                <span class="legend-chip">Grey = inspect first, then apply</span>
              </div>
            </div>
            <div class="panel-body">
              <p class="panel-copy">
                Radius means age. The center is origin, outer rings are later life. Click a node title to inspect it.
                The node is only applied from the detail panel, so the map stays readable even when there are many routes.
              </p>
              <div class="map-toolbar">
                <div class="focus-chip-row">
                  <button type="button" class="focus-chip ${mapDisplay.mode === "overview" ? "is-active" : ""}" data-action="clear-map-focus">All Ages</button>
                  ${AGE_BANDS.map((age) => `<button type="button" class="focus-chip ${mapDisplay.focusAgeBand === age && mapDisplay.mode !== "overview" ? "is-active" : ""}" data-focus-age="${age}">${age}</button>`).join("")}
                </div>
                <div class="chip-row">
                  <span class="chip is-accent">Current focus: ${escapeHtml(mapDisplay.focusAgeBand || "overview")}</span>
                  <span class="chip">Zoom-based window: ${
                    mapDisplay.mode === "overview"
                      ? "all ages"
                      : `${AGE_BANDS[mapDisplay.visibleWindow.start]} to ${AGE_BANDS[mapDisplay.visibleWindow.end]}`
                  }</span>
                </div>
              </div>
              <div class="life-map-layout">
                <div class="radial-map-card">
                  ${renderRadialMap(profile, selectedSet, inspectedNode?.id || null, mapDisplay)}
                </div>
                ${renderNodeInspector(inspectedNode, profile, selectedSet)}
              </div>
            </div>
          </article>

          <section class="route-grid">
            <article class="panel panel-sky">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Open Routes</p>
                  <h2 class="panel-title">Next Possible Branches</h2>
                </div>
              </div>
              <div class="panel-body">
                ${
                  availableNodes.length
                    ? `<div class="route-list">${availableNodes.slice(0, 8).map((node) => renderRouteCard(node, "open", selectedSet)).join("")}</div>`
                    : `<div class="empty-state">No routes are open yet. Start from Family, Activity & Hobby, or early Scholar nodes.</div>`
                }
              </div>
            </article>

            <article class="panel panel-rose">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Missing Routes</p>
                  <h2 class="panel-title">Foundation Gaps</h2>
                </div>
              </div>
              <div class="panel-body">
                ${
                  foundations.length
                    ? `<div class="foundation-list">${foundations
                        .map(
                          (item) => `
                            <div class="foundation-card">
                              <h4>${escapeHtml(item.node.label)}</h4>
                              <div class="route-meta">${escapeHtml(item.node.ageBand)} / ${escapeHtml(item.node.category)}</div>
                              <div class="foundation-copy">${escapeHtml(item.node.description)}</div>
                              <div class="foundation-unlocks">Unlocks ${item.count} blocked routes. Examples: ${item.unlocks.map((entry) => escapeHtml(entry)).join(", ")}</div>
                            </div>
                          `
                        )
                        .join("")}</div>`
                    : `<div class="empty-state">No major bottleneck roots detected in this profile.</div>`
                }
              </div>
            </article>
          </section>

          <section class="sub-panels">
            <article class="panel panel-teal">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Design Read</p>
                  <h2 class="panel-title">Why This Model Works</h2>
                </div>
              </div>
              <div class="panel-body">
                <ul class="notes-list">
                  <li>Activity & Hobby are merged because the difference was not meaningful enough to justify a separate row.</li>
                  <li>Scholar before age 15 is bundled because most people do not choose detailed subject paths that early.</li>
                  <li>Academy gets larger stat gains because paid structured repetition usually compounds faster than casual exposure.</li>
                  <li>Awards matter because external recognition often changes self-concept, dream direction, and commitment.</li>
                </ul>
              </div>
            </article>

            <article class="panel panel-amber">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Penalty Read</p>
                  <h2 class="panel-title">Late Pivot Logic</h2>
                </div>
              </div>
              <div class="panel-body">
                <ul class="notes-list">
                  <li>A locked node can still be learned later because real people can pivot at 30, 40, or later.</li>
                  <li>The penalty preserves realism by separating access from developmental efficiency.</li>
                  <li>This system rewards early roots without falsely saying late learning is impossible.</li>
                  <li>Forced unlocks raise route access but usually lower timing efficiency and stress resilience.</li>
                </ul>
              </div>
            </article>

            <article class="panel panel-slate">
              <div class="panel-header">
                <div class="panel-title-wrap">
                  <p class="panel-kicker">Current Profile</p>
                  <h2 class="panel-title">Build Summary</h2>
                </div>
              </div>
              <div class="panel-body">
                <div class="chip-row">
                  <span class="chip is-accent">On-time ${selectedNodes.length - timing.lateLearned}</span>
                  <span class="chip is-catchup">Late ${timing.lateLearned - timing.forcedUnlocks}</span>
                  <span class="chip is-forced">Forced ${timing.forcedUnlocks}</span>
                </div>
                <div class="chip-row" style="margin-top:12px;">
                  <span class="chip">Scholar nodes hit broad stats hardest</span>
                  <span class="chip">Academy is stronger than hobby</span>
                  <span class="chip">Awards reshape confidence fastest</span>
                </div>
              </div>
            </article>
          </section>
        </div>
      </section>
      ${renderPendingUnlock(state.pendingUnlock)}
    </main>
  `;

  applyMapCameraToDom();
  bindMapNodeButtons();

  if (mapInteraction.active) {
    root.querySelector(".radial-map-card")?.classList.add("is-dragging");
  }
}

function bindMapNodeButtons() {
  if (!root) {
    return;
  }

  const nodeButtons = root.querySelectorAll("[data-map-node-button]");
  nodeButtons.forEach((button) => {
    button.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      inspectNode(button.dataset.nodeId);
    };

    button.onpointerdown = (event) => {
      event.stopPropagation();
    };
  });
}

function handleClick(event) {
  if (mapInteraction.suppressClick) {
    mapInteraction.suppressClick = false;
    return;
  }

  const mapNodeButton = event.target.closest("[data-map-node-button]");
  if (mapNodeButton) {
    inspectNode(mapNodeButton.dataset.nodeId);
    return;
  }

  const profileButton = event.target.closest("[data-profile-id]");
  if (profileButton) {
    switchProfile(profileButton.dataset.profileId);
    return;
  }

  const modeButton = event.target.closest("[data-mode]");
  if (modeButton) {
    updateActiveProfile((profile) => {
      profile.acquisitionMode = modeButton.dataset.mode === "catchup" ? "catchup" : "history";
      return profile;
    });
    return;
  }

  const presetButton = event.target.closest("[data-preset]");
  if (presetButton) {
    applyPreset(presetButton.dataset.preset);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    if (actionButton.dataset.action === "reset-profile") {
      resetActiveProfile();
      return;
    }

    if (actionButton.dataset.action === "apply-node") {
      applyNode(actionButton.dataset.targetNode);
      return;
    }

    if (actionButton.dataset.action === "remove-node") {
      removeNode(actionButton.dataset.targetNode);
      return;
    }

    if (actionButton.dataset.action === "clear-map-focus") {
      setMapFocus(null);
      return;
    }

    if (actionButton.dataset.action === "confirm-force") {
      confirmPendingUnlock();
      return;
    }

    if (actionButton.dataset.action === "cancel-force") {
      cancelPendingUnlock();
    }
  }

  const focusButton = event.target.closest("[data-focus-age]");
  if (focusButton) {
    setMapFocus(focusButton.dataset.focusAge);
    return;
  }

  const nodeButton = event.target.closest("[data-node-id]");
  if (nodeButton) {
    inspectNode(nodeButton.dataset.nodeId);
  }
}

function handleChange(event) {
  const control = event.target;

  if (control.matches("[data-control='catchup-age']")) {
    updateActiveProfile((profile) => {
      profile.catchUpAgeBand = AGE_BANDS.includes(control.value) ? control.value : "30-39";
      return profile;
    });
    return;
  }

  if (control.matches("[data-control='profile-name']")) {
    updateActiveProfile((profile) => {
      profile.name = String(control.value || profile.name).trim().slice(0, 32) || profile.name;
      return profile;
    });
  }
}

function handlePointerDown(event) {
  const mapCard = event.target.closest(".radial-map-card");
  if (!mapCard) {
    return;
  }

  if (event.target.closest("[data-map-node-button]")) {
    return;
  }

  stopCameraAnimation();
  mapInteraction.active = true;
  mapInteraction.pointerId = event.pointerId;
  mapInteraction.startClientX = event.clientX;
  mapInteraction.startClientY = event.clientY;
  mapInteraction.startCx = state.mapCamera.cx;
  mapInteraction.startCy = state.mapCamera.cy;
  mapInteraction.moved = false;
  mapInteraction.captureElement = mapCard;
  mapCard.setPointerCapture?.(event.pointerId);
  mapCard.classList.add("is-dragging");
}

function handlePointerMove(event) {
  if (!mapInteraction.active || event.pointerId !== mapInteraction.pointerId) {
    return;
  }

  const svg = root?.querySelector(".radial-map-svg");
  const mapCard = root?.querySelector(".radial-map-card");
  if (!svg || !mapCard) {
    return;
  }

  const rect = svg.getBoundingClientRect();
  const view = getViewBoxFromCamera(state.mapCamera);
  const unitsPerPixel = view.width / rect.width;
  const dx = (event.clientX - mapInteraction.startClientX) * unitsPerPixel;
  const dy = (event.clientY - mapInteraction.startClientY) * unitsPerPixel;

  const nextCamera = clampMapCamera({
    cx: mapInteraction.startCx - dx,
    cy: mapInteraction.startCy - dy,
    zoom: state.mapCamera.zoom,
  });

  if (Math.abs(event.clientX - mapInteraction.startClientX) > 4 || Math.abs(event.clientY - mapInteraction.startClientY) > 4) {
    mapInteraction.moved = true;
  }

  state.mapCamera = nextCamera;
  state.mapCameraTarget = nextCamera;
  applyMapCameraToDom();
}

function handlePointerUp(event) {
  if (!mapInteraction.active || event.pointerId !== mapInteraction.pointerId) {
    return;
  }

  mapInteraction.active = false;
  mapInteraction.captureElement?.releasePointerCapture?.(event.pointerId);
  mapInteraction.captureElement = null;
  mapInteraction.pointerId = null;
  root?.querySelector(".radial-map-card")?.classList.remove("is-dragging");

  if (mapInteraction.moved) {
    mapInteraction.suppressClick = true;
    saveState();
  }
}

function handleWheel(event) {
  const mapCard = event.target.closest(".radial-map-card");
  if (!mapCard) {
    return;
  }

  event.preventDefault();
  stopCameraAnimation();

  const svg = root?.querySelector(".radial-map-svg");
  if (!svg) {
    return;
  }

  const rect = svg.getBoundingClientRect();
  const current = clampMapCamera(state.mapCamera);
  const view = getViewBoxFromCamera(current);
  const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  const worldX = view.x + view.width * px;
  const worldY = view.y + view.height * py;
  const zoomFactor = Math.exp(-event.deltaY * 0.0015);
  const nextZoom = clamp(current.zoom * zoomFactor, 0.85, 3.4);
  const nextViewWidth = 1200 / nextZoom;
  const nextViewHeight = nextViewWidth;
  const nextCamera = clampMapCamera({
    cx: worldX + (0.5 - px) * nextViewWidth,
    cy: worldY + (0.5 - py) * nextViewHeight,
    zoom: nextZoom,
  });

  state.mapCamera = nextCamera;
  state.mapCameraTarget = nextCamera;
  applyMapCameraToDom();
  saveState();
}

if (root) {
  root.addEventListener("click", handleClick);
  root.addEventListener("change", handleChange);
  root.addEventListener("pointerdown", handlePointerDown);
  root.addEventListener("wheel", handleWheel, { passive: false });
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerUp);
  render();
}
