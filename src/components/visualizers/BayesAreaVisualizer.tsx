import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { MathProblem } from '../../types/course';
import { parseLiveAnswerCandidate } from '../../utils/visualizers/problemVisualState';
import { BAYES_PRESETS, type BayesLiveState } from '../math/lessonMissions';

type DotKind = 'tp' | 'fn' | 'fp' | 'tn';

interface BayesAreaVisualizerProps {
  activeProblem?: MathProblem;
  draftAnswerText?: string;
  externalStateRequest?: {
    prevalence: number;
    sensitivity: number;
    falsePos: number;
    seq: number;
  } | null;
  onStateChange?: (state: BayesLiveState) => void;
  onSendToAnswer?: (value: string) => void;
}

export const BayesAreaVisualizer = memo(function BayesAreaVisualizer({
  activeProblem,
  draftAnswerText = '',
  externalStateRequest = null,
  onStateChange,
  onSendToAnswer,
}: BayesAreaVisualizerProps = {}) {
  const [viewMode, setViewMode] = useState<'grid' | 'square'>('grid');
  const [prevalencePct, setPrevalencePct] = useState(10);
  const [sensitivityPct, setSensitivityPct] = useState(95);
  const [falsePosPct, setFalsePosPct] = useState(5);
  const [showMore, setShowMore] = useState(false);
  const lastSeqRef = useRef<number>(-1);

  useEffect(() => {
    if (!activeProblem) return;
    const hay = `${activeProblem.title} ${activeProblem.prompt}`.toLowerCase();
    if (/spam|email|filter|phish/.test(hay)) {
      setPrevalencePct(20); setSensitivityPct(92); setFalsePosPct(4);
    } else if (/40%|high|chip|factory/.test(hay)) {
      setPrevalencePct(40); setSensitivityPct(90); setFalsePosPct(10);
    } else {
      setPrevalencePct(1); setSensitivityPct(95); setFalsePosPct(5);
    }
  }, [activeProblem?.id]);

  useEffect(() => {
    if (!externalStateRequest || externalStateRequest.seq === lastSeqRef.current) return;
    lastSeqRef.current = externalStateRequest.seq;
    setPrevalencePct(externalStateRequest.prevalence);
    setSensitivityPct(externalStateRequest.sensitivity);
    setFalsePosPct(externalStateRequest.falsePos);
  }, [externalStateRequest]);

  const draftCandidate = useMemo(() => parseLiveAnswerCandidate(draftAnswerText), [draftAnswerText]);
  const guessPct = useMemo(() => {
    if (!draftCandidate.ok || draftCandidate.value === null) return null;
    const v = draftCandidate.value;
    if (v >= 0 && v <= 1) return v * 100;
    if (v > 1 && v <= 100) return v;
    return null;
  }, [draftCandidate]);

  const pD = prevalencePct / 100;
  const pPosGivenD = sensitivityPct / 100;
  const pPosGivenNotD = falsePosPct / 100;

  const tp = pD * pPosGivenD;
  const fn = pD * (1 - pPosGivenD);
  const fp = (1 - pD) * pPosGivenNotD;
  const tn = (1 - pD) * (1 - pPosGivenNotD);
  const pPos = tp + fp;
  const posterior = pPos > 0 ? tp / pPos : 0;

  // Natural frequency counts out of 1,000 people
  const tpCount = Math.round(tp * 1000);
  const fnCount = Math.max(0, Math.round(pD * 1000) - tpCount);
  const fpCount = Math.round(fp * 1000);
  const tnCount = Math.max(0, 1000 - tpCount - fnCount - fpCount);
  const totalPosCount = tpCount + fpCount;

  useEffect(() => {
    onStateChange?.({ prevalencePct, sensitivityPct, falsePosPct, posterior, tpCount, fpCount });
  }, [falsePosPct, fpCount, onStateChange, posterior, prevalencePct, sensitivityPct, tpCount]);

  // 200-dot grid (20 columns x 10 rows; each dot = 5 people)
  const dots = useMemo<DotKind[]>(() => {
    const totalDots = 200;
    const dDots = Math.max(1, Math.round(pD * totalDots));
    const tpDots = Math.min(dDots, Math.max(tp > 0 ? 1 : 0, Math.round(tp * totalDots)));
    const fnDots = Math.max(0, dDots - tpDots);
    const notDDots = totalDots - dDots;
    const fpDots = Math.min(notDDots, Math.max(fp > 0 ? 1 : 0, Math.round(fp * totalDots)));
    const tnDots = Math.max(0, notDDots - fpDots);

    const out: DotKind[] = [];
    for (let i = 0; i < tpDots; i++) out.push('tp');
    for (let i = 0; i < fnDots; i++) out.push('fn');
    for (let i = 0; i < fpDots; i++) out.push('fp');
    for (let i = 0; i < tnDots; i++) out.push('tn');
    return out;
  }, [pD, tp, fp]);

  // 2D Unit Area Square coordinates (220x150 interior)
  const sqW = 220;
  const sqH = 148;
  const leftW = Math.max(18, Math.min(sqW - 24, pD * sqW));
  const rightW = sqW - leftW;
  const tpH = pPosGivenD * sqH;
  const fpH = pPosGivenNotD * sqH;

  const activePresetId = BAYES_PRESETS.find(
    (p) => p.prevalence === prevalencePct && p.sensitivity === sensitivityPct && p.falsePos === falsePosPct
  )?.id;

  const tpBarPct = Math.max(0, Math.min(100, posterior * 100));
  const fpBarPct = Math.max(0, 100 - tpBarPct);

  return (
    <div data-testid="bayes-area-visualizer" className="space-y-4">
      {/* Calm Header + On-Demand Disclosure */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-sm font-semibold text-[#F5F7FA]">
            Why Positive Tests Can Fool You
          </span>
          <span className="text-[11px] font-mono text-[#7E8799]">
            (2D Bayes Area Square)
          </span>
        </div>

        <button
          type="button"
          aria-expanded={showMore}
          onClick={() => setShowMore((v) => !v)}
          className="text-[11px] text-[#98A1B3] hover:text-white inline-flex items-center gap-1 whitespace-nowrap transition-colors"
        >
          <span>{showMore ? 'Less details' : 'Scenarios & formula'}</span>
          {showMore ? (
            <ChevronUp className="w-3 h-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3 h-3" aria-hidden="true" />
          )}
        </button>
      </div>

      {showMore && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {BAYES_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setPrevalencePct(preset.prevalence);
                  setSensitivityPct(preset.sensitivity);
                  setFalsePosPct(preset.falsePos);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap shrink-0 transition-colors ${
                  activePresetId === preset.id
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.07] hover:bg-white/[0.09]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'grid' ? 'bg-white/[0.14] text-white' : 'text-[#98A1B3] hover:text-white'
              }`}
            >
              1,000-Person Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('square')}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'square' ? 'bg-white/[0.14] text-white' : 'text-[#98A1B3] hover:text-white'
              }`}
            >
              2D Area Square
            </button>
          </div>
        </div>
      )}

      {/* 3 Beginner-First Sliders (Plain English + quiet exam notation) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-3 border-b border-white/[0.06] text-xs">
        <label className="space-y-1">
          <div className="flex justify-between items-baseline gap-2">
            <span className="text-[#F5F7FA] font-medium">How common is it?</span>
            <span className="font-mono tabular-nums text-emerald-300 font-semibold">{prevalencePct.toFixed(1)}%</span>
          </div>
          <div className="text-[10.5px] font-mono text-[#8B92A0] truncate">
            {Math.round(pD * 1000)} / 1,000 sick · P(D)
          </div>
          <input
            type="range"
            min={0.5}
            max={50}
            step={0.5}
            value={prevalencePct}
            onChange={(e) => setPrevalencePct(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between items-baseline gap-2">
            <span className="text-[#F5F7FA] font-medium">Catches sick people</span>
            <span className="font-mono tabular-nums text-sky-300 font-semibold">{sensitivityPct.toFixed(0)}%</span>
          </div>
          <div className="text-[10.5px] font-mono text-[#8B92A0] truncate">
            Sensitivity P(+|D)
          </div>
          <input
            type="range"
            min={50}
            max={99}
            step={1}
            value={sensitivityPct}
            onChange={(e) => setSensitivityPct(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between items-baseline gap-2">
            <span className="text-[#F5F7FA] font-medium">False alarms on healthy</span>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">{falsePosPct.toFixed(1)}%</span>
          </div>
          <div className="text-[10.5px] font-mono text-[#8B92A0] truncate">
            False Pos P(+|¬D)
          </div>
          <input
            type="range"
            min={0.5}
            max={30}
            step={0.5}
            value={falsePosPct}
            onChange={(e) => setFalsePosPct(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      {/* Main Two-Stage Visual Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch min-w-0">
        {/* Stage 1: Full Population (1,000-Person Icon Grid OR Annotated 2D Unit Square) */}
        <div className="min-w-0 rounded-lg bg-[#0B0E14]/90 p-3 flex flex-col justify-between space-y-2.5">
          <div className="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap text-[11px] font-mono">
            <span className="text-[#F5F7FA] font-semibold">
              {viewMode === 'grid' ? 'Step 1 · 1,000 People' : 'Step 1 · Unit Square'}
            </span>
            <span className="text-[#98A1B3] tabular-nums">
              {viewMode === 'grid' ? '1 dot = 5' : `D ${prevalencePct.toFixed(1)}% · ¬D ${(100 - prevalencePct).toFixed(1)}%`}
            </span>
          </div>

          {viewMode === 'grid' ? (
            <svg
              viewBox="0 0 340 176"
              className="w-full h-44"
              role="img"
              aria-label="1,000-person natural frequency population grid showing true positives, false negatives, false positives, and true negatives"
            >
              {dots.map((kind, idx) => {
                // Fill column-by-column so D (sick) forms a clean vertical block on the left!
                const col = Math.floor(idx / 10);
                const row = idx % 10;
                const cx = 14 + col * 16.4;
                const cy = 14 + row * 15.8;
                if (kind === 'tp') {
                  return <circle key={idx} cx={cx} cy={cy} r={5.4} fill="#10B981" stroke="#6EE7B7" strokeWidth={0.8} />;
                }
                if (kind === 'fn') {
                  return <circle key={idx} cx={cx} cy={cy} r={4.8} fill="none" stroke="#10B981" strokeWidth={1.6} />;
                }
                if (kind === 'fp') {
                  return <circle key={idx} cx={cx} cy={cy} r={5.4} fill="#F59E0B" stroke="#FDE68A" strokeWidth={0.8} />;
                }
                return <circle key={idx} cx={cx} cy={cy} r={4.2} fill="#1E2536" stroke="#2D374E" strokeWidth={0.7} />;
              })}
            </svg>
          ) : (
            <svg
              viewBox="0 0 340 184"
              className="w-full h-44"
              role="img"
              aria-label="2D Bayes Unit Area Square with annotated TP, FN, FP, and TN regions"
            >
              <g transform="translate(58, 22)">
                <rect x={0} y={0} width={leftW} height={tpH} fill="rgba(16,185,129,0.58)" stroke="#34D399" strokeWidth={1.2} />
                <rect x={0} y={tpH} width={leftW} height={sqH - tpH} fill="rgba(16,185,129,0.14)" stroke="rgba(255,255,255,0.14)" />
                <rect x={leftW} y={0} width={rightW} height={fpH} fill="rgba(245,158,11,0.52)" stroke="#FBBF24" strokeWidth={1.2} />
                <rect x={leftW} y={fpH} width={rightW} height={sqH - fpH} fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.12)" />

                {/* External left callout for TP so even 1% slivers are crystal clear */}
                <line x1={-4} y1={Math.max(10, tpH / 2)} x2={Math.min(8, leftW / 2)} y2={Math.max(10, tpH / 2)} stroke="#34D399" strokeWidth={1} />
                <text x={-7} y={Math.max(13, tpH / 2 + 3)} textAnchor="end" fill="#6EE7B7" fontSize={9.5} fontFamily="monospace" fontWeight="bold">
                  TP {(tp * 100).toFixed(1)}%
                </text>

                {/* External right callout for FP so thin top strips are always readable */}
                <line x1={sqW - 4} y1={Math.max(8, fpH / 2)} x2={sqW + 6} y2={Math.max(8, fpH / 2)} stroke="#FBBF24" strokeWidth={1} />
                <text x={sqW + 9} y={Math.max(11, fpH / 2 + 3)} textAnchor="start" fill="#FDE68A" fontSize={9.5} fontFamily="monospace" fontWeight="bold">
                  FP {(fp * 100).toFixed(1)}%
                </text>

                {sqH - fpH > 26 && rightW > 70 && (
                  <text x={leftW + rightW / 2} y={fpH + (sqH - fpH) / 2 + 3} textAnchor="middle" fill="#6B7280" fontSize={10} fontFamily="monospace">
                    True Neg {(tn * 100).toFixed(1)}%
                  </text>
                )}

                <text x={leftW / 2} y={-7} textAnchor="middle" fill="#6EE7B7" fontSize={9} fontFamily="monospace">
                  D ({prevalencePct.toFixed(1)}%)
                </text>
                <text x={leftW + rightW / 2} y={-7} textAnchor="middle" fill="#9CA3AF" fontSize={9} fontFamily="monospace">
                  ¬D ({(100 - prevalencePct).toFixed(1)}%)
                </text>
              </g>
            </svg>
          )}

          {/* Plain-English Legend */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] font-mono text-[#98A1B3] pt-1.5 border-t border-white/[0.06]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-emerald-300 truncate">Sick caught ({tpCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
              <span className="text-amber-300 truncate">False alarm ({fpCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-emerald-500 shrink-0" />
              <span className="truncate">Sick missed ({fnCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#273043] shrink-0" />
              <span className="truncate">Healthy ({tnCount})</span>
            </span>
          </div>
        </div>

        {/* Stage 2: Filtered Positive-Test Pool (The Bayes Posterior!) */}
        <div className="min-w-0 flex flex-col justify-between space-y-3.5 py-1">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap text-[11px] font-mono">
              <span className="text-[#F5F7FA] font-semibold">Step 2 · Positive (+) Only</span>
              <span className="text-[#98A1B3] tabular-nums">{totalPosCount} / 1,000 flagged</span>
            </div>

            {/* Live plain-English arithmetic story */}
            <p className="text-xs text-[#C6CDD9] leading-relaxed">
              Ignore the {tnCount + fnCount} negative tests. Among the{' '}
              <span className="text-[#F5F7FA] font-semibold">{totalPosCount} people who tested positive</span>,{' '}
              <span className="text-emerald-300 font-semibold">{tpCount}</span> are truly sick and{' '}
              <span className="text-amber-300 font-semibold">{fpCount}</span> are healthy false alarms.
            </p>

            {/* Proportional Split Bar of Flagged Positive Pool with Live Guess Needle */}
            <div className="space-y-1.5">
              <div className="h-9 w-full rounded-lg overflow-hidden flex border border-white/[0.1] bg-[#0B0E14] relative">
                <div
                  className="h-full bg-emerald-500/80 flex items-center justify-center text-[11px] font-mono font-bold text-emerald-950 transition-all duration-150 overflow-hidden whitespace-nowrap"
                  style={{ width: `${tpBarPct}%` }}
                >
                  {tpBarPct >= 18 ? `${tpBarPct.toFixed(0)}% Real` : ''}
                </div>
                <div
                  className="h-full bg-amber-500/75 flex items-center justify-center text-[11px] font-mono font-bold text-amber-950 transition-all duration-150 overflow-hidden whitespace-nowrap"
                  style={{ width: `${fpBarPct}%` }}
                >
                  {fpBarPct >= 22 ? `${fpBarPct.toFixed(0)}% False` : ''}
                </div>
                {guessPct !== null && (
                  <div
                    title={`Your typed guess: ${guessPct.toFixed(1)}%`}
                    className="absolute top-0 bottom-0 w-0.5 bg-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.9)] transition-all duration-150"
                    style={{ left: `${Math.max(1, Math.min(99, guessPct))}%` }}
                  />
                )}
              </div>
              <div className="flex justify-between gap-2 flex-wrap text-[11px] font-mono tabular-nums">
                <span className="text-emerald-300">{tpCount} real ({(tp * 100).toFixed(2)}%)</span>
                <span className="text-amber-300">{fpCount} false ({(fp * 100).toFixed(2)}%)</span>
              </div>
            </div>
          </div>

          {/* Dominant Posterior Anchor */}
          <div className="pt-3 border-t border-white/[0.08] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-emerald-300 font-medium">
                Chance you are actually sick if you test positive
              </div>
              {onSendToAnswer && activeProblem?.answerSpec.kind === 'numeric' && (
                <button
                  type="button"
                  onClick={() => onSendToAnswer(posterior.toFixed(4))}
                  className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-mono text-emerald-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Use {posterior.toFixed(3)}</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex items-baseline gap-x-2.5 gap-y-0.5 flex-wrap">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#F5F7FA]">
                {(posterior * 100).toFixed(1)}%
              </span>
              <span className="text-xs font-mono text-[#D1D7E2] tabular-nums">
                = {tpCount} real ÷ {totalPosCount} positive
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#8B92A0] tabular-nums">
              Posterior P(D | +) = {(tp * 100).toFixed(2)}% ÷ {(pPos * 100).toFixed(2)}%
            </div>
          </div>

          {showMore && (
            <p className="text-xs text-[#98A1B3] leading-relaxed pt-2 border-t border-white/[0.06]">
              {posterior < 0.5 ? (
                <>
                  <span className="text-amber-300 font-medium">Why it feels backwards:</span> there are so many healthy
                  people ({1000 - Math.round(pD * 1000)}) that even a {falsePosPct.toFixed(1)}% mistake rate creates{' '}
                  <span className="text-[#F5F7FA] font-medium">{fpCount}</span> false alarms — outnumbering the{' '}
                  <span className="text-emerald-300 font-medium">{tpCount}</span> real cases.
                </>
              ) : (
                <>
                  <span className="text-emerald-300 font-medium">Common condition flips the odds:</span> because{' '}
                  {prevalencePct.toFixed(0)}% of people have it, real catches ({tpCount}) now outweigh false alarms (
                  {fpCount}).
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Explicit Variable Definitions + Live Formula Substitution (shown on request) */}
      {showMore && (
        <div
          data-testid="bayes-formula-breakdown"
          className="pt-3 border-t border-white/[0.08] space-y-2 text-xs min-w-0"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-semibold text-[#F5F7FA]">
              Formula &amp; Variable Definitions (Live Numbers)
            </span>
            <span className="text-[11px] font-mono text-[#8B92A0]">
              D = sick · ¬D = healthy · + = positive test · | = &ldquo;given&rdquo;
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 font-mono text-[11.5px] tabular-nums">
            <div className="text-[#D1D7E2]">
              <span className="text-emerald-300 font-semibold">TP</span> (True Pos, sick &amp; +) ={' '}
              <span className="text-[#98A1B3]">P(D)·P(+|D)</span> = {prevalencePct.toFixed(1)}% × {sensitivityPct}% ={' '}
              <strong className="text-emerald-300">{(tp * 100).toFixed(2)}%</strong>
            </div>
            <div className="text-[#D1D7E2]">
              <span className="text-amber-300 font-semibold">FP</span> (False Pos, healthy &amp; +) ={' '}
              <span className="text-[#98A1B3]">P(¬D)·P(+|¬D)</span> = {(100 - prevalencePct).toFixed(1)}% ×{' '}
              {falsePosPct.toFixed(1)}% = <strong className="text-amber-300">{(fp * 100).toFixed(2)}%</strong>
            </div>
            <div className="text-[#98A1B3]">
              <span className="text-[#D1D7E2]">FN</span> (False Neg, sick &amp; −) = P(D)·(1−P(+|D)) ={' '}
              {(fn * 100).toFixed(2)}%
            </div>
            <div className="text-[#98A1B3]">
              <span className="text-[#D1D7E2]">TN</span> (True Neg, healthy &amp; −) = P(¬D)·(1−P(+|¬D)) ={' '}
              {(tn * 100).toFixed(2)}%
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.07] font-mono text-[11.5px] leading-relaxed text-[#D1D7E2] tabular-nums">
            <span className="text-sky-300 font-semibold">Bayes&apos; Rule:</span>{' '}
            P(D | +) = TP ÷ (TP + FP) = {(tp * 100).toFixed(2)}% ÷ ({(tp * 100).toFixed(2)}% + {(fp * 100).toFixed(2)}%) ={' '}
            {(tp * 100).toFixed(2)}% ÷ {(pPos * 100).toFixed(2)}% ={' '}
            <strong className="text-emerald-300">{(posterior * 100).toFixed(1)}%</strong>
          </div>
        </div>
      )}
    </div>
  );
});
