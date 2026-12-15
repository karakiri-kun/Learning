import { memo } from 'react';
import type { FoundationLabComponentProps } from './foundationLabRegistry';
import type { EmRowOpsState } from '../../utils/math/emFoundationMissions';

export const EmRowOpsFoundationsLab = memo(function EmRowOpsFoundationsLab({
  ctrl,
}: FoundationLabComponentProps<EmRowOpsState>) {
  const { row2Multiplier: k, rhsBottom: c } = ctrl.value;
  const r2 = [2 + k * 1, 5 + k * 2, 1 + k * -1, 7 + k * 3];
  const bottomRhs = c - 2;

  return (
    <div data-testid="em-row-ops-foundations-lab" className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
        <div className="rounded-lg bg-black/30 border border-white/[0.08] p-3 space-y-1.5">
          <div className="text-[10.5px] uppercase tracking-wider text-rose-300 font-semibold">
            Live Augmented Rows
          </div>
          <div className="text-slate-300">R₁: [ 1   2  −1 |  3 ]</div>
          <div className={r2[0] === 0 ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
            R₂ + ({k})R₁: [ {r2[0]}   {r2[1]}   {r2[2]} |  {r2[3]} ]
          </div>
          <div className={bottomRhs === 0 ? 'text-sky-300' : 'text-rose-300 font-semibold'}>
            R₃ reduced: [ 0   0   0 |  {bottomRhs} ]
          </div>
        </div>

        <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] p-3 space-y-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Row-2 Multiplier k</span>
              <span className="text-rose-200">{k}</span>
            </div>
            <input
              type="range"
              min={-3}
              max={3}
              step={1}
              value={k}
              onChange={(e) => ctrl.onChange({ row2Multiplier: Number(e.target.value), rhsBottom: c })}
              className="w-full accent-rose-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Parameter c</span>
              <span className="text-amber-200">{c}</span>
            </div>
            <input
              type="range"
              min={0}
              max={6}
              step={1}
              value={c}
              onChange={(e) => ctrl.onChange({ row2Multiplier: k, rhsBottom: Number(e.target.value) })}
              className="w-full accent-rose-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
});
