import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  AGE_BANDS,
  AGE_GAIN_MODEL,
  AGE_MULTIPLIERS,
  ARCHETYPE_META,
  AXIS_META,
  CATEGORIES,
  getAgeBandGridBounds,
  MAP_CENTER_X,
  MAP_CENTER_Y,
  MAP_CELL_HEIGHT,
  MAP_CELL_WIDTH,
  MAP_GRID_TOTAL_COLS,
  MAP_GRID_TOTAL_ROWS,
  MAP_AGE_GAP_ROWS,
  MAP_AGE_ROW_SPAN,
  MAP_HEADER_COLS,
  MAP_HEADER_ROWS,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_SECTOR_COL_SPAN,
  MAP_SECTOR_GAP_COLS,
  MAP_WORLD_HEIGHT,
  MAP_WORLD_WIDTH,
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
  getAgeStage,
  getAgeGainBreakdown,
  getAvailableNodes,
  getBlockedNodes,
  getCategoryMix,
  getCoreStats,
  getDisplayClass,
  getEffectiveMultiplier,
  getForcedAcquiredAgeBand,
  getForcedPenalty,
  getFutureRouteForecasts,
  getFoundationSuggestions,
  getExcelColumnLabel,
  getMapButtonStyle,
  getMapBand,
  getMapClusterId,
  getMapDisplayState,
  getMapLayout,
  getMapNodeStatus,
  getMapNodeTier,
  getMapSector,
  getSectorGridBounds,
  getMeters,
  getMissingPrereqs,
  getNormalAcquiredAgeBand,
  getNodeUnlockImpact,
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

const SECTOR_DIRECTION_LABELS: Record<(typeof MAP_SECTORS)[number]["key"], string> = {
  activity: "12 o'clock",
  school: "1 o'clock",
  training: "2 o'clock",
  events: "3 o'clock",
  career: "4 o'clock",
  social: "5 o'clock",
  home: "6 o'clock",
  identity: "7 o'clock",
  health: "8 o'clock",
  money: "9 o'clock",
  values: "10 o'clock",
  digital: "11 o'clock",
};

const SECTOR_FULL_LABELS: Record<(typeof MAP_SECTORS)[number]["key"], string> = {
  activity: "Activity & Hobby",
  school: "School & Degrees",
  training: "Paid Training & Credentials",
  events: "Recognition & Turning Points",
  career: "Work & Career",
  social: "Social, Community & Relationships",
  home: "Family & Home",
  identity: "Creative & Personal Identity",
  health: "Body, Health & Lifestyle",
  money: "Money, Resources & Survival",
  values: "Values, Belief & Worldview",
  digital: "Digital Life & Public Presence",
};

function hashUnit(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 100000) / 100000;
}

function getConstellationPath(from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);

  if (distance < 42 || Math.abs(dx) < 24 || Math.abs(dy) < 24) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }

  if (Math.abs(dx) >= Math.abs(dy)) {
    const elbowX = from.x + dx * 0.5;
    return `M ${from.x} ${from.y} L ${elbowX} ${from.y} L ${elbowX} ${to.y} L ${to.x} ${to.y}`;
  }

  const elbowY = from.y + dy * 0.5;
  return `M ${from.x} ${from.y} L ${from.x} ${elbowY} L ${to.x} ${elbowY} L ${to.x} ${to.y}`;
}

function getStarField(count = 84) {
  return Array.from({ length: count }, (_, index) => {
    const x = 60 + hashUnit(`star:${index}:x`) * (MAP_WORLD_WIDTH - 120);
    const y = 60 + hashUnit(`star:${index}:y`) * (MAP_WORLD_HEIGHT - 120);
    const radius = 0.6 + hashUnit(`star:${index}:r`) * 1.8;
    const glow = 0.12 + hashUnit(`star:${index}:o`) * 0.24;
    return { x, y, radius, glow };
  });
}

function getMapRenderFrame(containerWidth: number, containerHeight: number) {
  const safeWidth = Math.max(1, containerWidth);
  const safeHeight = Math.max(1, containerHeight);
  const worldRatio = MAP_WORLD_WIDTH / MAP_WORLD_HEIGHT;
  const containerRatio = safeWidth / safeHeight;

  if (containerRatio > worldRatio) {
    const height = safeHeight;
    const width = height * worldRatio;
    return {
      left: (safeWidth - width) / 2,
      top: 0,
      width,
      height,
    };
  }

  const width = safeWidth;
  const height = width / worldRatio;
  return {
    left: 0,
    top: (safeHeight - height) / 2,
    width,
    height,
  };
}

function getNodeEmoji(node: NodeDefinition) {
  const haystack = `${node.id} ${node.label} ${node.pathFamily || ""} ${node.pathBranch || ""} ${node.pathLane || ""}`.toLowerCase();

  if (/(parent|mom|dad|home|household|sibling|family)/.test(haystack)) return "🏠";
  if (/(move|abroad|migration|travel)/.test(haystack)) return "🧳";
  if (/(saving|budget|finance|financial|money)/.test(haystack)) return "💰";
  if (/(reading|book|writing|humanities|essay|library)/.test(haystack)) return "📚";
  if (/(school|degree|major|graduate|college|university|kindergarten)/.test(haystack)) return "🎓";
  if (/(academy|bootcamp|prep|credential|certificate|license)/.test(haystack)) return "🎯";
  if (/(award|prize|medal|win|scholarship)/.test(haystack)) return "🏆";
  if (/(robot|coding|software|frontend|developer|computer|digital build|open-source|data|analysis|stem)/.test(haystack)) return "💻";
  if (/(music|rhythm|dance|performance|theater|stage|choir|ballet)/.test(haystack)) return "🎭";
  if (/(photo|image|design|art|creative|draw|portfolio)/.test(haystack)) return "🎨";
  if (/(ball|football|soccer|sports|swim|martial|outdoor|motion|strength|training|athlet)/.test(haystack)) return "⚽";
  if (/(wheel|cycling|skating|bike)/.test(haystack)) return "🚲";
  if (/(sleep|recovery|rest)/.test(haystack)) return "😴";
  if (/(speech|debate|presentation|public speaking|language)/.test(haystack)) return "🎤";
  if (/(volunteer|service|mentor|teaching|tutoring|coach)/.test(haystack)) return "🤝";
  if (/(lead|leadership|council|founder|manager|captain)/.test(haystack)) return "👑";
  if (/(online|fandom|guild|gaming|channel|creator|content|media)/.test(haystack)) return "🎮";
  if (/(faith|philosophy|meaning|belief|worldview)/.test(haystack)) return "🧭";
  if (/(job|career|work|intern|freelance|operator|product|service designer|educator)/.test(haystack)) return "💼";
  if (/(maker|tools|craft|repair|build|blocks)/.test(haystack)) return "🛠️";

  if (node.category === "Family") return "🏠";
  if (node.category === "Scholar" || node.category === "Major" || node.category === "Graduate School") return "🎓";
  if (node.category === "Academy") return "🎯";
  if (node.category === "Award") return "🏆";
  if (node.category === "Job Skill") return "💼";
  return "✨";
}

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
  onQuickApply,
  onQuickRemove,
  onClearInspect,
}: {
  profile: Profile;
  selectedSet: Set<string>;
  inspectedNodeId: string | null;
  camera: MapCamera;
  onCameraChange: (camera: MapCamera) => void;
  onInspectNode: (nodeId: string) => void;
  onQuickApply: (nodeId: string) => void;
  onQuickRemove: (nodeId: string) => void;
  onClearInspect: () => void;
}) {
  const displayState = useMemo(() => getMapDisplayState(camera), [camera]);
  const [isDragging, setIsDragging] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 1, height: 1 });
  const mapRef = useRef<HTMLDivElement | null>(null);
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
    startCx: MAP_CENTER_X,
    startCy: MAP_CENTER_Y,
  });

  const layoutById = useMemo(() => getMapLayout(NODE_DATA), []);
  const visibleNodes = useMemo(
    () => NODE_DATA.filter((node) => shouldShowMapNode(node, displayState, selectedSet, inspectedNodeId, layoutById[node.id], camera)),
    [camera, displayState, inspectedNodeId, layoutById, selectedSet]
  );

  const visibleSet = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const inspectedNode = inspectedNodeId ? nodeMap[inspectedNodeId] || null : null;
  const inspectedLayout = inspectedNode ? layoutById[inspectedNode.id] : null;
  const view = getViewBoxFromCamera(camera);
  const renderFrame = useMemo(() => getMapRenderFrame(mapSize.width, mapSize.height), [mapSize.height, mapSize.width]);
  const starField = useMemo(() => getStarField(), []);
  const gridColumns = useMemo(
    () =>
      Array.from({ length: MAP_GRID_TOTAL_COLS - MAP_HEADER_COLS }, (_, index) => ({
        col: MAP_HEADER_COLS + index,
        x: (MAP_HEADER_COLS + index) * MAP_CELL_WIDTH,
        label: getExcelColumnLabel(index),
      })),
    []
  );
  const gridRows = useMemo(
    () =>
      Array.from({ length: MAP_GRID_TOTAL_ROWS - MAP_HEADER_ROWS }, (_, index) => ({
        row: MAP_HEADER_ROWS + index,
        y: (MAP_HEADER_ROWS + index) * MAP_CELL_HEIGHT,
        label: `${index + 1}`,
      })),
    []
  );

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return;

    const updateSize = () => {
      setMapSize({
        width: element.clientWidth || 1,
        height: element.clientHeight || 1,
      });
    };

    updateSize();

    const observer = new ResizeObserver(() => updateSize());
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const px = clamp((event.clientX - rect.left - renderFrame.left) / renderFrame.width, 0, 1);
      const py = clamp((event.clientY - rect.top - renderFrame.top) / renderFrame.height, 0, 1);
      const worldX = view.x + view.width * px;
      const worldY = view.y + view.height * py;
      const zoomFactor = Math.exp(-event.deltaY * 0.0015);
      const nextZoom = clamp(camera.zoom * zoomFactor, MAP_MIN_ZOOM, MAP_MAX_ZOOM);
      const nextViewWidth = MAP_WORLD_WIDTH / nextZoom;
      const nextViewHeight = MAP_WORLD_HEIGHT / nextZoom;
      const nextCamera = clampMapCamera({
        cx: worldX + (0.5 - px) * nextViewWidth,
        cy: worldY + (0.5 - py) * nextViewHeight,
        zoom: nextZoom,
      });
      onCameraChange(nextCamera);
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [camera, onCameraChange, renderFrame.height, renderFrame.left, renderFrame.top, renderFrame.width, view.height, view.width, view.x, view.y]);

  return (
    <div ref={mapRef} className="radial-map-wrap">
      <svg className="radial-map-svg" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Life world map">
        <rect className="map-space-backdrop" x={0} y={0} width={MAP_WORLD_WIDTH} height={MAP_WORLD_HEIGHT} rx={48} ry={48} />
        {starField.map((star, index) => (
          <circle key={`star-${index}`} className="map-star" cx={star.x} cy={star.y} r={star.radius} style={{ opacity: star.glow }} />
        ))}
        {AGE_BANDS.map((age, index) => {
          const band = getAgeBandGridBounds(age);
          const focused = index >= displayState.visibleWindow.start && index <= displayState.visibleWindow.end;
          return (
            <g key={age}>
              <rect
                className={`map-age-block ${focused ? "is-focus" : ""}`}
                x={MAP_HEADER_COLS * MAP_CELL_WIDTH}
                y={band.y}
                width={MAP_WORLD_WIDTH - MAP_HEADER_COLS * MAP_CELL_WIDTH}
                height={band.height}
                rx={10}
                ry={10}
              />
              <text className={`map-age-block-label ${focused ? "is-focus" : ""}`} x={MAP_CELL_WIDTH * 0.9} y={band.midY + 4}>
                {age}
              </text>
            </g>
          );
        })}
        {MAP_SECTORS.map((sector) => {
          const bounds = getSectorGridBounds(sector.key);
          return (
            <g key={sector.key}>
              <rect
                className={`map-sector-block is-sector-${sector.key}`}
                x={bounds.x}
                y={MAP_HEADER_ROWS * MAP_CELL_HEIGHT}
                width={bounds.width}
                height={MAP_WORLD_HEIGHT - MAP_HEADER_ROWS * MAP_CELL_HEIGHT}
                rx={12}
                ry={12}
              />
              <text className={`map-sector-header is-sector-${sector.key}`} x={bounds.midX} y={MAP_CELL_HEIGHT * 1.15}>
                {sector.label}
              </text>
            </g>
          );
        })}
        {gridColumns.map((column, index) => (
          <g key={`col-${column.col}`}>
            <line
              className={`map-grid-line ${index % (MAP_SECTOR_COL_SPAN + MAP_SECTOR_GAP_COLS) === 0 ? "is-major" : ""}`}
              x1={column.x}
              y1={MAP_HEADER_ROWS * MAP_CELL_HEIGHT}
              x2={column.x}
              y2={MAP_WORLD_HEIGHT}
            />
            <text className="map-grid-col-label" x={column.x + MAP_CELL_WIDTH / 2} y={MAP_CELL_HEIGHT * 0.78}>
              {column.label}
            </text>
          </g>
        ))}
        {gridRows.map((row, index) => (
          <g key={`row-${row.row}`}>
            <line
              className={`map-grid-line ${index % (MAP_AGE_ROW_SPAN + MAP_AGE_GAP_ROWS) === 0 ? "is-major" : ""}`}
              x1={MAP_HEADER_COLS * MAP_CELL_WIDTH}
              y1={row.y}
              x2={MAP_WORLD_WIDTH}
              y2={row.y}
            />
            <text className="map-grid-row-label" x={MAP_CELL_WIDTH * 1.18} y={row.y + MAP_CELL_HEIGHT * 0.6}>
              {row.label}
            </text>
          </g>
        ))}
        {NODE_DATA.flatMap((node) => {
          if (!visibleSet.has(node.id) || !node.prereqs?.length) return [];
          return node.prereqs
            .filter((prereqId) => visibleSet.has(prereqId))
            .map((prereqId) => {
              const from = layoutById[prereqId];
              const to = layoutById[node.id];
              const active = selectedSet.has(prereqId) && selectedSet.has(node.id);
              const inspected = inspectedNodeId === node.id || inspectedNodeId === prereqId;
              const path = getConstellationPath(from, to);
              return (
                <path
                  key={`${prereqId}-${node.id}`}
                  className={`map-link ${active ? "is-active" : inspected ? "is-inspected" : ""} is-sector-${to.sector.key}`}
                  d={path}
                />
              );
            });
        })}
        <text className="map-origin-grid-label" x={MAP_CELL_WIDTH * 0.68} y={MAP_CELL_HEIGHT * 1.18}>
          GRID
        </text>
      </svg>

      <div
        className={`map-pan-surface ${isDragging ? "is-dragging" : ""}`}
        style={{
          left: `${renderFrame.left}px`,
          top: `${renderFrame.top}px`,
          width: `${renderFrame.width}px`,
          height: `${renderFrame.height}px`,
        }}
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
          const unitsPerPixelX = view.width / rect.width;
          const unitsPerPixelY = view.height / rect.height;
          const dx = (event.clientX - interaction.startClientX) * unitsPerPixelX;
          const dy = (event.clientY - interaction.startClientY) * unitsPerPixelY;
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
        const labelVisible = shouldShowMapLabel(node, displayState, selectedSet, inspectedNodeId, layout, camera);
        const tier = getMapNodeTier(node);
        const emoji = getNodeEmoji(node);
        return (
          <button
            key={node.id}
            type="button"
            className={[
              "map-node-button",
              status.selected ? "is-selected" : status.unlocked ? "is-open" : "is-locked",
              status.forced ? "is-forced" : "",
              status.inspected ? "is-inspected" : "",
              `is-tier-${tier}`,
              `is-sector-${layout.sector.key}`,
              labelVisible ? "" : "is-compact",
            ]
              .filter(Boolean)
              .join(" ")}
            style={getMapButtonStyle(layout.x, layout.y, camera, renderFrame)}
            onClick={() => onInspectNode(node.id)}
          >
            <span className="map-node-emoji" aria-hidden="true">{emoji}</span>
            {labelVisible ? <span className="map-node-text">{truncateNodeTitle(node.label)}</span> : null}
          </button>
        );
      })}

      {inspectedNode && inspectedLayout ? (
        <div className="map-node-quick-actions" style={getMapButtonStyle(inspectedLayout.x, inspectedLayout.y, camera, renderFrame)}>
          {profile.selectedEntries[inspectedNode.id] ? (
            <button
              type="button"
              className="map-node-quick-button is-remove"
              onClick={() => onQuickRemove(inspectedNode.id)}
              aria-label="Remove node"
              title="Remove node"
            >
              -
            </button>
          ) : (
            <button
              type="button"
              className={`map-node-quick-button is-apply is-sector-${inspectedLayout.sector.key}`}
              onClick={() => onQuickApply(inspectedNode.id)}
              aria-label={prereqsMet(inspectedNode, selectedSet) ? "Apply node" : "Force unlock node"}
              title={prereqsMet(inspectedNode, selectedSet) ? "Apply node" : "Force unlock node"}
            >
              ✓
            </button>
          )}
          <button
            type="button"
            className="map-node-quick-button is-cancel"
            onClick={onClearInspect}
            aria-label="Cancel selection"
            title="Cancel selection"
          >
            ✕
          </button>
        </div>
      ) : null}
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
  const ageStage = getAgeStage(inspectedNode.ageBand);
  const lifeArea = getMapSector(inspectedNode);
  const unlockImpact = getNodeUnlockImpact(selectedSet, inspectedNode.id).slice(0, 5);
  const selectedMultiplier = selectedMeta
    ? (AGE_MULTIPLIERS[selectedMeta.acquiredAgeBand as keyof typeof AGE_MULTIPLIERS] || 1) * selectedMeta.penalty
    : null;
  const normalAgeBand = getNormalAcquiredAgeBand(profile, inspectedNode);
  const normalMultiplier = AGE_MULTIPLIERS[normalAgeBand as keyof typeof AGE_MULTIPLIERS] || 1;
  const forcedAgeBand = getForcedAcquiredAgeBand(profile, inspectedNode);
  const forcedMultiplier = (AGE_MULTIPLIERS[forcedAgeBand as keyof typeof AGE_MULTIPLIERS] || 1) * forcedPreview;
  const previewAgeBand = selected ? selectedMeta?.acquiredAgeBand || inspectedNode.ageBand : unlocked ? normalAgeBand : forcedAgeBand;
  const previewBreakdown = getAgeGainBreakdown(previewAgeBand);
  const emoji = getNodeEmoji(inspectedNode);

  return (
    <div className="inspector-card">
      <div className="inspector-top">
        <div>
          <div className="panel-kicker">Node Detail</div>
          <h3 className="inspector-title"><span className="inspector-node-emoji" aria-hidden="true">{emoji}</span>{inspectedNode.label}</h3>
        </div>
        <div className="chip-row">
          <span className={`chip ${selected ? (selectedMeta?.forced ? "is-forced" : "is-accent") : unlocked ? "" : "is-catchup"}`}>
            {selected ? (selectedMeta?.forced ? "Forced Active" : selectedMeta?.mode === "catchup" ? "Late Active" : "Active") : unlocked ? "Open" : "Locked"}
          </span>
        </div>
      </div>
      <div className="chip-row" style={{ marginTop: 12 }}>
        <span className="chip">{inspectedNode.ageBand}</span>
        <span className={`chip is-stage is-${ageStage.key}`}>{ageStage.label}</span>
        <span className="chip">{inspectedNode.category}</span>
        <span className={`chip is-life-area is-sector-${lifeArea.key}`}>Clock Area: {SECTOR_FULL_LABELS[lifeArea.key]}</span>
        <span className="chip">System: {inspectedNode.category}</span>
        {(inspectedNode.archetypes || []).map((tag) => (
          <span key={tag} className="chip is-accent">
            {tag}
          </span>
        ))}
      </div>
      <p className="panel-copy" style={{ marginTop: 14 }}>
        {inspectedNode.description}
      </p>
      <div className="stage-callout">
        <div className="field-label">Age Rule</div>
        <div className="stage-callout-head">
          <strong>{ageStage.scope}</strong>
          <span>{ageStage.label}</span>
        </div>
        <div className="panel-copy">{ageStage.rule}</div>
      </div>
      {inspectedNode.pathFamily || inspectedNode.pathBranch || inspectedNode.pathLane ? (
        <div className="inspector-section">
          <div className="field-label">Path Hierarchy</div>
          <div className="effect-row">
            {inspectedNode.pathFamily ? <span className="effect-pill">Family: {inspectedNode.pathFamily}</span> : null}
            {inspectedNode.pathBranch ? <span className="effect-pill">Branch: {inspectedNode.pathBranch}</span> : null}
            {inspectedNode.pathLane ? <span className="effect-pill">Lane: {inspectedNode.pathLane}</span> : null}
          </div>
        </div>
      ) : null}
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
      <div className="inspector-section">
        <div className="field-label">Timing Effect</div>
        <div className="unlock-grid inspector-grid">
          <div className="unlock-card">
            <div className="unlock-label">Native age</div>
            <div className="unlock-value">{inspectedNode.ageBand}</div>
          </div>
          <div className="unlock-card">
            <div className="unlock-label">{selected ? "Applied at" : unlocked ? "Apply as" : "Forced as"}</div>
            <div className="unlock-value">{selected ? selectedMeta?.acquiredAgeBand : unlocked ? normalAgeBand : forcedAgeBand}</div>
          </div>
          <div className="unlock-card">
            <div className="unlock-label">Effective gain</div>
            <div className="unlock-value">x{(selected ? selectedMultiplier : unlocked ? normalMultiplier : forcedMultiplier)?.toFixed(2)}</div>
          </div>
        </div>
        <div className="formula-box">
          <div className="field-label">Growth Math</div>
          <div className="formula-line">
            Base {previewBreakdown.adultFloor.toFixed(2)} + plasticity {previewBreakdown.plasticity.toFixed(2)} + compounding {previewBreakdown.compounding.toFixed(2)}
          </div>
          <div className="panel-copy">This band uses age {previewBreakdown.representativeAge} as its center. Earlier life gets more plasticity and more years for habits and identity gains to compound.</div>
        </div>
      </div>
      {selected && selectedMeta?.forced ? (
        <div className="missing-box is-forced">Forced unlock penalty active: -{Math.round((1 - selectedMeta.penalty) * 100)}% permanent gain.</div>
      ) : !selected && !unlocked ? (
        <div className="missing-box">Force unlock is possible. Current penalty preview: -{Math.round((1 - forcedPreview) * 100)}%.</div>
      ) : null}
      <div className="inspector-section">
        <div className="field-label">Route Impact</div>
        {unlockImpact.length ? (
          <div className="effect-row">
            {unlockImpact.map((node) => (
              <span key={node.id} className="effect-pill">
                Opens {truncateNodeTitle(node.label)}
              </span>
            ))}
          </div>
        ) : (
          <div className="chip-row">
            <span className="chip">No immediate route jump from this node alone.</span>
          </div>
        )}
      </div>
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
  const forecasts = useMemo(() => getFutureRouteForecasts(selectedSet, archetypeScores), [archetypeScores, selectedSet]);
  const saveSummaries = useMemo(() => state.profiles.map((item) => buildProfileSummary(item)), [state.profiles]);
  const mapDisplay = useMemo(() => getMapDisplayState(state.mapCamera), [state.mapCamera]);
  const focusStage = mapDisplay.focusAgeBand ? getAgeStage(mapDisplay.focusAgeBand) : null;
  const ageGainRows = useMemo(
    () =>
      AGE_BANDS.map((ageBand) => ({
        ageBand,
        multiplier: AGE_MULTIPLIERS[ageBand as keyof typeof AGE_MULTIPLIERS],
        breakdown: getAgeGainBreakdown(ageBand),
      })),
    []
  );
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
      setState((current) => ({ ...current, inspectedNodeId: null }));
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
    setState((current) => ({ ...current, pendingUnlock: null, inspectedNodeId: null }));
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
              <div className="age-model-stack">
                <div className="field-label">Growth model</div>
                <div className="formula-box">
                  <div className="formula-line">
                    Gain = {AGE_GAIN_MODEL.adultFloor.toFixed(2)} + {AGE_GAIN_MODEL.plasticityMax.toFixed(2)} * e^(-age/{AGE_GAIN_MODEL.plasticityDecayYears}) + {AGE_GAIN_MODEL.compoundingMax.toFixed(2)} / (1 + e^((age-{AGE_GAIN_MODEL.compoundingMidpointAge})/{AGE_GAIN_MODEL.compoundingSteepness}))
                  </div>
                  <div className="panel-copy">
                    Adult learning always keeps a base gain. Childhood and adolescence get extra reward from higher plasticity and more years for practice, habit, and identity effects to compound.
                  </div>
                </div>
                <div className="age-model-grid">
                  {ageGainRows.map((row) => (
                    <div key={row.ageBand} className="age-model-card">
                      <div className="age-model-top">
                        <strong>{row.ageBand}</strong>
                        <span>x{row.multiplier.toFixed(2)}</span>
                      </div>
                      <div className="age-model-meta">Age {row.breakdown.representativeAge}</div>
                    </div>
                  ))}
                </div>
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
              <p className="panel-copy">Radius means age. Angle follows the node&apos;s source domain, not its stat meaning. An Activity & Hobby node can still raise social, health, confidence, or relationship-related stats while staying in the Activity sector. Click a node title to inspect it, then apply it from the detail panel.</p>
              <div className="sector-legend">
                {MAP_SECTORS.map((sector) => (
                  <div key={sector.key} className={`sector-legend-item is-sector-${sector.key}`}>
                    <span className="sector-swatch" />
                    <div className="sector-legend-copy">
                      <span className="sector-legend-direction">{SECTOR_DIRECTION_LABELS[sector.key]}</span>
                      <strong>{SECTOR_FULL_LABELS[sector.key]}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <div className="age-system-grid">
                <div className="age-system-card">
                  <span className="chip is-stage is-foundation">1-15</span>
                  <strong>Broad Foundations</strong>
                  <p>All 12 life areas should mostly record big families and general roots here.</p>
                </div>
                <div className="age-system-card">
                  <span className="chip is-stage is-branch">16-24</span>
                  <strong>Branch Choice</strong>
                  <p>Broad roots split into specific branches, but several can still coexist at once.</p>
                </div>
                <div className="age-system-card">
                  <span className="chip is-stage is-lane">25-39</span>
                  <strong>Committed Lanes</strong>
                  <p>Named lanes start dominating because time and energy compress options.</p>
                </div>
                <div className="age-system-card">
                  <span className="chip is-stage is-stabilize">40+</span>
                  <strong>Stabilize, Return, Teach</strong>
                  <p>Patterns get stable, but comeback, maintenance, and mentoring routes still matter.</p>
                </div>
              </div>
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
                  {focusStage ? <span className={`chip is-stage is-${focusStage.key}`}>{focusStage.label}</span> : null}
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
                    onQuickApply={applyNode}
                    onQuickRemove={removeNode}
                    onClearInspect={() => setState((current) => ({ ...current, inspectedNodeId: null }))}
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
                      <button key={node.id} type="button" className="route-card route-card-button is-open" onClick={() => inspectNode(node.id)}>
                        <h4>{node.label}</h4>
                        <div className="route-meta">
                          {node.ageBand} / {SECTOR_FULL_LABELS[getMapSector(node).key]} / {node.category}
                        </div>
                        <div className="route-copy">{node.description}</div>
                      </button>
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
                      <button key={item.node.id} type="button" className="foundation-card foundation-card-button" onClick={() => inspectNode(item.node.id)}>
                        <h4>{item.node.label}</h4>
                        <div className="route-meta">
                          {item.node.ageBand} / {SECTOR_FULL_LABELS[getMapSector(item.node).key]} / {item.node.category}
                        </div>
                        <div className="foundation-copy">{item.node.description}</div>
                        <div className="foundation-unlocks">Unlocks {item.count} blocked routes. Examples: {item.unlocks.join(", ")}</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">No major bottleneck roots detected in this profile.</div>
                )}
              </div>
            </article>

            <article className="panel panel-teal">
              <div className="panel-header">
                <div className="panel-title-wrap">
                  <p className="panel-kicker">Forecast</p>
                  <h2 className="panel-title">Likely Futures</h2>
                </div>
              </div>
              <div className="panel-body">
                {forecasts.length ? (
                  <div className="route-list">
                    {forecasts.map((forecast) => (
                      <button key={forecast.node.id} type="button" className="route-card route-card-button forecast-card" onClick={() => inspectNode(forecast.node.id)}>
                        <div className="forecast-top">
                          <h4>{forecast.node.label}</h4>
                          <span className="status-badge is-accent">{forecast.readiness}%</span>
                        </div>
                        <div className="route-meta">
                          {forecast.node.ageBand} / {SECTOR_FULL_LABELS[getMapSector(forecast.node).key]} / {forecast.status}
                        </div>
                        <div className="route-copy">{forecast.node.description}</div>
                        {forecast.missingIds.length ? (
                          <div className="foundation-unlocks">
                            Missing: {forecast.missingIds.map((id) => nodeMap[id]?.label).filter(Boolean).join(", ")}
                          </div>
                        ) : (
                          <div className="foundation-unlocks">This route is directly open right now.</div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">Pick more roots to generate future-route forecasts.</div>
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
