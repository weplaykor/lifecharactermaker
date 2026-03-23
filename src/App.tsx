import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  AGE_BANDS,
  AGE_MULTIPLIERS,
  ARCHETYPE_META,
  AXIS_META,
  CATEGORIES,
  MAP_BASE_RADIUS,
  MAP_CENTER,
  MAP_RING_GAP,
  MAP_SECTORS,
  NODE_DATA,
  PRESETS,
  SKILL_META,
  STAT_META,
  ageIndex,
  buildProfileSummary,
  clamp,
  clampMapCamera,
  cloneState,
  createProfile,
  formatAxisLabel,
  getActiveProfile,
  getArchetypeScores,
  getAxisValues,
  getAvailableNodes,
  getBlockedNodes,
  getCategoryMix,
  getCoreStats,
  getDisplayClass,
  getEffectiveMultiplier,
  getForcedAcquiredAgeBand,
  getForcedPenalty,
  getFoundationSuggestions,
  getMapButtonStyle,
  getMapDisplayState,
  getMapNodePosition,
  getMapNodeStatus,
  getMeters,
  getMissingPrereqs,
  getNormalAcquiredAgeBand,
  getPresetCamera,
  getSelectedDetails,
  getSkillLevels,
  getTimingMetrics,
  getTopEntries,
  getViewBoxFromCamera,
  loadState,
  nodeMap,
  prereqsMet,
  PROFILE_IDS,
  pruneInvalidSelections,
  saveState,
  shouldShowMapLabel,
  shouldShowMapNode,
  statMetaByKey,
  STORAGE_KEY,
  truncateNodeTitle,
  type AppState,
  type MapCamera,
  type NodeDefinition,
  type PendingUnlock,
  type Profile,
  type SelectedNode,
} from "./lib/game";

function BarCard({ label, value, max = 100, meta = "", stress = false }: { label: string; value: number; max?: number; meta?: string; stress?: boolean }) {
  const width = clamp((value / max) * 100, 0, 100);
  return (
    <div className="bar-card">
      <div className="bar-head">
        <span className="label">{label}</span>
        <span className="value">{Math.round(value)}</span>
      </div>
      <div className="bar-track">
        <div className={`bar-fill${stress ? " is-stress" : ""}`} style={{ width: `${width}%` }} />
      </div>
      {meta ? <div className="bar-meta">{meta}</div> : null}
    </div>
  );
}

function AxisCard({ axis, value }: { axis: (typeof AXIS_META)[number]; value: number }) {
  const fillWidth = Math.abs(value) / 2;
  const left = value < 0 ? 50 - fillWidth : 50;
  return (
    <div className="axis-card">
      <div className="axis-head">
        <span className="axis-label">
          {axis.left} / {axis.right}
        </span>
        <span className="axis-value">{formatAxisLabel(axis, value)}</span>
      </div>
      <div className="axis-track">
        <div className="axis-fill" style={{ left: `${left}%`, width: `${fillWidth}%` }} />
      </div>
      <div className="axis-ends">
        <span>{axis.left}</span>
        <span>{axis.right}</span>
      </div>
    </div>
  );
}

function SaveSlot({ summary, active, onSelect }: { summary: ReturnType<typeof buildProfileSummary>; active: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={`slot-card ${active ? "is-active" : ""}`} onClick={onSelect}>
      <div className="slot-top">
        <span className="slot-name">{summary.profile.name}</span>
        <span className="slot-level">LV {summary.level}</span>
      </div>
      <div className="slot-class">{summary.classMeta.label}</div>
      <div className="slot-meta">
        <span>Nodes {summary.selectedCount}</span>
        <span>Power {summary.totalPower}</span>
      </div>
    </button>
  );
}

function PendingUnlockModal({
  pending,
  onCancel,
  onConfirm,
}: {
  pending: PendingUnlock;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const node = nodeMap[pending.nodeId];
  if (!node) return null;

  return (
    <div className="overlay">
      <div className="unlock-modal">
        <div className="unlock-header">
          <div>
            <div className="panel-kicker">Gate Override</div>
            <h3>{node.label}</h3>
          </div>
          <button type="button" className="icon-button" onClick={onCancel}>
            X
          </button>
        </div>
        <p className="unlock-copy">
          This node is locked because its foundation path is incomplete. You can still learn it later, but the permanent stat gain will be reduced.
        </p>
        <div className="unlock-grid">
          <div className="unlock-card">
            <div className="unlock-label">Late-training age</div>
            <div className="unlock-value">{pending.acquiredAgeBand}</div>
          </div>
          <div className="unlock-card">
            <div className="unlock-label">Gain penalty</div>
            <div className="unlock-value">-{Math.round((1 - pending.penalty) * 100)}%</div>
          </div>
          <div className="unlock-card">
            <div className="unlock-label">Missing roots</div>
            <div className="unlock-value">{pending.missingIds.length}</div>
          </div>
        </div>
        <div className="unlock-list">Missing route pieces: {pending.missingIds.map((id) => nodeMap[id]?.label).filter(Boolean).join(", ")}</div>
        <div className="chip-row" style={{ marginBottom: 16 }}>
          <span className="chip is-catchup">Use this for late pivots like learning coding in your 30s.</span>
          <span className="chip">You can still go back and rebuild the roots later.</span>
        </div>
        <div className="unlock-actions">
          <button type="button" className="ghost-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="force-button" onClick={onConfirm}>
            Force Unlock Node
          </button>
        </div>
      </div>
    </div>
  );
}

function RadialMap({
  profile,
  selectedSet,
  inspectedNodeId,
  camera,
  onCameraChange,
  onInspectNode,
}: {
  profile: Profile;
  selectedSet: Set<string>;
  inspectedNodeId: string | null;
  camera: MapCamera;
  onCameraChange: (camera: MapCamera) => void;
  onInspectNode: (nodeId: string) => void;
}) {
  const displayState = useMemo(() => getMapDisplayState(camera), [camera]);
  const [isDragging, setIsDragging] = useState(false);
  const interactionRef = useRef<{
    active: boolean;
    pointerId: number | null;
    dragged: boolean;
    startClientX: number;
    startClientY: number;
    startCx: number;
    startCy: number;
  }>({
    active: false,
    pointerId: null,
    dragged: false,
    startClientX: 0,
    startClientY: 0,
    startCx: MAP_CENTER,
    startCy: MAP_CENTER,
  });

  const visibleNodes = useMemo(
    () => NODE_DATA.filter((node) => shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId)),
    [displayState, inspectedNodeId, selectedSet]
  );

  const layoutById = useMemo(
    () => Object.fromEntries(NODE_DATA.map((node) => [node.id, getMapNodePosition(node)])),
    []
  );

  const visibleSet = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const outerRadius = MAP_BASE_RADIUS + (AGE_BANDS.length - 1) * MAP_RING_GAP + 48;
  const view = getViewBoxFromCamera(camera);

  return (
    <div
      className="radial-map-wrap"
      onWheel={(event) => {
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
        const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);
        const worldX = view.x + view.width * px;
        const worldY = view.y + view.height * py;
        const zoomFactor = Math.exp(-event.deltaY * 0.0015);
        const nextZoom = clamp(camera.zoom * zoomFactor, 0.85, 3.4);
        const nextViewWidth = 1200 / nextZoom;
        const nextCamera = clampMapCamera({
          cx: worldX + (0.5 - px) * nextViewWidth,
          cy: worldY + (0.5 - py) * nextViewWidth,
          zoom: nextZoom,
        });
        onCameraChange(nextCamera);
      }}
    >
      <svg className="radial-map-svg" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="img" aria-label="Life world map">
        <circle className="map-origin-glow" cx={MAP_CENTER} cy={MAP_CENTER} r={96} />
        {AGE_BANDS.map((age, index) => {
          const radius = MAP_BASE_RADIUS + index * MAP_RING_GAP;
          const focused = index >= displayState.visibleWindow.start && index <= displayState.visibleWindow.end;
          return (
            <g key={age}>
              <circle className={`map-ring ${focused ? "is-focus" : ""}`} cx={MAP_CENTER} cy={MAP_CENTER} r={radius} />
              {displayState.mode === "overview" || focused ? (
                <text className={`map-ring-label ${focused ? "is-focus" : ""}`} x={MAP_CENTER} y={MAP_CENTER - radius + 12}>
                  {age}
                </text>
              ) : null}
            </g>
          );
        })}
        {MAP_SECTORS.map((sector) => {
          const angle = (sector.angle * Math.PI) / 180;
          const x = MAP_CENTER + Math.cos(angle) * (outerRadius + 34);
          const y = MAP_CENTER + Math.sin(angle) * (outerRadius + 34);
          return (
            <text key={sector.key} className="map-sector-label" x={x} y={y}>
              {sector.label}
            </text>
          );
        })}
        {NODE_DATA.flatMap((node) => {
          if (!visibleSet.has(node.id) || !node.prereqs?.length) return [];
          return node.prereqs
            .filter((prereqId) => visibleSet.has(prereqId))
            .map((prereqId) => {
              const from = layoutById[prereqId];
              const to = layoutById[node.id];
              const active = selectedSet.has(prereqId) && selectedSet.has(node.id);
              const inspected = inspectedNodeId === node.id || inspectedNodeId === prereqId;
              return (
                <line
                  key={`${prereqId}-${node.id}`}
                  className={`map-line ${active ? "is-active" : inspected ? "is-inspected" : ""}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                />
              );
            });
        })}
        <circle className="map-origin-core" cx={MAP_CENTER} cy={MAP_CENTER} r={56} />
        <text className="map-origin-label" x={MAP_CENTER} y={MAP_CENTER - 4}>
          ORIGIN
        </text>
        <text className="map-origin-sub" x={MAP_CENTER} y={MAP_CENTER + 18}>
          Family Core
        </text>
      </svg>

      <div
        className={`map-pan-surface ${isDragging ? "is-dragging" : ""}`}
        onPointerDown={(event) => {
          const currentTarget = event.currentTarget;
          currentTarget.setPointerCapture(event.pointerId);
          interactionRef.current = {
            active: true,
            pointerId: event.pointerId,
            dragged: false,
            startClientX: event.clientX,
            startClientY: event.clientY,
            startCx: camera.cx,
            startCy: camera.cy,
          };
          setIsDragging(false);
        }}
        onPointerMove={(event) => {
          const interaction = interactionRef.current;
          if (!interaction.active || interaction.pointerId !== event.pointerId) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const moved = Math.hypot(event.clientX - interaction.startClientX, event.clientY - interaction.startClientY);
          if (moved > 3 && !interaction.dragged) {
            interaction.dragged = true;
            setIsDragging(true);
          }
          const unitsPerPixel = view.width / rect.width;
          const dx = (event.clientX - interaction.startClientX) * unitsPerPixel;
          const dy = (event.clientY - interaction.startClientY) * unitsPerPixel;
          onCameraChange(
            clampMapCamera({
              cx: interaction.startCx - dx,
              cy: interaction.startCy - dy,
              zoom: camera.zoom,
            })
          );
        }}
        onPointerUp={(event) => {
          if (interactionRef.current.pointerId !== event.pointerId) return;
          interactionRef.current.active = false;
          interactionRef.current.pointerId = null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          setIsDragging(false);
        }}
        onPointerCancel={(event) => {
          if (interactionRef.current.pointerId !== event.pointerId) return;
          interactionRef.current.active = false;
          interactionRef.current.pointerId = null;
          setIsDragging(false);
        }}
      />

      {visibleNodes.map((node) => {
        const layout = layoutById[node.id];
        const meta = profile.selectedEntries[node.id];
        const status = getMapNodeStatus(node, meta, selectedSet, inspectedNodeId);
        const labelVisible = shouldShowMapLabel(node, displayState, selectedSet, inspectedNodeId);
        return (
          <button
            key={node.id}
            type="button"
            className={[
              "map-node-button",
              status.selected ? "is-selected" : status.unlocked ? "is-open" : "is-locked",
              status.forced ? "is-forced" : "",
              status.inspected ? "is-inspected" : "",
              labelVisible ? "" : "is-compact",
            ]
              .filter(Boolean)
              .join(" ")}
            style={getMapButtonStyle(layout.x, layout.y, camera)}
            onClick={() => onInspectNode(node.id)}
          >
            <span className="map-node-dot" />
            {labelVisible ? <span className="map-node-text">{truncateNodeTitle(node.label)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function NodeInspector({
  inspectedNode,
  profile,
  selectedSet,
  onApply,
  onRemove,
}: {
  inspectedNode: NodeDefinition | null;
  profile: Profile;
  selectedSet: Set<string>;
  onApply: (nodeId: string) => void;
  onRemove: (nodeId: string) => void;
}) {
  if (!inspectedNode) {
    return <div className="inspector-card empty-state">Select a node title on the map first. Details stay here, and the node is only applied after you press the action button.</div>;
  }

  const selectedMeta = profile.selectedEntries[inspectedNode.id];
  const selected = Boolean(selectedMeta);
  const unlocked = selected || prereqsMet(inspectedNode, selectedSet);
  const missing = getMissingPrereqs(inspectedNode, selectedSet);
  const forcedPreview = getForcedPenalty(inspectedNode, missing, getForcedAcquiredAgeBand(profile, inspectedNode));

  return (
    <div className="inspector-card">
      <div className="inspector-top">
        <div>
          <div className="panel-kicker">Node Detail</div>
          <h3 className="inspector-title">{inspectedNode.label}</h3>
        </div>
        <div className="chip-row">
          <span className={`chip ${selected ? (selectedMeta?.forced ? "is-forced" : "is-accent") : unlocked ? "" : "is-catchup"}`}>
            {selected ? (selectedMeta?.forced ? "Forced Active" : selectedMeta?.mode === "catchup" ? "Late Active" : "Active") : unlocked ? "Open" : "Locked"}
          </span>
        </div>
      </div>
      <div className="chip-row" style={{ marginTop: 12 }}>
        <span className="chip">{inspectedNode.ageBand}</span>
        <span className="chip">{inspectedNode.category}</span>
        {(inspectedNode.archetypes || []).map((tag) => (
          <span key={tag} className="chip is-accent">
            {tag}
          </span>
        ))}
      </div>
      <p className="panel-copy" style={{ marginTop: 14 }}>
        {inspectedNode.description}
      </p>
      <div className="inspector-section">
        <div className="field-label">Stat Effects</div>
        <div className="effect-row">
          {Object.entries(inspectedNode.effects || {}).map(([key, amount]) => (
            <span key={key} className="effect-pill">
              +{amount} {statMetaByKey[key]?.short || key}
            </span>
          ))}
        </div>
      </div>
      <div className="inspector-section">
        <div className="field-label">Requirements</div>
        {missing.length ? (
          <div className="missing-box">
            Missing {inspectedNode.prereqMode === "any" ? "one of" : "all"}: {missing.map((id) => nodeMap[id]?.label).filter(Boolean).join(", ")}
          </div>
        ) : (
          <div className="chip-row">
            <span className="chip is-accent">No missing roots</span>
          </div>
        )}
      </div>
      {selected && selectedMeta?.forced ? (
        <div className="missing-box is-forced">Forced unlock penalty active: -{Math.round((1 - selectedMeta.penalty) * 100)}% permanent gain.</div>
      ) : !selected && !unlocked ? (
        <div className="missing-box">Force unlock is possible. Current penalty preview: -{Math.round((1 - forcedPreview) * 100)}%.</div>
      ) : null}
      <div className="inspector-actions">
        {selected ? (
          <button type="button" className="danger-button" onClick={() => onRemove(inspectedNode.id)}>
            Remove Node
          </button>
        ) : (
          <button type="button" className="force-button" onClick={() => onApply(inspectedNode.id)}>
            {unlocked ? "Apply Node" : "Force Unlock"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    saveState(state);
  }, [state]);

  const profile = getActiveProfile(state);
  const selectedSet = useMemo(() => new Set(Object.keys(profile.selectedEntries)), [profile.selectedEntries]);
  const selectedNodes = useMemo(() => getSelectedDetails(profile), [profile]);
  const availableNodes = useMemo(() => getAvailableNodes(selectedSet), [selectedSet]);
  const blockedNodes = useMemo(() => getBlockedNodes(selectedSet), [selectedSet]);
  const stats = useMemo(() => getCoreStats(selectedNodes), [selectedNodes]);
  const axes = useMemo(() => getAxisValues(selectedNodes), [selectedNodes]);
  const skills = useMemo(() => getSkillLevels(selectedNodes), [selectedNodes]);
  const meters = useMemo(() => getMeters(stats, axes, selectedNodes), [axes, selectedNodes, stats]);
  const archetypeScores = useMemo(() => getArchetypeScores(selectedNodes), [selectedNodes]);
  const classMeta = useMemo(() => getDisplayClass(archetypeScores), [archetypeScores]);
  const timing = useMemo(() => getTimingMetrics(selectedNodes), [selectedNodes]);
  const topStats = useMemo(() => getTopEntries(STAT_META, stats, 4), [stats]);
  const topSkills = useMemo(() => getTopEntries(SKILL_META, skills, 5), [skills]);
  const categoryMix = useMemo(() => getCategoryMix(selectedNodes), [selectedNodes]);
  const foundations = useMemo(() => getFoundationSuggestions(blockedNodes, selectedSet), [blockedNodes, selectedSet]);
  const saveSummaries = useMemo(() => state.profiles.map((item) => buildProfileSummary(item)), [state.profiles]);
  const mapDisplay = useMemo(() => getMapDisplayState(state.mapCamera), [state.mapCamera]);
  const inspectedNode = state.inspectedNodeId ? nodeMap[state.inspectedNodeId] || null : null;
  const totalPower =
    Object.values(stats).reduce((sum, value) => sum + value, 0) + Object.values(skills).reduce((sum, value) => sum + value, 0);
  const level = Math.max(1, Math.floor(selectedNodes.length / 3) + 1);

  function updateActiveProfile(mutator: (profile: Profile) => Profile) {
    setState((current) => {
      const activeProfile = getActiveProfile(current);
      const nextProfile = mutator(cloneState(activeProfile));
      return {
        ...current,
        profiles: current.profiles.map((entry) => (entry.id === nextProfile.id ? nextProfile : entry)),
      };
    });
  }

  function inspectNode(nodeId: string) {
    setState((current) => ({ ...current, inspectedNodeId: nodeMap[nodeId] ? nodeId : null }));
  }

  function switchProfile(profileId: string) {
    setState((current) => ({ ...current, activeProfileId: profileId, pendingUnlock: null, inspectedNodeId: null }));
  }

  function resetActiveProfile() {
    setState((current) => ({
      ...current,
      inspectedNodeId: null,
      profiles: current.profiles.map((entry, index) =>
        entry.id === current.activeProfileId ? createProfile(index + 1) : entry
      ),
    }));
  }

  function applyPreset(name: keyof typeof PRESETS) {
    updateActiveProfile((draft) => {
      const selectedEntries: Profile["selectedEntries"] = {};
      for (const id of PRESETS[name] || []) {
        const node = nodeMap[id];
        if (!node) continue;
        selectedEntries[id] = { acquiredAgeBand: node.ageBand, penalty: 1, forced: false, mode: "history" };
      }
      draft.selectedEntries = pruneInvalidSelections(selectedEntries);
      return draft;
    });
  }

  function removeNode(nodeId: string) {
    updateActiveProfile((draft) => {
      const next = { ...draft.selectedEntries };
      delete next[nodeId];
      draft.selectedEntries = pruneInvalidSelections(next);
      return draft;
    });
    setState((current) => ({ ...current, inspectedNodeId: current.inspectedNodeId === nodeId ? null : current.inspectedNodeId }));
  }

  function openForcedUnlock(node: NodeDefinition) {
    const missingIds = getMissingPrereqs(node, selectedSet);
    const acquiredAgeBand = getForcedAcquiredAgeBand(profile, node);
    const penalty = getForcedPenalty(node, missingIds, acquiredAgeBand);
    setState((current) => ({
      ...current,
      pendingUnlock: { profileId: profile.id, nodeId: node.id, missingIds, acquiredAgeBand, penalty },
    }));
  }

  function applyNode(nodeId: string) {
    const node = nodeMap[nodeId];
    if (!node) return;
    const next = { ...profile.selectedEntries };
    if (next[nodeId]) return;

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

    openForcedUnlock(node);
  }

  function confirmPendingUnlock() {
    if (!state.pendingUnlock) return;
    const pending = state.pendingUnlock;
    updateActiveProfile((draft) => {
      draft.selectedEntries = {
        ...draft.selectedEntries,
        [pending.nodeId]: {
          acquiredAgeBand: pending.acquiredAgeBand,
          penalty: pending.penalty,
          forced: true,
          mode: "forced",
        },
      };
      return draft;
    });
    setState((current) => ({ ...current, pendingUnlock: null }));
  }

  return (
    <main className="app-shell">
      <header className="masthead">
        <div className="title-block">
          <div className="eyebrow">Life Sim HUD</div>
          <h1 className="title">Build a real-life character like a game menu, then test both lived roots and late pivots.</h1>
          <p className="subtitle">
            Family roots start the tree. School before age 15 is merged into broad Scholar nodes. Academy gives stronger gains than casual hobbies. Awards hit identity hard.
          </p>
        </div>
        <div className="title-side">
          <div className={`hud-rank ${classMeta.className}`}>
            <span className="hud-rank-label">Current Class</span>
            <strong>{classMeta.label}</strong>
            <span>
              LV {level} / {selectedNodes.length} lived nodes
            </span>
          </div>
        </div>
      </header>

      <section className="hud-layout">
        <aside className="sidebar">
          <article className="panel panel-indigo save-panel">
            <div className="panel-header">
              <div className="panel-title-wrap">
                <p className="panel-kicker">Save Bank</p>
                <h2 className="panel-title">Character Profiles</h2>
              </div>
              <span className="header-tag">{state.profiles.length} Slots</span>
            </div>
            <div className="panel-body">
              <div className="save-grid">
                {saveSummaries.map((summary) => (
                  <SaveSlot key={summary.profile.id} summary={summary} active={summary.profile.id === profile.id} onSelect={() => switchProfile(summary.profile.id)} />
                ))}
              </div>
              <div className="rename-stack">
                <label className="field-label" htmlFor="profile-name">
                  Active name
                </label>
                <input
                  id="profile-name"
                  className="hud-input"
                  maxLength={32}
                  value={profile.name}
                  onChange={(event) =>
                    updateActiveProfile((draft) => {
                      draft.name = event.target.value.trim().slice(0, 32) || draft.name;
                      return draft;
                    })
                  }
                />
              </div>
            </div>
          </article>

          <article className="panel panel-cyan">
            <div className="panel-header">
              <div className="panel-title-wrap">
                <p className="panel-kicker">Command Deck</p>
                <h2 className="panel-title">Build Controls</h2>
              </div>
            </div>
            <div className="panel-body">
              <div className="mode-row">
                <button type="button" className={`mode-toggle ${profile.acquisitionMode === "history" ? "is-active" : ""}`} onClick={() => updateActiveProfile((draft) => ({ ...draft, acquisitionMode: "history" }))}>
                  Record History
                </button>
                <button type="button" className={`mode-toggle is-catchup ${profile.acquisitionMode === "catchup" ? "is-active" : ""}`} onClick={() => updateActiveProfile((draft) => ({ ...draft, acquisitionMode: "catchup" }))}>
                  Late Training
                </button>
              </div>
              <div className="rename-stack">
                <label className="field-label" htmlFor="catchup-age">
                  Late-training age band
                </label>
                <select
                  id="catchup-age"
                  className="mode-select"
                  value={profile.catchUpAgeBand}
                  onChange={(event) =>
                    updateActiveProfile((draft) => ({
                      ...draft,
                      catchUpAgeBand: event.target.value,
                    }))
                  }
                >
                  {AGE_BANDS.map((age) => (
                    <option key={age} value={age}>
                      {age}
                    </option>
                  ))}
                </select>
              </div>
              <div className="preset-grid">
                {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((preset) => (
                  <button key={preset} type="button" className="preset-button" onClick={() => applyPreset(preset)}>
                    {preset}
                  </button>
                ))}
              </div>
              <button type="button" className="danger-button full-width" onClick={resetActiveProfile}>
                Wipe Active Profile
              </button>
            </div>
          </article>
        </aside>

        <div className="main-column">
          <article className="panel panel-blue hero-panel">
            <div className="hero-grid">
              <div className={`hero-left ${classMeta.className}`}>
                <div className="portrait-frame">
                  <div className="portrait-core" />
                  <div className="level-badge">
                    <span>LV</span>
                    <strong>{level}</strong>
                  </div>
                </div>
                <div className="hero-copy">
                  <div className="character-label">Character Class</div>
                  <h2 className="character-class">{classMeta.label}</h2>
                  <p className="character-blurb">This profile is shaped by family, school, paid training, awards, and job-skill pivots rather than a quiz answer.</p>
                  <div className="badge-row">
                    {classMeta.badges.length ? (
                      classMeta.badges.map(([name, score]) => (
                        <span key={name} className="status-badge is-accent">
                          {name} {score.toFixed(1)}
                        </span>
                      ))
                    ) : (
                      <span className="status-badge">Select roots to reveal the build.</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="hero-right">
                <div className="hero-bars">
                  <BarCard label="Energy" value={meters.energy} meta="Stamina and resilience drive physical uptime." />
                  <BarCard label="Focus" value={meters.focusNow} meta="Broad scholar nodes and discipline raise this fast." />
                  <BarCard label="Social Battery" value={meters.socialBattery} meta="Communication, confidence, and social axis." />
                  <BarCard label="Stress Load" value={meters.stressLoad} meta="Forced pivots add strain. Lower is better." stress />
                </div>
                <div className="metrics-grid">
                  <div className="metric-card">
                    <dt>Total Power</dt>
                    <dd>{Math.round(totalPower)}</dd>
                  </div>
                  <div className="metric-card">
                    <dt>Open Routes</dt>
                    <dd>{availableNodes.length}</dd>
                  </div>
                  <div className="metric-card">
                    <dt>Timing Efficiency</dt>
                    <dd>{timing.efficiency}%</dd>
                  </div>
                  <div className="metric-card">
                    <dt>Forced Unlocks</dt>
                    <dd>{timing.forcedUnlocks}</dd>
                  </div>
                </div>
              </div>
            </div>
            <div className="panel-body hero-footer">
              <div className="chip-row">
                {topStats.map((stat) => (
                  <span key={stat.key} className="chip is-accent">
                    {stat.label} {Math.round(stats[stat.key])}
                  </span>
                ))}
              </div>
              <div className="chip-row">
                {categoryMix.map(([name, count]) => (
                  <span key={name} className="chip">
                    {name} {count}
                  </span>
                ))}
              </div>
            </div>
          </article>

          <section className="dashboard-grid">
            <article className="panel panel-cyan">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Layer 1</p>
                  <h2 className="panel-title">Core Attributes</h2>
                </div>
              </div>
              <div className="panel-body">
                <div className="stat-grid">
                  {STAT_META.map((stat) => (
                    <BarCard key={stat.key} label={stat.label} value={stats[stat.key]} max={100} meta={`${stat.group} stat`} />
                  ))}
                </div>
              </div>
            </article>

            <article className="panel panel-violet">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Layer 2</p>
                  <h2 className="panel-title">Personality Axes</h2>
                </div>
              </div>
              <div className="panel-body">
                <div className="axis-stack">
                  {AXIS_META.map((axis) => (
                    <AxisCard key={axis.key} axis={axis} value={axes[axis.key]} />
                  ))}
                </div>
              </div>
            </article>

            <article className="panel panel-emerald">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Layer 3</p>
                  <h2 className="panel-title">Trainable Skills</h2>
                </div>
              </div>
              <div className="panel-body">
                <div className="skill-grid">
                  {SKILL_META.map((skill) => (
                    <BarCard key={skill.key} label={skill.label} value={skills[skill.key]} max={30} meta="Built from archetype overlap and selected routes" />
                  ))}
                </div>
                <div className="chip-row" style={{ marginTop: 14 }}>
                  {topSkills.map((skill) => (
                    <span key={skill.key} className="chip is-accent">
                      {skill.label} {Math.round(skills[skill.key])}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          </section>

          <article className="panel panel-gold">
            <div className="panel-header">
              <div className="panel-title-wrap">
                <p className="panel-kicker">World Map</p>
                <h2 className="panel-title">Radial Life Map</h2>
              </div>
              <div className="legend">
                <span className="legend-chip is-accent">Blue = active route</span>
                <span className="legend-chip is-forced">Gold = forced pivot</span>
                <span className="legend-chip">Grey = inspect first, then apply</span>
              </div>
            </div>
            <div className="panel-body">
              <p className="panel-copy">Radius means age. The center is origin, outer rings are later life. Click a node title to inspect it. The node is only applied from the detail panel.</p>
              <div className="map-toolbar">
                <div className="focus-chip-row">
                  <button type="button" className={`focus-chip ${mapDisplay.mode === "overview" ? "is-active" : ""}`} onClick={() => setState((current) => ({ ...current, mapCamera: getPresetCamera(null) }))}>
                    All Ages
                  </button>
                  {AGE_BANDS.map((age) => (
                    <button key={age} type="button" className={`focus-chip ${mapDisplay.focusAgeBand === age && mapDisplay.mode !== "overview" ? "is-active" : ""}`} onClick={() => setState((current) => ({ ...current, mapCamera: getPresetCamera(age) }))}>
                      {age}
                    </button>
                  ))}
                </div>
                <div className="chip-row">
                  <span className="chip is-accent">Current focus: {mapDisplay.focusAgeBand || "overview"}</span>
                  <span className="chip">
                    Zoom-based window: {mapDisplay.mode === "overview" ? "all ages" : `${AGE_BANDS[mapDisplay.visibleWindow.start]} to ${AGE_BANDS[mapDisplay.visibleWindow.end]}`}
                  </span>
                </div>
              </div>
              <div className="life-map-layout">
                <div className="radial-map-card">
                  <RadialMap
                    profile={profile}
                    selectedSet={selectedSet}
                    inspectedNodeId={state.inspectedNodeId}
                    camera={state.mapCamera}
                    onCameraChange={(camera) => setState((current) => ({ ...current, mapCamera: camera }))}
                    onInspectNode={inspectNode}
                  />
                </div>
                <NodeInspector inspectedNode={inspectedNode} profile={profile} selectedSet={selectedSet} onApply={applyNode} onRemove={removeNode} />
              </div>
            </div>
          </article>

          <section className="route-grid">
            <article className="panel panel-sky">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Open Routes</p>
                  <h2 className="panel-title">Next Possible Branches</h2>
                </div>
              </div>
              <div className="panel-body">
                {availableNodes.length ? (
                  <div className="route-list">
                    {availableNodes.slice(0, 8).map((node) => (
                      <div key={node.id} className="route-card is-open">
                        <h4>{node.label}</h4>
                        <div className="route-meta">
                          {node.ageBand} / {node.category}
                        </div>
                        <div className="route-copy">{node.description}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">No routes are open yet. Start from Family, Activity & Hobby, or early Scholar nodes.</div>
                )}
              </div>
            </article>

            <article className="panel panel-rose">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Missing Routes</p>
                  <h2 className="panel-title">Foundation Gaps</h2>
                </div>
              </div>
              <div className="panel-body">
                {foundations.length ? (
                  <div className="foundation-list">
                    {foundations.map((item) => (
                      <div key={item.node.id} className="foundation-card">
                        <h4>{item.node.label}</h4>
                        <div className="route-meta">
                          {item.node.ageBand} / {item.node.category}
                        </div>
                        <div className="foundation-copy">{item.node.description}</div>
                        <div className="foundation-unlocks">Unlocks {item.count} blocked routes. Examples: {item.unlocks.join(", ")}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">No major bottleneck roots detected in this profile.</div>
                )}
              </div>
            </article>
          </section>
        </div>
      </section>

      {state.pendingUnlock ? <PendingUnlockModal pending={state.pendingUnlock} onCancel={() => setState((current) => ({ ...current, pendingUnlock: null }))} onConfirm={confirmPendingUnlock} /> : null}
    </main>
  );
}
