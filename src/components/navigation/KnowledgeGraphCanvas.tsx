import { memo } from 'react';
import type { CourseId } from '../../types/course';
import type { KnowledgeGraphLayout, KnowledgeGraphNode } from '../../utils/pedagogy/knowledgeGraphLayout';
import { STATUS_STYLE } from './KnowledgeGraphInspector';

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function wrapTwoLines(text: string, maxPerLine: number): [string, string] {
  if (text.length <= maxPerLine) return [text, ''];
  const words = text.split(/\s+/);
  let line1 = '', i = 0;
  while (i < words.length) {
    const next = line1 ? `${line1} ${words[i]}` : words[i];
    if (next.length > maxPerLine && line1) break;
    line1 = next;
    i += 1;
  }
  return [truncate(line1, maxPerLine), truncate(words.slice(i).join(' '), maxPerLine)];
}

export interface KnowledgeGraphCanvasProps {
  layout: KnowledgeGraphLayout;
  viewport: { x: number; y: number; scale: number };
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  focusSet: { nodeIds: ReadonlySet<string>; edgeIds: ReadonlySet<string> } | null;
  hasSearch: boolean;
  searchMatches: ReadonlySet<string>;
  onSelectCluster: (courseId: CourseId) => void;
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
}

export const KnowledgeGraphCanvas = memo(function KnowledgeGraphCanvas({
  layout,
  viewport,
  selectedNodeId,
  hoveredNodeId,
  focusSet,
  hasSearch,
  searchMatches,
  onSelectCluster,
  onSelectNode,
  onHoverNode,
}: KnowledgeGraphCanvasProps) {
  return (
    <svg viewBox={`0 0 ${layout.bounds.width} ${layout.bounds.height}`} width="100%" height="100%" role="img" aria-label="Cross-course prerequisite skill tree graph" className="block w-full h-full">
      <defs>
        <pattern id="kg-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="var(--border-strong)" opacity="0.45" />
        </pattern>
        <marker id="kg-arrow-prereq" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--text-primary)" />
        </marker>
        <marker id="kg-arrow-bridge" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--tone-info)" />
        </marker>
        {layout.clusters.map((cluster) => (
          <radialGradient key={cluster.courseId} id={`kg-nebula-${cluster.courseId}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={cluster.accentColor} stopOpacity="0.17" />
            <stop offset="68%" stopColor={cluster.accentColor} stopOpacity="0.06" />
            <stop offset="100%" stopColor={cluster.accentColor} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <rect width="100%" height="100%" fill="url(#kg-grid)" />

      <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.scale})`}>
        {layout.mode === 'constellation'
          ? layout.clusters.map((cluster) => (
              <g key={cluster.courseId}>
                <circle cx={cluster.cx} cy={cluster.cy} r={cluster.radius + 32} fill={`url(#kg-nebula-${cluster.courseId})`} />
                <circle
                  cx={cluster.cx} cy={cluster.cy} r={cluster.radius - 14}
                  fill="none" stroke={cluster.accentColor} strokeOpacity="0.18" strokeWidth="1" strokeDasharray="4 6"
                />
                <g
                  data-graph-cluster="true" role="button" tabIndex={0} aria-label={`Focus ${cluster.title} track`}
                  className="cursor-pointer"
                  onClick={() => onSelectCluster(cluster.courseId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectCluster(cluster.courseId); }
                  }}
                >
                  <rect
                    x={cluster.cx - 88} y={cluster.labelY - 14} width={176} height={24} rx={12}
                    fill="var(--surface-panel)" fillOpacity="0.92" stroke={cluster.accentColor} strokeOpacity="0.45" strokeWidth="1.2"
                  />
                  <circle cx={cluster.cx - 74} cy={cluster.labelY - 2} r={4} fill={cluster.accentColor} />
                  <text x={cluster.cx - 64} y={cluster.labelY + 2} fill="var(--text-primary)" fontSize={12} fontWeight={650}>
                    {cluster.shortTitle}
                  </text>
                  <text x={cluster.cx + 78} y={cluster.labelY + 2} textAnchor="end" fill="var(--text-muted)" fontSize={11} fontFamily="var(--font-mono)">
                    {cluster.masteredCount}/{cluster.totalNodes}
                  </text>
                </g>
              </g>
            ))
          : layout.lanes.map((lane) => (
              <g key={lane.courseId}>
                <rect x={20} y={lane.y} width={layout.bounds.width - 40} height={lane.height} rx={18} fill="var(--surface-panel)" fillOpacity="0.58" stroke="var(--border-subtle)" />
                <rect x={36} y={lane.y + 12} width={4} height={18} rx={2} fill={lane.accentColor} />
                <text x={48} y={lane.y + 25} fill="var(--text-primary)" fontSize={13.5} fontWeight={650}>{lane.title}</text>
                <text x={layout.bounds.width - 36} y={lane.y + 25} textAnchor="end" fill="var(--text-muted)" fontSize={11.5} fontFamily="var(--font-mono)">
                  {lane.masteredCount}/{lane.totalNodes} mastered
                </text>
              </g>
            ))}

        {layout.edges.map((edge) => {
          const isFocused = focusSet ? focusSet.edgeIds.has(edge.id) : false;
          const isBridge = edge.kind === 'bridge';
          const dimmed = (focusSet !== null && !isFocused) || (hasSearch && !searchMatches.has(edge.sourceId) && !searchMatches.has(edge.targetId));
          return (
            <path
              key={edge.id} d={edge.path} fill="none"
              stroke={isBridge ? (isFocused ? 'var(--tone-info)' : 'color-mix(in srgb, var(--tone-info) 58%, var(--text-muted))') : (isFocused ? 'var(--text-primary)' : 'var(--border-strong)')}
              strokeWidth={isFocused ? 2.5 : isBridge ? 1.5 : 1.4}
              strokeDasharray={isBridge ? '6 4' : undefined}
              markerEnd={isFocused ? (isBridge ? 'url(#kg-arrow-bridge)' : 'url(#kg-arrow-prereq)') : undefined}
              opacity={dimmed ? 0.16 : isBridge ? (isFocused ? 1 : 0.56) : isFocused ? 1 : 0.72}
            />
          );
        })}

        {layout.nodes.map((node: KnowledgeGraphNode) => {
          const style = STATUS_STYLE[node.status];
          const isSelected = node.id === selectedNodeId;
          const isHovered = node.id === hoveredNodeId;
          const isFocused = focusSet ? focusSet.nodeIds.has(node.id) : false;
          const isMatch = searchMatches.has(node.id);
          const dimmed = (focusSet !== null && !isFocused) || (hasSearch && !isMatch);
          const nodeOpacity = dimmed ? 0.16 : style.opacity;

          if (layout.mode === 'constellation') {
            const showLabel = node.status !== 'locked' || isSelected || isHovered || isFocused || isMatch;
            const showHalo = node.status !== 'locked' || node.isBridgeHub || isSelected || isMatch;
            return (
              <g
                key={node.id} data-graph-node="true" data-testid={`knowledge-graph-node-${node.id}`}
                role="button" tabIndex={0} aria-label={`${node.courseTitle}: ${node.title} (${style.label})`}
                opacity={nodeOpacity} className="cursor-pointer focus:outline-none"
                onClick={() => onSelectNode(node.id)}
                onMouseEnter={() => onHoverNode(node.id)}
                onMouseLeave={() => onHoverNode(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectNode(node.id); }
                }}
              >
                {showHalo && (
                  <circle
                    cx={node.cx} cy={node.cy} r={node.radius + (isSelected || isMatch ? 6 : 4)} fill="none"
                    stroke={isMatch ? 'var(--tone-warn)' : node.status === 'locked' ? node.accentColor : style.stroke}
                    strokeOpacity={isSelected || isMatch ? 0.85 : 0.34} strokeWidth={isSelected || isMatch ? 2.2 : 1.4}
                  />
                )}
                <circle
                  cx={node.cx} cy={node.cy} r={node.radius} fill={style.fill}
                  stroke={isSelected ? 'var(--text-primary)' : node.status === 'locked' ? node.accentColor : style.stroke}
                  strokeOpacity={node.status === 'locked' && !isSelected ? 0.45 : 1}
                  strokeWidth={isSelected ? 2.6 : node.isBridgeHub ? 2 : 1.5}
                />
                <text x={node.cx} y={node.cy + 3.5} textAnchor="middle" fill="var(--text-primary)" fontSize={node.radius >= 16 ? 10.5 : 9.5} fontWeight={700} fontFamily="var(--font-mono)">
                  {node.code}
                </text>
                {showLabel && (
                  <text
                    x={node.cx} y={node.cy + node.radius + 13} textAnchor="middle" fill="var(--text-primary)"
                    stroke="var(--surface-canvas)" strokeWidth="3.5" paintOrder="stroke"
                    fontSize={10.5} fontWeight={isSelected || isHovered ? 650 : 500}
                  >
                    {truncate(node.shortLabel, 18)}
                  </text>
                )}
              </g>
            );
          }

          const [line1, line2] = wrapTwoLines(node.title, 25);
          const pct = node.totalCount > 0 ? Math.min(1, node.completedCount / node.totalCount) : 0;
          const progressText = node.status === 'mastered' ? 'Mastered' : node.totalCount > 0 ? `${node.completedCount}/${node.totalCount}` : style.label;
          return (
            <g
              key={node.id} data-graph-node="true" data-testid={`knowledge-graph-node-${node.id}`}
              role="button" tabIndex={0} aria-label={`${node.courseTitle}: ${node.title} (${style.label})`}
              transform={`translate(${node.x}, ${node.y})`} opacity={nodeOpacity} className="cursor-pointer focus:outline-none"
              onClick={() => onSelectNode(node.id)}
              onMouseEnter={() => onHoverNode(node.id)}
              onMouseLeave={() => onHoverNode(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectNode(node.id); }
              }}
            >
              <rect
                width={node.width} height={node.height} rx={13} fill={style.cardFill}
                stroke={isMatch ? 'var(--tone-warn)' : isSelected ? 'var(--text-primary)' : style.stroke}
                strokeWidth={isSelected || isMatch ? 2.4 : 1.4}
              />
              <circle cx={15} cy={17} r={4} fill={style.dot} />
              <text x={25} y={20.5} fill="var(--text-muted)" fontSize={11} fontWeight={700} fontFamily="var(--font-mono)">{node.code}</text>
              {node.crossCourseLinks.length > 0 && (
                <text x={node.width - 12} y={20.5} textAnchor="end" fill="var(--tone-info)" fontSize={10.5} fontFamily="var(--font-mono)">
                  ↔ {node.crossCourseLinks.length}
                </text>
              )}
              <text x={14} y={37} fill="var(--text-primary)" fontSize={12} fontWeight={600}>
                <tspan x={14} dy={0}>{line1}</tspan>
                {line2 && <tspan x={14} dy={14}>{line2}</tspan>}
              </text>
              <rect x={14} y={node.height - 13} width={116} height={4} rx={2} fill="var(--surface-canvas)" />
              <rect
                x={14} y={node.height - 13} width={Math.max(pct > 0 ? 6 : 0, Math.round(116 * pct))} height={4} rx={2}
                fill={node.status === 'mastered' ? 'var(--tone-ok)' : node.accentColor}
              />
              <text x={node.width - 12} y={node.height - 8} textAnchor="end" fill="var(--text-muted)" fontSize={10.5} fontFamily="var(--font-mono)">
                {progressText}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
});
