import { memo } from 'react';
import { ArrowUpRight, GitBranch, Sparkles, X } from 'lucide-react';
import type { CourseId } from '../../types/course';
import type { KnowledgeGraphNode, KnowledgeNodeStatus } from '../../utils/pedagogy/knowledgeGraphLayout';
import { Button } from '../ui/Button';

export const STATUS_STYLE: Record<
  KnowledgeNodeStatus,
  {
    label: string;
    stroke: string;
    fill: string;
    cardFill: string;
    dot: string;
    badgeClass: string;
    opacity: number;
  }
> = {
  mastered: {
    label: 'Mastered',
    stroke: 'var(--tone-ok)',
    fill: 'color-mix(in srgb, var(--tone-ok) 22%, var(--surface-panel))',
    cardFill: 'color-mix(in srgb, var(--tone-ok) 12%, var(--surface-panel))',
    dot: 'var(--tone-ok)',
    badgeClass: 'bg-tone-ok/15 text-tone-ok border-tone-ok/30',
    opacity: 1,
  },
  ready: {
    label: 'Ready Next',
    stroke: 'var(--tone-info)',
    fill: 'color-mix(in srgb, var(--tone-info) 22%, var(--surface-panel))',
    cardFill: 'color-mix(in srgb, var(--tone-info) 12%, var(--surface-panel))',
    dot: 'var(--tone-info)',
    badgeClass: 'bg-tone-info/15 text-tone-info border-tone-info/30',
    opacity: 1,
  },
  fading: {
    label: 'Fading / Due',
    stroke: 'var(--tone-warn)',
    fill: 'color-mix(in srgb, var(--tone-warn) 24%, var(--surface-panel))',
    cardFill: 'color-mix(in srgb, var(--tone-warn) 14%, var(--surface-panel))',
    dot: 'var(--tone-warn)',
    badgeClass: 'bg-tone-warn/15 text-tone-warn border-tone-warn/30',
    opacity: 1,
  },
  locked: {
    label: 'Locked',
    stroke: 'var(--border-strong)',
    fill: 'var(--surface-elevated)',
    cardFill: 'color-mix(in srgb, var(--surface-elevated) 86%, var(--surface-canvas))',
    dot: 'var(--text-muted)',
    badgeClass: 'bg-surface-elevated text-ink-muted border-subtle',
    opacity: 0.72,
  },
};

export interface KnowledgeGraphInspectorProps {
  node: KnowledgeGraphNode;
  nodeById: ReadonlyMap<string, KnowledgeGraphNode>;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onSelectLinkedNode: (targetCourseId: CourseId, targetNodeId: string) => void;
  onJump: (node: KnowledgeGraphNode) => void;
}

export const KnowledgeGraphInspector = memo(function KnowledgeGraphInspector({
  node,
  nodeById,
  onClose,
  onSelectNode,
  onSelectLinkedNode,
  onJump,
}: KnowledgeGraphInspectorProps) {
  const style = STATUS_STYLE[node.status];
  const progressPct = node.totalCount > 0 ? Math.min(100, Math.round((node.completedCount / node.totalCount) * 100)) : 0;

  return (
    <aside
      data-testid="knowledge-graph-inspector"
      aria-label="Selected topic details"
      className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-subtle bg-surface-panel p-4 overflow-y-auto space-y-3.5 shrink-0 max-h-[42vh] lg:max-h-none"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-primary">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: node.accentColor }} aria-hidden="true" />
              {node.courseTitle}
            </span>
            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.badgeClass}`}>
              {style.label}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-ink-primary leading-snug">{node.title}</h3>
          <p className="text-xs text-ink-muted">{node.subtitle}</p>
        </div>
        <button
          type="button"
          aria-label="Close inspector"
          onClick={onClose}
          className="p-1 text-ink-muted hover:text-ink-primary"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {node.totalCount > 0 && (
        <div className="space-y-1.5 rounded-xl border border-subtle bg-surface-elevated/60 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-ink-muted">Topic Progress</span>
            <span className="font-mono text-ink-primary tabular-nums">
              {node.completedCount}/{node.totalCount} ({progressPct}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-canvas">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%`, backgroundColor: node.status === 'mastered' ? 'var(--tone-ok)' : node.accentColor }}
            />
          </div>
        </div>
      )}

      {node.prerequisites.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Prerequisites</div>
          <div className="flex flex-wrap gap-1.5">
            {node.prerequisites.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => onSelectNode(pid)}
                className="rounded-lg border border-subtle bg-surface-elevated px-2 py-1 text-xs text-ink-secondary hover:text-ink-primary transition-colors"
              >
                {nodeById.get(pid)?.shortTitle ?? pid}
              </button>
            ))}
          </div>
        </div>
      )}

      {node.conceptLabels.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            <Sparkles className="w-3 h-3 text-sky-400" aria-hidden="true" />
            <span>Core Concepts</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {node.conceptLabels.map((label) => (
              <span key={label} className="rounded-md border border-subtle bg-surface-canvas px-2 py-0.5 text-[11px] text-ink-secondary">
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      {node.crossCourseLinks.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
            <GitBranch className="w-3 h-3 text-violet-400" aria-hidden="true" />
            <span>Cross-Course Bridges ({node.crossCourseLinks.length})</span>
          </div>
          <div className="space-y-1.5">
            {node.crossCourseLinks.map((link) => (
              <button
                key={`${link.targetNodeId}-${link.label}`}
                type="button"
                onClick={() => onSelectLinkedNode(link.targetCourseId, link.targetNodeId)}
                className="w-full text-left rounded-xl border border-violet-500/25 bg-violet-500/10 hover:bg-violet-500/15 p-2.5 transition-colors space-y-0.5"
              >
                <div className="text-xs font-medium text-violet-200">{link.label}</div>
                <div className="text-[11px] text-ink-secondary leading-relaxed">{link.reason}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <Button
        variant="primary"
        size="sm"
        data-testid="knowledge-graph-jump-btn"
        onClick={() => onJump(node)}
        className="w-full justify-center"
      >
        <span>Jump to Course / Topic</span>
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
      </Button>
    </aside>
  );
});
