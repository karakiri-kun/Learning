import { memo, useMemo, useState } from 'react';

/**
 * Interactive LED Series Resistor & H-Bridge PWM Driver Visualizer for EL3012 Topic 3 (mp-m3).
 */
export const IoDriverVisualizer = memo(function IoDriverVisualizer({
  onSendToAnswer,
}: {
  onSendToAnswer?: (value: string) => void;
}) {
  const [tab, setTab] = useState<'led' | 'pwm'>('led');
  const [vGpio, setVGpio] = useState(3.3);
  const [vF, setVF] = useState(2.0);
  const [iMa, setIMa] = useState(10);
  const [vSupply, setVSupply] = useState(12);
  const [dutyPct, setDutyPct] = useState(75);

  const rOhm = Math.max(0, (vGpio - vF) / (iMa / 1000));
  const vAvg = (dutyPct / 100) * vSupply;
  const pinOverloaded = iMa > 40;

  return (
    <div data-testid="mp-io-driver-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
          {tab === 'led' ? 'LED Series Resistor & GPIO Current Limit Lab' : 'H-Bridge PWM Average Motor Voltage Lab'}
        </div>
        <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08] text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setTab('led')}
            className={`px-2.5 py-1 rounded-md ${tab === 'led' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            LED / BJT Limit
          </button>
          <button
            type="button"
            onClick={() => setTab('pwm')}
            className={`px-2.5 py-1 rounded-md ${tab === 'pwm' ? 'bg-cyan-500/25 text-cyan-100' : 'text-[var(--text-muted)]'}`}
          >
            H-Bridge PWM
          </button>
        </div>
      </div>

      {tab === 'led' ? (
        <div className="space-y-3 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">V<sub>GPIO</sub>: {vGpio.toFixed(1)} V</div>
              <input type="range" min={3.0} max={5.0} step={0.1} value={vGpio} onChange={(e) => setVGpio(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">LED Drop V<sub>F</sub>: {vF.toFixed(1)} V</div>
              <input type="range" min={1.6} max={2.4} step={0.1} value={vF} onChange={(e) => setVF(Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
            <label className="space-y-1">
              <div className={pinOverloaded ? 'text-rose-300 font-semibold' : 'text-[var(--text-secondary)]'}>
                Target I<sub>LED</sub>: {iMa} mA {pinOverloaded && '(>40 mA! Use BJT)'}
              </div>
              <input type="range" min={5} max={60} step={5} value={iMa} onChange={(e) => setIMa(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3">
            <span>
              R<sub>LED</sub> = ({vGpio.toFixed(1)} − {vF.toFixed(1)}) / {(iMa / 1000).toFixed(3)} A ={' '}
              <strong className="text-cyan-200">{rOhm.toFixed(0)} Ω</strong>
            </span>
            {onSendToAnswer && (
              <button type="button" onClick={() => onSendToAnswer(rOhm.toFixed(0))} className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]">
                Use {rOhm.toFixed(0)} Ω
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">Motor Rail V<sub>supply</sub>: {vSupply} V</div>
              <input type="range" min={6} max={24} step={6} value={vSupply} onChange={(e) => setVSupply(Number(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="space-y-1">
              <div className="text-[var(--text-secondary)]">PWM Duty Cycle D: {dutyPct}%</div>
              <input type="range" min={10} max={90} step={5} value={dutyPct} onChange={(e) => setDutyPct(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
          </div>
          <svg viewBox="0 0 320 56" className="w-full h-14 rounded-lg bg-black/30 border border-white/[0.06]" role="img" aria-label="PWM square wave and average DC voltage">
            {[0, 1, 2].map((cycle) => {
              const x0 = 16 + cycle * 96;
              const onW = (dutyPct / 100) * 96;
              return (
                <path
                  key={cycle}
                  d={`M ${x0} 44 L ${x0} 12 L ${x0 + onW} 12 L ${x0 + onW} 44 L ${x0 + 96} 44`}
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2"
                />
              );
            })}
            <line
              x1="12"
              y1={44 - (dutyPct / 100) * 32}
              x2="308"
              y2={44 - (dutyPct / 100) * 32}
              stroke="#34D399"
              strokeDasharray="4 3"
              strokeWidth="1.5"
            />
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/[0.07] p-3">
            <span>
              V<sub>avg</sub> = ({(dutyPct / 100).toFixed(2)}) × {vSupply} V = <strong className="text-emerald-200">{vAvg.toFixed(2)} V</strong>
            </span>
            {onSendToAnswer && (
              <button type="button" onClick={() => onSendToAnswer(vAvg.toFixed(2))} className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px]">
                Use {vAvg.toFixed(2)} V
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

/**
 * Interactive Bilinear 1st-Order LPF Visualizer for EL3012 Topic 7 (mp-m7):
 * maps z^-1 directly to C variable x_prev and shows alpha -> b0 -> difference equation.
 */
export const BilinearFsmVisualizer = memo(function BilinearFsmVisualizer({
  onSendToAnswer,
}: {
  onSendToAnswer?: (value: string) => void;
}) {
  const [wc, setWc] = useState(100);
  const [tsMs, setTsMs] = useState(10);

  const ts = tsMs / 1000;
  const alpha = (wc * ts) / 2;
  const b0 = alpha / (1 + alpha);
  const a1 = (alpha - 1) / (1 + alpha);

  return (
    <div data-testid="mp-bilinear-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-3.5 text-xs font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
          Bilinear 1st-Order LPF (z⁻¹ = x_prev in C)
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">α = ω<sub>c</sub>·T<sub>s</sub>/2 → b₀ = α/(1+α)</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Cutoff ω<sub>c</sub>: {wc} rad/s</div>
          <input type="range" min={20} max={250} step={10} value={wc} onChange={(e) => setWc(Number(e.target.value))} className="w-full accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="text-[var(--text-secondary)]">Sample Period T<sub>s</sub>: {tsMs} ms ({(1000 / tsMs).toFixed(0)} Hz)</div>
          <input type="range" min={2} max={25} step={1} value={tsMs} onChange={(e) => setTsMs(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
      </div>

      <div className="rounded-lg bg-black/30 border border-white/[0.07] p-3 space-y-1.5">
        <div className="text-[var(--text-secondary)]">
          α = ({wc} × {ts.toFixed(3)}) / 2 = <strong className="text-amber-200">{alpha.toFixed(3)}</strong> · b₀ ={' '}
          <strong className="text-cyan-200">{b0.toFixed(3)}</strong> · a₁ ={' '}
          <strong className="text-violet-200">{a1.toFixed(3)}</strong>
        </div>
        <div className="text-[11px] text-emerald-200">
          C code: y = {b0.toFixed(3)}f * (x + x_prev) - ({a1.toFixed(3)}f) * y_prev;
        </div>
      </div>

      {onSendToAnswer && (
        <button type="button" onClick={() => onSendToAnswer(b0.toFixed(3))} className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px]">
          Use b₀ = {b0.toFixed(3)}
        </button>
      )}
    </div>
  );
});

/**
 * Compact 2-task preemptive Rate-Monotonic Gantt timeline across 1 hyperperiod H (capped at 40 slots).
 */
export const RtosGanttTimeline = memo(function RtosGanttTimeline({
  c1,
  t1,
  c2,
  t2,
  hyperperiod,
}: {
  c1: number;
  t1: number;
  c2: number;
  t2: number;
  hyperperiod: number;
}) {
  const slots = useMemo(() => {
    const horizon = Math.min(hyperperiod, 40);
    const out: Array<'T1' | 'T2' | 'idle'> = [];
    let rem1 = 0;
    let rem2 = 0;
    const t1Higher = t1 <= t2;
    for (let tick = 0; tick < horizon; tick++) {
      if (tick % t1 === 0) rem1 += c1;
      if (tick % t2 === 0) rem2 += c2;
      if (t1Higher) {
        if (rem1 > 0) { rem1--; out.push('T1'); }
        else if (rem2 > 0) { rem2--; out.push('T2'); }
        else out.push('idle');
      } else {
        if (rem2 > 0) { rem2--; out.push('T2'); }
        else if (rem1 > 0) { rem1--; out.push('T1'); }
        else out.push('idle');
      }
    }
    return out;
  }, [c1, c2, hyperperiod, t1, t2]);

  return (
    <div data-testid="mp-rtos-gantt" className="space-y-1.5">
      <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--text-muted)]">
        <span>Preemptive RM Gantt (0..{slots.length} ms{hyperperiod > 40 ? ` of H=${hyperperiod} ms` : ''})</span>
        <span className="flex items-center gap-2">
          <span className="text-cyan-300">■ Task 1 (T₁={t1} ms)</span>
          <span className="text-emerald-300">■ Task 2 (T₂={t2} ms)</span>
          <span className="text-white/30">■ Idle</span>
        </span>
      </div>
      <div className="flex gap-0.5 h-5 rounded overflow-hidden bg-black/30 p-0.5 border border-white/[0.06]">
        {slots.map((s, idx) => (
          <div
            key={idx}
            title={`t=${idx} ms: ${s}`}
            className={`flex-1 rounded-[2px] ${
              s === 'T1' ? 'bg-cyan-400/80' : s === 'T2' ? 'bg-emerald-400/75' : 'bg-white/[0.06]'
            }`}
          />
        ))}
      </div>
    </div>
  );
});
