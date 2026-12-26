import { memo, useMemo, useState } from 'react';
import type { CpuPipelineCacheSpec } from '../math/conceptEngine/types';

export type PipelineStageCode = '' | 'IF' | 'ID' | 'EX' | 'MEM' | 'WB' | 'STALL';

export interface PipelineInstructionRow {
  readonly label: string;
  readonly writesReg: string;
  readonly readsReg: string | null;
  readonly stages: readonly PipelineStageCode[];
}

export interface PipelineSimulationResult {
  readonly forwarding: boolean;
  readonly rows: readonly PipelineInstructionRow[];
  readonly totalCycles: number;
  readonly stallCount: number;
  readonly cpi: number;
}

const CANONICAL_INSTRUCTIONS = [
  { label: 'LW  x1, 0(x10)', writesReg: 'x1', readsReg: null, isLoad: true },
  { label: 'ADD x2, x1, x3', writesReg: 'x2', readsReg: 'x1', isLoad: false },
  { label: 'SUB x4, x2, x5', writesReg: 'x4', readsReg: 'x2', isLoad: false },
  { label: 'OR  x6, x4, x7', writesReg: 'x6', readsReg: 'x4', isLoad: false },
] as const;

export function simulateRiscPipeline(forwarding: boolean): PipelineSimulationResult {
  // Each instruction enters IF one cycle after previous instruction's IF (or delayed by stalls)
  const rawTimelines: PipelineStageCode[][] = [];
  let prevIf = 0;
  let prevWriteReady = -1;
  let prevWriteReg: string | null = null;
  let stallCount = 0;

  for (let i = 0; i < CANONICAL_INSTRUCTIONS.length; i += 1) {
    const inst = CANONICAL_INSTRUCTIONS[i];
    const ifCycle = i === 0 ? 0 : prevIf + 1;
    let idCycle = ifCycle + 1;
    const stalls: number[] = [];

    if (inst.readsReg && prevWriteReg === inst.readsReg) {
      // With forwarding: producer ready at end of EX (or MEM for load) -> consumer EX needs it
      // Without forwarding: producer must finish WB before consumer ID reads register file
      while (forwarding ? idCycle + 1 <= prevWriteReady : idCycle <= prevWriteReady) {
        stalls.push(idCycle);
        idCycle += 1;
        stallCount += 1;
      }
    }

    const exCycle = idCycle + 1;
    const memCycle = exCycle + 1;
    const wbCycle = memCycle + 1;
    const row: PipelineStageCode[] = [];
    for (let c = 0; c <= wbCycle; c += 1) row[c] = '';
    row[ifCycle] = 'IF';
    for (const sc of stalls) row[sc] = 'STALL';
    row[idCycle] = 'ID';
    row[exCycle] = 'EX';
    row[memCycle] = 'MEM';
    row[wbCycle] = 'WB';
    rawTimelines.push(row);

    prevIf = ifCycle + stalls.length;
    prevWriteReg = inst.writesReg;
    prevWriteReady = forwarding ? (inst.isLoad ? memCycle : exCycle) : wbCycle;
  }

  const totalCycles = Math.max(...rawTimelines.map((r) => r.length));
  const rows: PipelineInstructionRow[] = CANONICAL_INSTRUCTIONS.map((inst, idx) => {
    const padded = [...rawTimelines[idx]];
    while (padded.length < totalCycles) padded.push('');
    return {
      label: inst.label,
      writesReg: inst.writesReg,
      readsReg: inst.readsReg,
      stages: padded,
    };
  });

  const cpi = Number((totalCycles / CANONICAL_INSTRUCTIONS.length).toFixed(2));
  return { forwarding, rows, totalCycles, stallCount, cpi };
}

export interface CacheTraceStep {
  readonly stepIdx: number;
  readonly address: number;
  readonly hex: string;
  readonly tag: number;
  readonly index: number;
  readonly offset: number;
  readonly hit: boolean;
  readonly setsSnapshot: readonly (readonly (number | null)[])[];
}

export interface CacheSimulationResult {
  readonly mode: 'direct' | '2-way';
  readonly steps: readonly CacheTraceStep[];
  readonly hits: number;
  readonly misses: number;
  readonly hitRatePct: number;
}

export const DEFAULT_CACHE_ADDRESSES: readonly number[] = [
  0x00, 0x10, 0x00, 0x10, 0x04, 0x14, 0x20, 0x00,
];

export function simulateCacheTrace(
  mode: 'direct' | '2-way',
  addresses: readonly number[] = DEFAULT_CACHE_ADDRESSES
): CacheSimulationResult {
  const numSets = mode === 'direct' ? 4 : 2;
  const ways = mode === 'direct' ? 1 : 2;
  const indexBits = mode === 'direct' ? 2 : 1;
  const offsetBits = 2; // 4-byte line

  const sets: (number | null)[][] = Array.from({ length: numSets }, () =>
    Array.from({ length: ways }, () => null)
  );
  const lruClock: number[][] = Array.from({ length: numSets }, () =>
    Array.from({ length: ways }, () => -1)
  );

  let hits = 0;
  let misses = 0;
  const steps: CacheTraceStep[] = [];

  addresses.forEach((address, stepIdx) => {
    const offset = address & ((1 << offsetBits) - 1);
    const index = (address >> offsetBits) & ((1 << indexBits) - 1);
    const tag = address >> (offsetBits + indexBits);

    const setTags = sets[index];
    const hitWay = setTags.indexOf(tag);
    const hit = hitWay !== -1;

    if (hit) {
      hits += 1;
      lruClock[index][hitWay] = stepIdx;
    } else {
      misses += 1;
      const emptyWay = setTags.indexOf(null);
      let targetWay = emptyWay;
      if (targetWay === -1) {
        targetWay = lruClock[index][0] <= (lruClock[index][1] ?? Infinity) ? 0 : 1;
      }
      setTags[targetWay] = tag;
      lruClock[index][targetWay] = stepIdx;
    }

    steps.push({
      stepIdx,
      address,
      hex: `0x${address.toString(16).toUpperCase().padStart(2, '0')}`,
      tag,
      index,
      offset,
      hit,
      setsSnapshot: sets.map((s) => [...s]),
    });
  });

  const hitRatePct = addresses.length > 0 ? Math.round((hits / addresses.length) * 100) : 0;
  return { mode, steps, hits, misses, hitRatePct };
}

interface CpuPipelineCacheLabProps {
  spec?: CpuPipelineCacheSpec;
  onInteract?: () => void;
}

const STAGE_CLASS: Record<PipelineStageCode, string> = {
  '': 'bg-transparent border-transparent text-transparent',
  IF: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
  ID: 'bg-violet-500/20 border-violet-400/50 text-violet-200',
  EX: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
  MEM: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
  WB: 'bg-sky-400/15 border-sky-300/40 text-ink-primary',
  STALL: 'bg-rose-500/20 border-rose-400/60 text-rose-200',
};

export const CpuPipelineCacheLab = memo(function CpuPipelineCacheLab({
  spec,
  onInteract,
}: CpuPipelineCacheLabProps) {
  const [tab, setTab] = useState<'pipeline' | 'cache'>(spec?.defaultTab ?? 'pipeline');
  const [forwarding, setForwarding] = useState(spec?.defaultForwarding ?? true);
  const [activeCycle, setActiveCycle] = useState(4);
  const [cacheMode, setCacheMode] = useState<'direct' | '2-way'>(spec?.defaultCacheMode ?? 'direct');
  const [cacheStep, setCacheStep] = useState(3);

  const pipe = useMemo(() => simulateRiscPipeline(forwarding), [forwarding]);
  const cache = useMemo(() => simulateCacheTrace(cacheMode), [cacheMode]);
  const safeCycle = Math.min(activeCycle, pipe.totalCycles);
  const activeTrace = cache.steps[Math.min(cacheStep, cache.steps.length - 1)];

  const touch = () => onInteract?.();

  return (
    <div
      data-testid="cpu-pipeline-cache-lab"
      className="rounded-xl bg-surface-panel border border-subtle p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-surface-elevated border border-subtle p-0.5 text-xs font-mono">
          <button
            type="button"
            data-testid="cpu-tab-pipeline"
            onClick={() => { setTab('pipeline'); touch(); }}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              tab === 'pipeline'
                ? 'bg-sky-500/25 text-ink-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            5-Stage RISC Pipeline
          </button>
          <button
            type="button"
            data-testid="cpu-tab-cache"
            onClick={() => { setTab('cache'); touch(); }}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              tab === 'cache'
                ? 'bg-sky-500/25 text-ink-primary font-semibold'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Cache Address Trace
          </button>
        </div>

        {tab === 'pipeline' ? (
          <button
            type="button"
            data-testid="cpu-forwarding-toggle"
            onClick={() => { setForwarding((f) => !f); touch(); }}
            className={`px-3 py-1 rounded-full border text-xs font-mono font-semibold transition-colors ${
              forwarding
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
            }`}
          >
            Forwarding: {forwarding ? 'ON' : 'OFF'}
          </button>
        ) : (
          <button
            type="button"
            data-testid="cpu-cache-mode-toggle"
            onClick={() => { setCacheMode((m) => (m === 'direct' ? '2-way' : 'direct')); touch(); }}
            className="px-3 py-1 rounded-full border border-sky-400/50 bg-sky-500/15 text-sky-200 text-xs font-mono font-semibold"
          >
            {cacheMode === 'direct' ? 'Direct-Mapped (4×1)' : '2-Way Set-Assoc (2×2 LRU)'}
          </button>
        )}
      </div>

      {tab === 'pipeline' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => { setActiveCycle((c) => Math.max(1, c - 1)); touch(); }}
                className="px-2 py-1 rounded-md border border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary"
              >
                − Cycle
              </button>
              <span className="px-2 text-ink-primary font-semibold">
                Cycle {safeCycle} / {pipe.totalCycles}
              </span>
              <button
                type="button"
                onClick={() => { setActiveCycle((c) => Math.min(pipe.totalCycles, c + 1)); touch(); }}
                className="px-2 py-1 rounded-md border border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary"
              >
                + Cycle
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-200">
                Stalls: {pipe.stallCount}
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-200">
                CPI: {pipe.cpi.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg bg-surface-elevated border border-subtle p-2.5">
            <table className="w-full text-[11px] font-mono border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-ink-muted pr-2 font-normal">Instruction</th>
                  {Array.from({ length: pipe.totalCycles }, (_, idx) => (
                    <th
                      key={idx}
                      className={`px-1 py-0.5 rounded text-center ${
                        idx + 1 === safeCycle
                          ? 'bg-sky-500/25 text-ink-primary font-semibold'
                          : 'text-ink-muted font-normal'
                      }`}
                    >
                      C{idx + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pipe.rows.map((row) => (
                  <tr key={row.label}>
                    <td className="text-ink-primary whitespace-nowrap pr-2">{row.label}</td>
                    {row.stages.map((st, idx) => (
                      <td
                        key={idx}
                        className={`px-1 py-1 text-center rounded border ${STAGE_CLASS[st]} ${
                          idx + 1 === safeCycle ? 'ring-1 ring-sky-400/70' : ''
                        } ${idx + 1 > safeCycle ? 'opacity-35' : ''}`}
                      >
                        {st === 'STALL' ? 'NOP' : st || '·'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex flex-wrap gap-1">
              {cache.steps.map((st) => (
                <button
                  key={st.stepIdx}
                  type="button"
                  onClick={() => { setCacheStep(st.stepIdx); touch(); }}
                  className={`px-2 py-1 rounded-md border text-[11px] transition-colors ${
                    st.stepIdx === activeTrace.stepIdx
                      ? 'bg-sky-500/25 border-sky-400/60 text-ink-primary font-semibold'
                      : st.hit
                        ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-400/35 text-rose-200'
                  }`}
                >
                  {st.hex}
                </button>
              ))}
            </div>
            <span className="px-2.5 py-1 rounded bg-surface-elevated border border-subtle text-ink-primary">
              Hit Rate: {cache.hits}/{cache.steps.length} ({cache.hitRatePct}%)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Address</div>
              <div className="text-ink-primary font-semibold">{activeTrace.hex}</div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Tag / Index / Off</div>
              <div className="text-sky-200 font-semibold">
                T={activeTrace.tag} · I={activeTrace.index} · O={activeTrace.offset}
              </div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Lookup</div>
              <div className={activeTrace.hit ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                {activeTrace.hit ? 'CACHE HIT' : 'CACHE MISS'}
              </div>
            </div>
            <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
              <div className="text-[11px] text-ink-muted">Hits / Misses</div>
              <div className="text-ink-primary font-semibold">
                {cache.hits}H / {cache.misses}M
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            {activeTrace.setsSnapshot.map((ways, setIdx) => (
              <div
                key={setIdx}
                className={`rounded-lg border p-2 ${
                  setIdx === activeTrace.index
                    ? 'bg-sky-500/15 border-sky-400/60'
                    : 'bg-surface-elevated border-subtle'
                }`}
              >
                <div className="text-[11px] text-ink-muted mb-1">Set {setIdx}</div>
                <div className="flex gap-1.5">
                  {ways.map((tagVal, wayIdx) => (
                    <span
                      key={wayIdx}
                      className="px-2 py-0.5 rounded bg-surface-panel border border-subtle text-ink-primary"
                    >
                      {tagVal === null ? '—' : `Tag ${tagVal}`}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {spec?.focusCaption && (
        <p className="text-xs text-ink-secondary leading-relaxed">{spec.focusCaption}</p>
      )}
    </div>
  );
});

export default CpuPipelineCacheLab;
