export function resolveIeeeExtendedSpecimenKey(moduleId?: string): string | null {
  if (moduleId === 'ieee-m9') return 'ieee754-2019-ops';
  if (moduleId === 'ieee-m10') return 'ieee754-repro';
  return null;
}

function Ieee2019OpsSvg() {
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <rect x="14" y="20" width="90" height="36" rx="6" fill="var(--course-accent)" fillOpacity="0.12" stroke="var(--course-accent)" strokeOpacity="0.55" />
      <text x="59" y="36" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">minimum</text>
      <text x="59" y="49" textAnchor="middle" fill="currentColor" fillOpacity="0.68" fontSize="8.5" fontFamily="ui-monospace, monospace">qNaN → qNaN</text>

      <rect x="115" y="20" width="90" height="36" rx="6" fill="#FBBF24" fillOpacity="0.12" stroke="#FBBF24" strokeOpacity="0.55" />
      <text x="160" y="36" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">sinPi / cosPi</text>
      <text x="160" y="49" textAnchor="middle" fill="currentColor" fillOpacity="0.68" fontSize="8.5" fontFamily="ui-monospace, monospace">cos(3.5π) = +0</text>

      <rect x="216" y="20" width="90" height="36" rx="6" fill="#FB7185" fillOpacity="0.12" stroke="#FB7185" strokeOpacity="0.55" />
      <text x="261" y="36" textAnchor="middle" fill="#FDA4AF" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">pow / powr</text>
      <text x="261" y="49" textAnchor="middle" fill="currentColor" fillOpacity="0.68" fontSize="8.5" fontFamily="ui-monospace, monospace">1 vs qNaN</text>

      <path d="M14 73H306" stroke="currentColor" strokeOpacity="0.09" />
      <text x="16" y="95" fill="currentColor" fillOpacity="0.66" fontSize="9.5" fontFamily="ui-monospace, monospace">augmentedAdd: roundTiesTowardZero</text>
      <text x="304" y="95" textAnchor="end" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">−0 &lt; +0</text>
    </svg>
  );
}

function IeeeReproSvg() {
  const flags = [
    { name: 'INV', repro: true },
    { name: 'DZ', repro: true },
    { name: 'OFL', repro: true },
    { name: 'UFL', repro: false },
    { name: 'INX', repro: false },
  ];
  return (
    <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <text x="16" y="26" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">CLAUSE 11 REPRODUCIBLE FLAGS</text>
      <text x="304" y="26" textAnchor="end" fill="#FB7185" fillOpacity="0.85" fontSize="8.5" fontFamily="ui-monospace, monospace">EXCLUDED</text>
      {flags.map((f, idx) => (
        <g key={f.name} transform={`translate(${16 + idx * 59}, 36)`}>
          <rect
            width="51"
            height="32"
            rx="5"
            fill={f.repro ? 'var(--course-accent)' : '#FB7185'}
            fillOpacity={f.repro ? '0.16' : '0.10'}
            stroke={f.repro ? 'var(--course-accent)' : '#FB7185'}
            strokeOpacity={f.repro ? '0.6' : '0.42'}
            strokeDasharray={f.repro ? undefined : '3 2'}
          />
          <text
            x="25.5"
            y="20"
            textAnchor="middle"
            fill={f.repro ? 'var(--course-accent)' : '#FDA4AF'}
            fontSize="10"
            fontFamily="ui-monospace, monospace"
            fontWeight="600"
          >
            {f.name}
          </text>
        </g>
      ))}
      <path d="M16 82H304" stroke="currentColor" strokeOpacity="0.09" />
      <text x="16" y="101" fill="currentColor" fillOpacity="0.65" fontSize="9.2" fontFamily="ui-monospace, monospace">Arithmetic ∩ Interchange</text>
      <text x="304" y="101" textAnchor="end" fill="#FDE68A" fontSize="9.2" fontFamily="ui-monospace, monospace" fontWeight="600">no fast-math</text>
    </svg>
  );
}

export function renderIeeeExtendedSpecimenSvg(key: string) {
  if (key === 'ieee754-2019-ops') return <Ieee2019OpsSvg />;
  return <IeeeReproSvg />;
}
