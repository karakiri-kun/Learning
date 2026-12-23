import type { MathVisualizerKind } from '../../types/course';
import {
  renderLinalgSpecimenSvg,
  resolveLinalgSpecimenKey,
} from './specimens/linalgSpecimenSvgs';
import {
  renderSignalsSpecimenSvg,
  resolveSignalsSpecimenKey,
} from './specimens/signalsSpecimenSvgs';
import {
  renderMicroprocessorSpecimenSvg,
  resolveMicroprocessorSpecimenKey,
} from './specimens/microprocessorSpecimenSvgs';
import {
  renderEngMathSpecimenSvg,
  resolveEngMathSpecimenKey,
} from './specimens/engMathSpecimenSvgs';
import {
  renderIeeeExtendedSpecimenSvg,
  resolveIeeeExtendedSpecimenKey,
} from './specimens/ieeeExtendedSpecimenSvgs';
import {
  renderGermanSpecimenSvg,
  resolveGermanSpecimenKey,
} from './specimens/germanReadingSpecimenSvgs';

function IeeeBitsSvg() {
  const exp = ['0', '1', '1', '1', '1', '1', '0', '1'];
  const frac = ['1', '0', '0', '0', '0', '0'];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <text x="18" y="28" fill="#FB7185" fillOpacity="0.85" fontSize="8.5" fontFamily="ui-monospace, monospace">S</text>
      <text x="42" y="28" fill="#FBBF24" fillOpacity="0.85" fontSize="8.5" fontFamily="ui-monospace, monospace">EXPONENT (8b)</text>
      <text x="194" y="28" fill="var(--course-accent)" fillOpacity="0.9" fontSize="8.5" fontFamily="ui-monospace, monospace">FRACTION</text>
      <g transform="translate(14, 35)">
        <rect width="18" height="26" rx="4" fill="#FB7185" fillOpacity="0.16" stroke="#FB7185" strokeOpacity="0.6" />
        <text x="9" y="17" textAnchor="middle" fill="#FDA4AF" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">0</text>
      </g>
      {exp.map((b, i) => (
        <g key={`e-${i}`} transform={`translate(${40 + i * 18}, 35)`}>
          <rect width="15" height="26" rx="3.5" fill="#FBBF24" fillOpacity={b === '1' ? '0.18' : '0.05'} stroke="#FBBF24" strokeOpacity={b === '1' ? '0.55' : '0.22'} />
          <text x="7.5" y="17" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">{b}</text>
        </g>
      ))}
      {frac.map((b, i) => (
        <g key={`f-${i}`} transform={`translate(${192 + i * 18}, 35)`}>
          <rect width="15" height="26" rx="3.5" fill="var(--course-accent)" fillOpacity={b === '1' ? '0.22' : '0.05'} stroke="var(--course-accent)" strokeOpacity={b === '1' ? '0.65' : '0.22'} />
          <text x="7.5" y="17" textAnchor="middle" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace">{b}</text>
        </g>
      ))}
      <path d="M14 75H304" stroke="currentColor" strokeOpacity="0.08" />
      <text x="14" y="94" fill="currentColor" fillOpacity="0.65" fontSize="10" fontFamily="ui-monospace, monospace">1.5 × 2^(125 − 127)</text>
      <text x="304" y="94" textAnchor="end" fill="var(--course-accent)" fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">= 0.375</text>
    </svg>
  );
}

function IeeeFormatsCompareSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <text x="20" y="25" fill="currentColor" fillOpacity="0.72" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">binary32 (single)</text>
      <text x="300" y="25" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">~7 digits</text>
      <rect x="20" y="32" width="16" height="18" rx="3" fill="#FB7185" fillOpacity="0.22" stroke="#FB7185" strokeOpacity="0.65" />
      <rect x="39" y="32" width="66" height="18" rx="3" fill="#FBBF24" fillOpacity="0.2" stroke="#FBBF24" strokeOpacity="0.6" />
      <rect x="108" y="32" width="112" height="18" rx="3" fill="var(--course-accent)" fillOpacity="0.2" stroke="var(--course-accent)" strokeOpacity="0.6" />
      <text x="28" y="44" textAnchor="middle" fill="#FDA4AF" fontSize="8.5" fontFamily="ui-monospace, monospace">1</text>
      <text x="72" y="44" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">8b exp</text>
      <text x="164" y="44" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">23b frac</text>
      <text x="20" y="72" fill="currentColor" fillOpacity="0.72" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">binary64 (double)</text>
      <text x="300" y="72" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">~16 digits</text>
      <rect x="20" y="79" width="16" height="18" rx="3" fill="#FB7185" fillOpacity="0.22" stroke="#FB7185" strokeOpacity="0.65" />
      <rect x="39" y="79" width="76" height="18" rx="3" fill="#FBBF24" fillOpacity="0.2" stroke="#FBBF24" strokeOpacity="0.6" />
      <rect x="118" y="79" width="182" height="18" rx="3" fill="var(--course-accent)" fillOpacity="0.22" stroke="var(--course-accent)" strokeOpacity="0.65" />
      <text x="28" y="91" textAnchor="middle" fill="#FDA4AF" fontSize="8.5" fontFamily="ui-monospace, monospace">1</text>
      <text x="77" y="91" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">11b exp</text>
      <text x="209" y="91" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">52b fraction (bias 1023)</text>
    </svg>
  );
}

function IeeeSubnormalSvg() {
  const subTicks = [26, 44, 62, 80, 98, 116, 134];
  const normTicks = [152, 176, 200, 236, 284];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <rect x="24" y="34" width="128" height="44" rx="6" fill="#FBBF24" fillOpacity="0.08" stroke="#FBBF24" strokeOpacity="0.24" strokeDasharray="3 3" />
      <path d="M22 64H298" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
      {subTicks.map((x) => (
        <g key={x}>
          <line x1={x} y1="53" x2={x} y2="75" stroke="#FBBF24" strokeWidth="1.5" strokeOpacity="0.85" />
          <circle cx={x} cy="64" r="2.2" fill="#FBBF24" />
        </g>
      ))}
      {normTicks.map((x) => (
        <g key={x}>
          <line x1={x} y1="46" x2={x} y2="82" stroke="var(--course-accent)" strokeWidth="1.8" />
          <circle cx={x} cy="64" r="3" fill="var(--course-accent)" />
        </g>
      ))}
      <text x="26" y="25" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">SUBNORMAL (E = 0, uniform ULP)</text>
      <text x="296" y="25" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">NORMAL (2× step)</text>
      <text x="26" y="96" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">0</text>
      <text x="152" y="96" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">2^e_min</text>
    </svg>
  );
}

function IeeeSpecialRoundingSvg({ isSpecial }: { isSpecial: boolean }) {
  if (isSpecial) {
    const rows = [
      { label: 'E = 0, f = 0', val: '±0.0', color: '#94A3B8' },
      { label: 'E = max, f = 0', val: '±∞', color: 'var(--course-accent)' },
      { label: 'E = max, f ≠ 0', val: 'qNaN / sNaN', color: '#FB7185' },
    ];
    return (
      <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
        {rows.map((r, i) => (
          <g key={r.label} transform={`translate(22, ${18 + i * 30})`}>
            <rect width="276" height="23" rx="5" fill="currentColor" fillOpacity="0.035" stroke="currentColor" strokeOpacity="0.1" />
            <text x="12" y="15" fill="currentColor" fillOpacity="0.72" fontSize="9.5" fontFamily="ui-monospace, monospace">{r.label}</text>
            <text x="264" y="15" textAnchor="end" fill={r.color} fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">{r.val}</text>
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M36 62H284" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
      <circle cx="72" cy="62" r="5" fill="var(--course-accent)" />
      <circle cx="248" cy="62" r="4" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeOpacity="0.5" />
      <circle cx="160" cy="62" r="4.5" fill="#FBBF24" />
      <path d="M156 50 C130 30 98 30 77 50" stroke="var(--course-accent)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M84 49L76 51L78 43" stroke="var(--course-accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="72" y="84" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">...10 (even)</text>
      <text x="160" y="84" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">exact tie</text>
      <text x="248" y="84" textAnchor="middle" fill="currentColor" fillOpacity="0.5" fontSize="9.5" fontFamily="ui-monospace, monospace">...11 (odd)</text>
      <text x="160" y="24" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9" fontFamily="ui-monospace, monospace">roundTiesToEven (default)</text>
    </svg>
  );
}

function IeeeFmaSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <rect x="20" y="24" width="112" height="28" rx="6" fill="currentColor" fillOpacity="0.04" stroke="#FB7185" strokeOpacity="0.45" />
      <text x="76" y="42" textAnchor="middle" fill="#FDA4AF" fontSize="9.5" fontFamily="ui-monospace, monospace">fl(a·b) → +c</text>
      <text x="150" y="42" fill="#FB7185" fontSize="9" fontFamily="ui-monospace, monospace">2 roundings</text>
      <rect x="20" y="66" width="142" height="30" rx="6" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeOpacity="0.65" />
      <text x="91" y="85" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">fma(a, b, c) = fl(ab+c)</text>
      <text x="180" y="85" fill="#34D399" fontSize="9" fontFamily="ui-monospace, monospace">1 rounding · exact</text>
      <path d="M262 24V96" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 3" />
      <text x="291" y="42" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">Pmin</text>
      <text x="291" y="60" textAnchor="middle" fill="currentColor" fillOpacity="0.72" fontSize="8.5" fontFamily="ui-monospace, monospace">f32 → 9</text>
      <text x="291" y="76" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">f64 → 17</text>
    </svg>
  );
}

function IeeeExceptionsSvg() {
  const flags = [
    { label: 'INV', active: true, color: '#FB7185' },
    { label: 'DZ', active: false, color: '#F59E0B' },
    { label: 'OFL', active: true, color: '#FBBF24' },
    { label: 'UFL', active: false, color: '#38BDF8' },
    { label: 'INX', active: true, color: '#A78BFA' },
  ];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <text x="160" y="25" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9" fontFamily="ui-monospace, monospace">STICKY FPU STATUS REGISTER (Clause 7)</text>
      {flags.map((flag, i) => (
        <g key={flag.label} transform={`translate(${24 + i * 56}, 38)`}>
          <rect width="48" height="36" rx="6" fill={flag.active ? flag.color : 'currentColor'} fillOpacity={flag.active ? '0.18' : '0.04'} stroke={flag.active ? flag.color : 'currentColor'} strokeOpacity={flag.active ? '0.7' : '0.18'} />
          <text x="24" y="16" textAnchor="middle" fill={flag.active ? flag.color : 'currentColor'} fillOpacity={flag.active ? '1' : '0.45'} fontSize="8.5" fontFamily="ui-monospace, monospace" fontWeight="600">{flag.label}</text>
          <text x="24" y="29" textAnchor="middle" fill="currentColor" fillOpacity={flag.active ? '0.92' : '0.35'} fontSize="10" fontFamily="ui-monospace, monospace">{flag.active ? '1' : '0'}</text>
        </g>
      ))}
      <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">sticky OR semantics · max 2 flags per operation</text>
    </svg>
  );
}

function IeeeDecimalSvg() {
  const digits = ['d₂', 'd₁', 'd₀'];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <text x="160" y="25" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="9" fontFamily="ui-monospace, monospace">RADIX β = 10 · 3 DIGITS ⇄ 10-BIT DECLET</text>
      {digits.map((d, i) => (
        <g key={d} transform={`translate(${34 + i * 38}, 42)`}>
          <rect width="30" height="32" rx="5" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeOpacity="0.6" />
          <text x="15" y="20" textAnchor="middle" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">{d}</text>
        </g>
      ))}
      <path d="M150 58H182" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M175 53L183 58L175 63" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="194" y="42" width="94" height="32" rx="6" fill="#FBBF24" fillOpacity="0.14" stroke="#FBBF24" strokeOpacity="0.55" />
      <text x="241" y="62" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">10-bit DPD</text>
      <text x="160" y="96" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">0.1 + 0.2 = 0.3 exactly · 1000 &lt; 1024</text>
    </svg>
  );
}

function ProbabilityTreeSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M44 60L138 30M44 60L138 90M138 30L248 18M138 30L248 44M138 90L248 76M138 90L248 102" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.4" />
      <path d="M44 60L138 30L248 18" stroke="var(--course-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="60" r="4" fill="currentColor" fillOpacity="0.7" />
      <circle cx="138" cy="30" r="4.5" fill="var(--course-accent)" />
      <circle cx="138" cy="90" r="3.5" fill="currentColor" fillOpacity="0.35" />
      <circle cx="248" cy="18" r="4.5" fill="var(--course-accent)" />
      <circle cx="248" cy="44" r="3" fill="currentColor" fillOpacity="0.3" />
      <circle cx="248" cy="76" r="3" fill="currentColor" fillOpacity="0.3" />
      <circle cx="248" cy="102" r="3" fill="currentColor" fillOpacity="0.3" />
      <text x="76" y="38" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">P(A)</text>
      <text x="176" y="18" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">P(B|A)</text>
      <text x="258" y="21" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">A∩B</text>
      <text x="258" y="105" fill="currentColor" fillOpacity="0.45" fontSize="9" fontFamily="ui-monospace, monospace">Aᶜ∩Bᶜ</text>
    </svg>
  );
}

function DiscreteCdfStepsSvg() {
  const steps = [
    { x1: 30, x2: 88, y: 92 },
    { x1: 88, x2: 146, y: 74 },
    { x1: 146, x2: 204, y: 48 },
    { x1: 204, x2: 262, y: 28 },
    { x1: 262, x2: 296, y: 22 },
  ];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M26 94H298M30 16V98" stroke="currentColor" strokeOpacity="0.16" />
      <path d="M30 22H296" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 3" />
      {steps.map((s, idx) => (
        <g key={s.x1}>
          {idx > 0 && (
            <line x1={s.x1} y1={steps[idx - 1].y} x2={s.x1} y2={s.y} stroke="var(--course-accent)" strokeOpacity="0.32" strokeDasharray="2.5 2.5" />
          )}
          <line x1={s.x1} y1={s.y} x2={s.x2} y2={s.y} stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
          {idx > 0 && <circle cx={s.x1} cy={s.y} r="3" fill="var(--course-accent)" />}
          {idx < steps.length - 1 && (
            <circle cx={s.x2} cy={s.y} r="2.8" fill="#0B0D11" stroke="var(--course-accent)" strokeWidth="1.4" />
          )}
        </g>
      ))}
      <text x="38" y="25" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">1.0</text>
      <text x="164" y="110" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">CDF · F_X(x) = P(X ≤ x)</text>
    </svg>
  );
}

function ProbabilityPmfSvg() {
  const bars = [14, 34, 62, 74, 52, 28, 12];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M24 94H296" stroke="currentColor" strokeOpacity="0.18" />
      {bars.map((h, i) => (
        <g key={i} transform={`translate(${44 + i * 34}, ${94 - h})`}>
          <rect width="18" height={h} rx="3" fill="var(--course-accent)" fillOpacity={i === 3 ? '0.45' : '0.18'} stroke="var(--course-accent)" strokeOpacity={i === 3 ? '0.9' : '0.45'} />
        </g>
      ))}
      <text x="160" y="110" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">PMF · Binomial / Poisson</text>
    </svg>
  );
}

function ProbabilityPdfSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M20 94H300" stroke="currentColor" strokeOpacity="0.16" />
      <path d="M160 20V94" stroke="currentColor" strokeOpacity="0.16" strokeDasharray="3 3" />
      <path d="M204 58 C220 74 238 88 268 92 L296 94 L204 94 Z" fill="var(--course-accent)" fillOpacity="0.24" />
      <path d="M24 94 C68 93 96 86 118 54 C134 32 146 22 160 22 C174 22 186 32 202 54 C224 86 252 93 296 94" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="204" cy="57" r="3.5" fill="var(--course-accent)" />
      <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.48" fontSize="9" fontFamily="ui-monospace, monospace">μ</text>
      <text x="206" y="109" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">+1σ</text>
      <text x="242" y="44" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">P(X &gt; x)</text>
    </svg>
  );
}

function BivariateSupportSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M56 96H268M56 16V96" stroke="currentColor" strokeOpacity="0.2" />
      <polygon points="82,92 224,92 224,24" fill="var(--course-accent)" fillOpacity="0.15" stroke="var(--course-accent)" strokeOpacity="0.7" strokeWidth="1.6" />
      <ellipse cx="176" cy="68" rx="34" ry="15" transform="rotate(-16 176 68)" stroke="var(--course-accent)" strokeOpacity="0.45" strokeDasharray="3 2" />
      <ellipse cx="176" cy="68" rx="18" ry="8" transform="rotate(-16 176 68)" fill="var(--course-accent)" fillOpacity="0.22" stroke="var(--course-accent)" />
      <text x="258" y="106" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">x</text>
      <text x="44" y="24" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">y</text>
      <text x="88" y="34" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">∬ f_XY(x,y) dx dy = 1</text>
    </svg>
  );
}

function CorrelationSvg() {
  const pts = [
    [82, 86], [96, 76], [114, 78], [128, 66], [142, 62], [156, 56],
    [168, 60], [182, 48], [198, 46], [212, 38], [228, 36], [242, 28],
  ];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M52 96H276M52 16V96" stroke="currentColor" strokeOpacity="0.18" />
      <ellipse cx="162" cy="58" rx="92" ry="18" transform="rotate(-21 162 58)" fill="var(--course-accent)" fillOpacity="0.09" stroke="var(--course-accent)" strokeOpacity="0.4" />
      <line x1="74" y1="90" x2="252" y2="24" stroke="var(--course-accent)" strokeWidth="1.7" strokeDasharray="4 3" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill="var(--course-accent)" fillOpacity="0.85" />
      ))}
      <text x="268" y="90" textAnchor="end" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">ρ = +0.84</text>
    </svg>
  );
}

function DerivedTowerSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M40 94H284M40 18V94" stroke="currentColor" strokeOpacity="0.18" />
      <path d="M54 90 Q154 88 264 24" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M160 94V68H40" stroke="#FBBF24" strokeOpacity="0.7" strokeDasharray="3 3" />
      <circle cx="160" cy="68" r="3.8" fill="#FBBF24" />
      <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">X</text>
      <text x="196" y="34" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">W = g(X)</text>
      <text x="52" y="61" fill="#FDE68A" fontSize="8.5" fontFamily="ui-monospace, monospace">E[E[X|Y]] = E[X]</text>
    </svg>
  );
}

function MmseProjectionSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <line x1="48" y1="88" x2="274" y2="88" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.4" />
      <line x1="68" y1="88" x2="216" y2="88" stroke="var(--course-accent)" strokeWidth="2.3" strokeLinecap="round" />
      <line x1="68" y1="88" x2="216" y2="26" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
      <line x1="216" y1="26" x2="216" y2="88" stroke="#FB7185" strokeWidth="1.6" strokeDasharray="3 3" />
      <rect x="206" y="78" width="10" height="10" stroke="#FB7185" strokeOpacity="0.7" />
      <text x="134" y="45" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">X</text>
      <text x="142" y="104" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">X̂_MMSE = E[X|Y]</text>
      <text x="226" y="60" fill="#FDA4AF" fontSize="9" fontFamily="ui-monospace, monospace">e ⊥ Y</text>
    </svg>
  );
}

function LlnCltSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M26 60H294" stroke="currentColor" strokeOpacity="0.22" strokeDasharray="3 3" />
      <path d="M36 18 C110 42 190 52 292 56 L292 64 C190 68 110 78 36 102 Z" fill="var(--course-accent)" fillOpacity="0.12" />
      <path d="M36 18 C110 42 190 52 292 56" stroke="var(--course-accent)" strokeOpacity="0.45" />
      <path d="M36 102 C110 78 190 68 292 64" stroke="var(--course-accent)" strokeOpacity="0.45" />
      <path d="M36 30 L64 82 L94 42 L126 70 L160 52 L194 64 L228 57 L262 61 L290 60" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="292" y="47" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">M_n → μ</text>
      <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">LLN &amp; CLT (±σ/√n)</text>
    </svg>
  );
}

function MarkovSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M98 56 Q160 24 222 56" stroke="var(--course-accent)" strokeWidth="1.7" />
      <path d="M214 57L223 56L218 48" stroke="var(--course-accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M222 68 Q160 98 98 68" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="80" cy="62" r="18" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeOpacity="0.7" strokeWidth="1.6" />
      <circle cx="240" cy="62" r="18" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
      <text x="80" y="66" textAnchor="middle" fill="var(--course-accent)" fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">S₀</text>
      <text x="240" y="66" textAnchor="middle" fill="currentColor" fillOpacity="0.82" fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">S₁</text>
      <text x="160" y="34" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">P₀₁ = 0.7</text>
      <text x="160" y="99" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9.5" fontFamily="ui-monospace, monospace">π P = π</text>
    </svg>
  );
}

/**
 * Pure key resolver guaranteeing every topic within IEEE 754, Probability,
 * Linear Algebra, and Signals resolves to a distinct visual specimen.
 */
export function resolveTopicSpecimenKey(
  kind: MathVisualizerKind,
  moduleId?: string
): string {
  if (moduleId === 'ieee-m2') return 'ieee-formats-compare';
  const ieeeExtKey = resolveIeeeExtendedSpecimenKey(moduleId);
  if (ieeeExtKey) return ieeeExtKey;
  const laKey = resolveLinalgSpecimenKey(kind, moduleId);
  if (laKey) return laKey;
  const snsKey = resolveSignalsSpecimenKey(kind, moduleId);
  if (snsKey) return snsKey;
  const mpKey = resolveMicroprocessorSpecimenKey(kind, moduleId);
  if (mpKey) return mpKey;
  const emKey = resolveEngMathSpecimenKey(kind, moduleId);
  if (emKey) return emKey;
  if (kind === 'ger-syntax-lab') return resolveGermanSpecimenKey(moduleId);
  return kind;
}

export function renderTopicSpecimenSvg(kind: MathVisualizerKind, moduleId?: string) {
  if (moduleId === 'ieee-m2') return <IeeeFormatsCompareSvg />;
  const ieeeExtKey = resolveIeeeExtendedSpecimenKey(moduleId);
  if (ieeeExtKey) return renderIeeeExtendedSpecimenSvg(ieeeExtKey);

  const laKey = resolveLinalgSpecimenKey(kind, moduleId);
  if (laKey) return renderLinalgSpecimenSvg(laKey);

  const snsKey = resolveSignalsSpecimenKey(kind, moduleId);
  if (snsKey) return renderSignalsSpecimenSvg(snsKey);

  const mpKey = resolveMicroprocessorSpecimenKey(kind, moduleId);
  if (mpKey) return renderMicroprocessorSpecimenSvg(mpKey);

  const emKey = resolveEngMathSpecimenKey(kind, moduleId);
  if (emKey) return renderEngMathSpecimenSvg(emKey);
  if (kind === 'ger-syntax-lab') return renderGermanSpecimenSvg(moduleId);

  switch (kind) {
    case 'ieee754-bits':
      return <IeeeBitsSvg />;
    case 'ieee754-subnormal':
      return <IeeeSubnormalSvg />;
    case 'ieee754-special':
      return <IeeeSpecialRoundingSvg isSpecial />;
    case 'ieee754-rounding':
      return <IeeeSpecialRoundingSvg isSpecial={false} />;
    case 'ieee754-fma':
      return <IeeeFmaSvg />;
    case 'ieee754-exceptions':
      return <IeeeExceptionsSvg />;
    case 'ieee754-decimal':
      return <IeeeDecimalSvg />;
    case 'bayes-tree':
      return <ProbabilityTreeSvg />;
    case 'discrete-cdf-steps':
      return <DiscreteCdfStepsSvg />;
    case 'binomial-poisson':
      return <ProbabilityPmfSvg />;
    case 'continuous-curves':
      return <ProbabilityPdfSvg />;
    case 'bivariate-support':
      return <BivariateSupportSvg />;
    case 'correlation-sum':
      return <CorrelationSvg />;
    case 'derived-tower':
      return <DerivedTowerSvg />;
    case 'random-vector-mmse':
      return <MmseProjectionSvg />;
    case 'lln-clt-bounds':
      return <LlnCltSvg />;
    case 'markov-powers':
      return <MarkovSvg />;
    case 'la-vector-geometry':
    case 'la-matrix-dynamics':
    case 'la-ls-regularization':
    case 'la-cls-kkt':
      return renderLinalgSpecimenSvg(resolveLinalgSpecimenKey(kind, moduleId) ?? 'la-vectors');
    case 'sns-signal-ops':
    case 'sns-pole-zero':
    case 'sns-adc-sampling':
    case 'sns-laplace-splane':
    case 'sns-laplace-conv':
    case 'sns-fourier-filter':
    case 'sns-ctft-sinc':
    case 'sns-dft-fft':
      return renderSignalsSpecimenSvg(resolveSignalsSpecimenKey(kind, moduleId) ?? 'sns-ops');
    case 'mp-gpio-register':
    case 'mp-adc-timer':
    case 'mp-rtos-fsm':
      return renderMicroprocessorSpecimenSvg(resolveMicroprocessorSpecimenKey(kind, moduleId) ?? 'mp-gpio-regs');
    case 'em-rref-matrix':
    case 'em-eigen-transform':
    case 'em-vector-field':
    case 'em-jacobian-line':
    case 'em-surface-flux':
      return renderEngMathSpecimenSvg(resolveEngMathSpecimenKey(kind, moduleId) ?? 'em-rref');
  }
}
