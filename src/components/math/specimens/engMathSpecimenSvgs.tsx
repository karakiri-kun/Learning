export type EngMathSpecimenKey =
  | 'em-rref'
  | 'em-det'
  | 'em-subspace'
  | 'em-rank-nullity'
  | 'em-rhkd'
  | 'em-eigen'
  | 'em-grad'
  | 'em-div-curl'
  | 'em-jacobian'
  | 'em-green'
  | 'em-surface'
  | 'em-gauss-stokes';

export function resolveEngMathSpecimenKey(
  kind: string,
  moduleId?: string
): EngMathSpecimenKey | null {
  switch (moduleId) {
    case 'em-m1':
      return 'em-rref';
    case 'em-m2':
      return 'em-det';
    case 'em-m3':
      return 'em-subspace';
    case 'em-m4':
      return 'em-rank-nullity';
    case 'em-m5':
      return 'em-rhkd';
    case 'em-m6':
      return 'em-eigen';
    case 'em-m7':
      return 'em-grad';
    case 'em-m8':
      return 'em-div-curl';
    case 'em-m9':
      return 'em-jacobian';
    case 'em-m10':
      return 'em-green';
    case 'em-m11':
      return 'em-surface';
    case 'em-m12':
      return 'em-gauss-stokes';
    default:
      break;
  }
  switch (kind) {
    case 'em-rref-matrix':
      return 'em-rref';
    case 'em-eigen-transform':
      return 'em-eigen';
    case 'em-vector-field':
      return 'em-div-curl';
    case 'em-jacobian-line':
      return 'em-jacobian';
    case 'em-surface-flux':
      return 'em-gauss-stokes';
    default:
      return null;
  }
}

export function renderEngMathSpecimenSvg(key: EngMathSpecimenKey) {
  switch (key) {
    case 'em-rref':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="44" y="20" width="232" height="72" rx="6" fill="currentColor" fillOpacity="0.03" stroke="currentColor" strokeOpacity="0.14" />
          <line x1="214" y1="26" x2="214" y2="86" stroke="currentColor" strokeOpacity="0.24" strokeDasharray="3 3" />
          <text x="64" y="42" fill="var(--course-accent)" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="700">1   0   0  |  −1</text>
          <text x="64" y="61" fill="#34D399" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">0   1   0  |  −6</text>
          <text x="64" y="80" fill="#FBBF24" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="600">0   0   1  |   2</text>
          <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">OBE → RREF · rank(A) = rank([A|b])</text>
        </svg>
      );

    case 'em-det':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M58 24V88M174 24V88" stroke="var(--course-accent)" strokeWidth="2" />
          <text x="76" y="44" fill="currentColor" fillOpacity="0.85" fontSize="10" fontFamily="ui-monospace, monospace">a₁₁  a₁₂  a₁₃</text>
          <text x="76" y="62" fill="#FBBF24" fontSize="10" fontFamily="ui-monospace, monospace">a₂₁  a₂₂  a₂₃</text>
          <text x="76" y="80" fill="currentColor" fillOpacity="0.85" fontSize="10" fontFamily="ui-monospace, monospace">a₃₁  a₃₂  a₃₃</text>
          <text x="194" y="54" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">A⁻¹ = Cᵀ / det(A)</text>
          <text x="194" y="72" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace">det(kA) = kⁿ det(A)</text>
        </svg>
      );

    case 'em-subspace':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <polygon points="70,84 210,94 250,42 110,32" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeWidth="1.6" />
          <circle cx="160" cy="63" r="4" fill="#FBBF24" />
          <line x1="160" y1="63" x2="205" y2="52" stroke="#34D399" strokeWidth="2" />
          <line x1="160" y1="63" x2="128" y2="48" stroke="#38BDF8" strokeWidth="2" />
          <text x="160" y="108" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">0 ∈ W · Closed under αu + βv</text>
        </svg>
      );

    case 'em-rank-nullity':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="40" y="34" width="144" height="30" rx="5" fill="var(--course-accent)" fillOpacity="0.22" stroke="var(--course-accent)" />
          <rect x="188" y="34" width="92" height="30" rx="5" fill="#38BDF8" fillOpacity="0.2" stroke="#38BDF8" />
          <text x="112" y="53" textAnchor="middle" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">rank(A) pivots</text>
          <text x="234" y="53" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">nullity</text>
          <text x="160" y="88" textAnchor="middle" fill="currentColor" fillOpacity="0.7" fontSize="10" fontFamily="ui-monospace, monospace">rank(A) + nullity(A) = n columns</text>
        </svg>
      );

    case 'em-rhkd':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <circle cx="160" cy="58" r="36" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 3" />
          <ellipse cx="160" cy="58" rx="58" ry="26" fill="var(--course-accent)" fillOpacity="0.12" stroke="var(--course-accent)" strokeWidth="1.8" />
          <line x1="160" y1="58" x2="210" y2="45" stroke="#FBBF24" strokeWidth="1.8" />
          <text x="160" y="106" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">⟨u, v⟩ = Σ wᵢ uᵢ vᵢ (wᵢ &gt; 0)</text>
        </svg>
      );

    case 'em-eigen':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <line x1="40" y1="90" x2="280" y2="90" stroke="currentColor" strokeOpacity="0.16" />
          <line x1="90" y1="86" x2="170" y2="46" stroke="var(--course-accent)" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="90" y1="86" x2="240" y2="11" stroke="#FBBF24" strokeWidth="1.7" strokeDasharray="4 3" />
          <circle cx="170" cy="46" r="3.5" fill="var(--course-accent)" />
          <circle cx="240" cy="11" r="3.5" fill="#FBBF24" />
          <text x="180" y="54" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">v</text>
          <text x="246" y="24" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">Av = λv</text>
          <text x="210" y="106" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">Aⁿ = P Dⁿ P⁻¹</text>
        </svg>
      );

    case 'em-grad':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <ellipse cx="145" cy="60" rx="88" ry="38" fill="none" stroke="currentColor" strokeOpacity="0.18" />
          <ellipse cx="145" cy="60" rx="54" ry="23" fill="var(--course-accent)" fillOpacity="0.08" stroke="var(--course-accent)" strokeOpacity="0.55" />
          <line x1="186" y1="45" x2="232" y2="26" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="186" cy="45" r="3.5" fill="var(--course-accent)" />
          <text x="236" y="28" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">∇f</text>
          <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">D_u f = ∇f · u (unit u)</text>
        </svg>
      );

    case 'em-div-curl':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M90 56L56 38M90 56L56 74M90 56L124 38M90 56L124 74" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="90" cy="56" r="4" fill="#34D399" />
          <text x="90" y="98" textAnchor="middle" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace">div(F) = ∇·F</text>
          <path d="M250 56 A26 26 0 1 1 242 36" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M236 30L245 36L237 42" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" />
          <text x="225" y="98" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace">curl(F) = ∇×F</text>
        </svg>
      );

    case 'em-jacobian':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <polygon points="44,82 86,52 126,76 84,104" fill="#38BDF8" fillOpacity="0.16" stroke="#38BDF8" strokeWidth="1.6" />
          <path d="M142 64H180M174 58L181 64L174 70" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="196" y="34" width="66" height="52" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeWidth="1.6" />
          <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.62" fontSize="9" fontFamily="ui-monospace, monospace">dx dy = |∂(x,y)/∂(u,v)| du dv</text>
        </svg>
      );

    case 'em-green':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M84 74 C72 34, 154 20, 218 44 C252 62, 224 94, 152 90 C104 88, 92 88, 84 74 Z" fill="var(--course-accent)" fillOpacity="0.14" stroke="var(--course-accent)" strokeWidth="2" />
          <path d="M150 25L159 30L150 35" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
          <text x="160" y="64" textAnchor="middle" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">∬ (N_x − M_y) dA</text>
          <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">∮_C M dx + N dy (CCW ∂D)</text>
        </svg>
      );

    case 'em-surface':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <polygon points="88,92 224,92 152,32" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeWidth="1.8" />
          <line x1="154" y1="68" x2="196" y2="34" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="196" cy="34" r="3.5" fill="#FBBF24" />
          <text x="204" y="38" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">n</text>
          <text x="160" y="110" textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize="9" fontFamily="ui-monospace, monospace">∬_S F · n dS = ∬_R F · ⟨−f_x, −f_y, 1⟩ dA</text>
        </svg>
      );

    case 'em-gauss-stokes':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M98 78 A58 58 0 0 1 214 78 Z" fill="var(--course-accent)" fillOpacity="0.15" stroke="var(--course-accent)" strokeWidth="1.8" />
          <ellipse cx="156" cy="78" rx="58" ry="12" fill="#38BDF8" fillOpacity="0.14" stroke="#38BDF8" strokeWidth="1.5" />
          <text x="156" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.62" fontSize="9" fontFamily="ui-monospace, monospace">Gauss ∭ div(F) dV · Stokes ∮ F·dr</text>
        </svg>
      );
  }
}
