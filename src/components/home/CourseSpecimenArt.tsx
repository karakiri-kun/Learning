import { memo } from 'react';
import type { CourseId } from '../../types/course';

interface CourseSpecimenArtProps {
  courseId: CourseId;
  accentColor: string;
  variant?: 'card' | 'hero';
}

function RustSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Subtle precision grid */}
      <path
        d="M0 28H320M0 56H320M0 84H320M64 0V112M128 0V112M192 0V112M256 0V112"
        stroke="currentColor"
        strokeOpacity="0.06"
        strokeWidth="1"
      />
      {/* Stack frame cells */}
      <rect
        x="18"
        y="20"
        width="124"
        height="72"
        rx="6"
        fill="currentColor"
        fillOpacity="0.03"
        stroke="currentColor"
        strokeOpacity="0.12"
      />
      <text x="30" y="40" fill={accentColor} fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">
        let mut
      </text>
      <text x="78" y="40" fill="currentColor" fillOpacity="0.82" fontSize="10" fontFamily="ui-monospace, monospace">
        n: u8 = 42;
      </text>
      <text x="30" y="59" fill="currentColor" fillOpacity="0.45" fontSize="10" fontFamily="ui-monospace, monospace">
        let b = [1, 2, 4];
      </text>
      <text x="30" y="78" fill="currentColor" fillOpacity="0.35" fontSize="10" fontFamily="ui-monospace, monospace">
        println!(&quot;&#123;n&#125;&quot;);
      </text>

      {/* Ownership / stack transfer arrow */}
      <path
        d="M150 56H188M182 50L189 56L182 62"
        stroke={accentColor}
        strokeOpacity="0.75"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Stack byte slots */}
      {[0, 1, 2, 3].map((idx) => (
        <g key={idx} transform={`translate(${198 + idx * 26}, 34)`}>
          <rect
            width="22"
            height="44"
            rx="4"
            fill={idx === 0 ? accentColor : 'currentColor'}
            fillOpacity={idx === 0 ? '0.18' : '0.04'}
            stroke={idx === 0 ? accentColor : 'currentColor'}
            strokeOpacity={idx === 0 ? '0.65' : '0.15'}
          />
          <text
            x="11"
            y="26"
            textAnchor="middle"
            fill={idx === 0 ? accentColor : 'currentColor'}
            fillOpacity={idx === 0 ? '0.95' : '0.5'}
            fontSize="9.5"
            fontFamily="ui-monospace, monospace"
          >
            {['2A', '01', '02', '04'][idx]}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Ieee754Specimen({ accentColor }: { accentColor: string }) {
  const signBit = ['0'];
  const expBits = ['0', '1', '1', '1', '1', '1', '0', '0'];
  const fracBits = ['0', '1', '0', '0', '0', '0'];

  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Bit field labels */}
      <text x="20" y="29" fill="#FB7185" fillOpacity="0.85" fontSize="8.5" fontFamily="ui-monospace, monospace">
        S
      </text>
      <text x="44" y="29" fill="#FBBF24" fillOpacity="0.85" fontSize="8.5" fontFamily="ui-monospace, monospace">
        EXPONENT (8b)
      </text>
      <text x="196" y="29" fill={accentColor} fillOpacity="0.9" fontSize="8.5" fontFamily="ui-monospace, monospace">
        FRACTION
      </text>

      {/* Sign bit */}
      {signBit.map((bit, i) => (
        <g key={`s-${i}`} transform="translate(16, 36)">
          <rect width="18" height="26" rx="4" fill="#FB7185" fillOpacity="0.14" stroke="#FB7185" strokeOpacity="0.55" />
          <text x="9" y="17" textAnchor="middle" fill="#FDA4AF" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">
            {bit}
          </text>
        </g>
      ))}

      {/* Exponent bits */}
      {expBits.map((bit, i) => (
        <g key={`e-${i}`} transform={`translate(${42 + i * 18}, 36)`}>
          <rect
            width="15"
            height="26"
            rx="3.5"
            fill="#FBBF24"
            fillOpacity={bit === '1' ? '0.16' : '0.05'}
            stroke="#FBBF24"
            strokeOpacity={bit === '1' ? '0.5' : '0.22'}
          />
          <text x="7.5" y="17" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">
            {bit}
          </text>
        </g>
      ))}

      {/* Fraction bits */}
      {fracBits.map((bit, i) => (
        <g key={`f-${i}`} transform={`translate(${194 + i * 18}, 36)`}>
          <rect
            width="15"
            height="26"
            rx="3.5"
            fill={accentColor}
            fillOpacity={bit === '1' ? '0.2' : '0.05'}
            stroke={accentColor}
            strokeOpacity={bit === '1' ? '0.6' : '0.22'}
          />
          <text x="7.5" y="17" textAnchor="middle" fill={accentColor} fontSize="10" fontFamily="ui-monospace, monospace">
            {bit}
          </text>
        </g>
      ))}

      {/* Formula readout line */}
      <path d="M16 74H302" stroke="currentColor" strokeOpacity="0.08" />
      <text x="16" y="92" fill="currentColor" fillOpacity="0.65" fontSize="10" fontFamily="ui-monospace, monospace">
        (-1)^0 × 1.25 × 2^(124-127)
      </text>
      <text x="302" y="92" textAnchor="end" fill={accentColor} fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="600">
        = 0.15625
      </text>
    </svg>
  );
}

function ProbabilitySpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Coordinate baseline & mean axis */}
      <path d="M18 90H302" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
      <path d="M160 18V90" stroke="currentColor" strokeOpacity="0.15" strokeDasharray="3 3" />

      {/* Shaded tail region P(Z > 1) */}
      <path
        d="M204 56 C220 71 238 84 268 88 L296 90 L204 90 Z"
        fill={accentColor}
        fillOpacity="0.22"
      />

      {/* Full Gaussian density curve */}
      <path
        d="M24 90 C68 89 96 82 118 52 C134 30 146 20 160 20 C174 20 186 30 202 52 C224 82 252 89 296 90"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Sigma marker dot */}
      <circle cx="204" cy="55" r="3.5" fill={accentColor} />
      <text x="160" y="104" textAnchor="middle" fill="currentColor" fillOpacity="0.45" fontSize="9" fontFamily="ui-monospace, monospace">
        μ
      </text>
      <text x="206" y="104" textAnchor="middle" fill={accentColor} fillOpacity="0.9" fontSize="9" fontFamily="ui-monospace, monospace">
        +1σ
      </text>
      <text x="246" y="42" fill={accentColor} fillOpacity="0.85" fontSize="9.5" fontFamily="ui-monospace, monospace">
        P(X &gt; x)
      </text>
    </svg>
  );
}

function LinearAlgebraSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Original faint grid */}
      <path
        d="M40 16V96M80 16V96M120 16V96M160 16V96M200 16V96M240 16V96M280 16V96M24 32H296M24 56H296M24 80H296"
        stroke="currentColor"
        strokeOpacity="0.06"
      />
      {/* Sheared / transformed subspace grid */}
      <path
        d="M66 96L146 16M118 96L198 16M170 96L250 16M48 80L256 44M64 56L272 20"
        stroke={accentColor}
        strokeOpacity="0.18"
        strokeWidth="1"
      />
      {/* Basis vector e1 (transformed) */}
      <path
        d="M118 80L212 63"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M204 59L214 63L206 69" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Basis vector e2 (transformed) */}
      <path
        d="M118 80L158 32"
        stroke="#34D399"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M150 34L159 31L158 40" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

      <circle cx="118" cy="80" r="3" fill="currentColor" fillOpacity="0.7" />
      <text x="220" y="67" fill={accentColor} fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">
        Ae₁
      </text>
      <text x="165" y="34" fill="#34D399" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">
        Ae₂
      </text>
    </svg>
  );
}

function SignalsSpecimen({ accentColor }: { accentColor: string }) {
  const stems = [
    { x: 46, y: 24 },
    { x: 76, y: 84 },
    { x: 106, y: 34 },
    { x: 136, y: 76 },
    { x: 166, y: 42 },
    { x: 196, y: 69 },
    { x: 226, y: 48 },
    { x: 256, y: 63 },
    { x: 286, y: 53 },
  ];

  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Center zero-axis */}
      <path d="M18 56H302" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
      {/* Exponential decay envelope */}
      <path
        d="M28 18 Q130 34 298 52"
        stroke={accentColor}
        strokeOpacity="0.28"
        strokeDasharray="3 3"
      />
      <path
        d="M28 94 Q130 78 298 60"
        stroke={accentColor}
        strokeOpacity="0.28"
        strokeDasharray="3 3"
      />
      {/* Continuous damped sinusoid */}
      <path
        d="M24 56 C34 12 48 12 60 56 C70 94 84 94 96 56 C106 24 120 24 132 56 C142 82 156 82 168 56 C178 36 192 36 204 56 C214 72 228 72 240 56 C250 44 264 44 276 56 C284 63 292 63 298 56"
        stroke={accentColor}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Sampled stem nodes */}
      {stems.map((s) => (
        <g key={s.x}>
          <line x1={s.x} y1="56" x2={s.x} y2={s.y} stroke={accentColor} strokeOpacity="0.35" strokeWidth="1" />
          <circle cx={s.x} cy={s.y} r="2.2" fill={accentColor} />
        </g>
      ))}
    </svg>
  );
}

function MicroprocessorSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      className="w-full h-full select-none"
      aria-hidden="true"
    >
      {/* IC chip body */}
      <rect
        x="104"
        y="22"
        width="112"
        height="62"
        rx="8"
        fill="rgba(6, 182, 212, 0.10)"
        stroke={accentColor}
        strokeWidth="1.4"
      />
      <text
        x="160"
        y="48"
        textAnchor="middle"
        fill={accentColor}
        fontSize="11.5"
        fontFamily="monospace"
        fontWeight="700"
      >
        ESP32 · EL3012
      </text>
      <text
        x="160"
        y="65"
        textAnchor="middle"
        fill="rgba(226,232,240,0.75)"
        fontSize="9"
        fontFamily="monospace"
      >
        GPIO · ADC · RTOS
      </text>
      {/* Left & right pins */}
      {[32, 46, 60, 74].map((y) => (
        <g key={y}>
          <line x1="72" y1={y} x2="104" y2={y} stroke={accentColor} strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="68" cy={y} r="2.3" fill={accentColor} fillOpacity="0.8" />
          <line x1="216" y1={y} x2="248" y2={y} stroke={accentColor} strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="252" cy={y} r="2.3" fill={accentColor} fillOpacity="0.8" />
        </g>
      ))}
      {/* Square-wave PWM pulse along bottom */}
      <polyline
        points="24,98 56,98 56,88 86,88 86,98 136,98 136,88 166,88 166,98 216,98 216,88 246,88 246,98 296,98"
        fill="none"
        stroke={accentColor}
        strokeWidth="1.4"
        strokeOpacity="0.55"
      />
    </svg>
  );
}

function EngMathSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg viewBox="0 0 320 112" fill="none" className="w-full h-full select-none" aria-hidden="true">
      <path d="M38 22V86M126 22V86" stroke={accentColor} strokeWidth="1.8" strokeOpacity="0.8" />
      <text x="50" y="42" fill={accentColor} fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="700">1  0 | −1</text>
      <text x="50" y="59" fill="currentColor" fillOpacity="0.78" fontSize="9.5" fontFamily="ui-monospace, monospace">0  1 |  2</text>
      <text x="50" y="76" fill="#FBBF24" fontSize="9.5" fontFamily="ui-monospace, monospace">det · λ</text>
      <path d="M164 78 A44 44 0 0 1 252 78 Z" fill={accentColor} fillOpacity="0.14" stroke={accentColor} strokeWidth="1.6" />
      <ellipse cx="208" cy="78" rx="44" ry="10" fill="#38BDF8" fillOpacity="0.14" stroke="#38BDF8" strokeWidth="1.3" />
      <line x1="208" y1="34" x2="232" y2="16" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
      <text x="236" y="21" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">∇×F</text>
      <text x="160" y="102" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">MA2072 · RREF · Eigen · Stokes &amp; Gauss</text>
    </svg>
  );
}

function GermanReadingSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg viewBox="0 0 320 112" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M0 28H320M0 56H320M0 84H320" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
      <rect x="20" y="28" width="84" height="36" rx="6" fill="#FB7185" fillOpacity="0.14" stroke="#FB7185" strokeOpacity="0.55" />
      <text x="62" y="50" textAnchor="middle" fill="#FDA4AF" fontSize="10.5" fontFamily="ui-monospace, monospace">Den Mann</text>
      <rect x="118" y="28" width="76" height="36" rx="6" fill={accentColor} fillOpacity="0.18" stroke={accentColor} strokeOpacity="0.65" />
      <text x="156" y="50" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontFamily="ui-monospace, monospace" fontWeight="700">tötet</text>
      <rect x="208" y="28" width="92" height="36" rx="6" fill="#38BDF8" fillOpacity="0.16" stroke="#38BDF8" strokeOpacity="0.6" />
      <text x="254" y="50" textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontFamily="ui-monospace, monospace">der Wolf</text>
      <text x="62" y="80" textAnchor="middle" fill="#FB7185" fontSize="8" fontFamily="ui-monospace, monospace">AKK OBJ</text>
      <text x="156" y="80" textAnchor="middle" fill={accentColor} fontSize="8" fontFamily="ui-monospace, monospace">V2 VERB</text>
      <text x="254" y="80" textAnchor="middle" fill="#38BDF8" fontSize="8" fontFamily="ui-monospace, monospace">NOM SUBJ</text>
      <text x="160" y="99" textAnchor="middle" fill="currentColor" fillOpacity="0.62" fontSize="8.5" fontFamily="ui-monospace, monospace">GER-101 · Cognates · Cases · V2 · Prepositions</text>
    </svg>
  );
}

export const CourseSpecimenArt = memo(function CourseSpecimenArt({
  courseId,
  accentColor,
  variant = 'card',
}: CourseSpecimenArtProps) {
  const heightClass = variant === 'hero' ? 'h-28 sm:h-32' : 'h-[104px]';

  return (
    <div
      className={`relative w-full ${heightClass} rounded-lg overflow-hidden border border-white/[0.06] text-ink-primary`}
      style={{
        background: `radial-gradient(circle at 80% 18%, color-mix(in srgb, ${accentColor} 14%, transparent), transparent 68%), rgba(7, 10, 16, 0.55)`,
      }}
    >
      <div className="w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.02]">
        {courseId === 'rust' && <RustSpecimen accentColor={accentColor} />}
        {courseId === 'ieee754' && <Ieee754Specimen accentColor={accentColor} />}
        {courseId === 'probability' && <ProbabilitySpecimen accentColor={accentColor} />}
        {courseId === 'linear-algebra' && <LinearAlgebraSpecimen accentColor={accentColor} />}
        {courseId === 'engineering-math' && <EngMathSpecimen accentColor={accentColor} />}
        {courseId === 'signals-systems' && <SignalsSpecimen accentColor={accentColor} />}
        {courseId === 'microprocessor' && <MicroprocessorSpecimen accentColor={accentColor} />}
        {courseId === 'german-reading' && <GermanReadingSpecimen accentColor={accentColor} />}
      </div>
    </div>
  );
});
