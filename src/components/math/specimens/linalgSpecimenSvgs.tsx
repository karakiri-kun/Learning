export type LinalgSpecimenKey =
  | 'la-vectors'
  | 'la-affine'
  | 'la-norms'
  | 'la-graph'
  | 'la-jacobian'
  | 'la-dynamics'
  | 'la-qr'
  | 'la-classifier'
  | 'la-pareto'
  | 'la-kkt';

export function resolveLinalgSpecimenKey(
  kind: string,
  moduleId?: string
): LinalgSpecimenKey | null {
  switch (moduleId) {
    case 'la-m1':
      return 'la-vectors';
    case 'la-m2':
      return 'la-affine';
    case 'la-m3':
      return 'la-norms';
    case 'la-m4':
      return 'la-graph';
    case 'la-m5':
      return 'la-jacobian';
    case 'la-m6':
      return 'la-dynamics';
    case 'la-m7':
      return 'la-qr';
    case 'la-m8':
      return 'la-classifier';
    case 'la-m9':
      return 'la-pareto';
    case 'la-m10':
      return 'la-kkt';
    default:
      break;
  }
  switch (kind) {
    case 'la-vector-geometry':
      return 'la-vectors';
    case 'la-matrix-dynamics':
      return 'la-dynamics';
    case 'la-ls-regularization':
      return 'la-qr';
    case 'la-cls-kkt':
      return 'la-kkt';
    default:
      return null;
  }
}

export function renderLinalgSpecimenSvg(key: LinalgSpecimenKey) {
  switch (key) {
    case 'la-vectors':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M56 90H270M56 20V90" stroke="currentColor" strokeOpacity="0.14" />
          <path d="M98 84L228 66L284 22L154 40Z" fill="var(--course-accent)" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.15" strokeDasharray="3 3" />
          <path d="M98 84L228 66" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M98 84L154 40" stroke="#34D399" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M98 84L284 22" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="4 3" />
          <path d="M134 79 A36 36 0 0 0 124 63" stroke="#FBBF24" strokeWidth="1.5" />
          <text x="142" y="71" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">θ</text>
          <text x="234" y="70" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">u</text>
          <text x="146" y="34" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">v</text>
          <text x="176" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">uᵀv = ‖u‖‖v‖ cos θ</text>
        </svg>
      );

    case 'la-affine':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M36 92H286M52 16V98" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M56 88 Q154 84 268 22" stroke="currentColor" strokeOpacity="0.38" strokeWidth="1.6" />
          <line x1="88" y1="90" x2="264" y2="34" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="176" y1="62" x2="176" y2="92" stroke="#FBBF24" strokeOpacity="0.65" strokeDasharray="3 3" />
          <circle cx="176" cy="62" r="4" fill="#FBBF24" />
          <text x="176" y="106" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">z</text>
          <text x="268" y="18" textAnchor="end" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">f(x)</text>
          <text x="278" y="83" textAnchor="end" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace" fontWeight="600">f̂(x) = f(z) + ∇f(z)ᵀ(x−z)</text>
        </svg>
      );

    case 'la-norms':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M56 60H264M160 14V106" stroke="currentColor" strokeOpacity="0.14" />
          <circle cx="160" cy="60" r="36" fill="var(--course-accent)" fillOpacity="0.08" stroke="var(--course-accent)" strokeWidth="1.9" />
          <polygon points="160,24 196,60 160,96 124,60" fill="#34D399" fillOpacity="0.09" stroke="#34D399" strokeWidth="1.5" strokeDasharray="3 2.5" />
          <line x1="160" y1="60" x2="188" y2="38" stroke="#FBBF24" strokeWidth="1.8" />
          <circle cx="188" cy="38" r="3" fill="#FBBF24" />
          <text x="206" y="34" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">‖x‖₂ = 1</text>
          <text x="206" y="88" fill="#34D399" fontSize="9" fontFamily="ui-monospace, monospace">‖x‖₁ = 1</text>
          <text x="64" y="30" fill="currentColor" fillOpacity="0.55" fontSize="9" fontFamily="ui-monospace, monospace">d(x,y) = ‖x−y‖</text>
        </svg>
      );

    case 'la-graph':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <line x1="68" y1="34" x2="152" y2="34" stroke="var(--course-accent)" strokeWidth="1.8" />
          <line x1="152" y1="34" x2="152" y2="88" stroke="#34D399" strokeWidth="1.8" />
          <line x1="68" y1="34" x2="68" y2="88" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" />
          <line x1="68" y1="88" x2="152" y2="88" stroke="var(--course-accent)" strokeOpacity="0.65" strokeWidth="1.6" />
          <line x1="68" y1="34" x2="152" y2="88" stroke="#FBBF24" strokeOpacity="0.6" strokeDasharray="3 2" />
          {[
            [68, 34, '1'],
            [152, 34, '2'],
            [68, 88, '3'],
            [152, 88, '4'],
          ].map(([x, y, label]) => (
            <g key={String(label)}>
              <circle cx={Number(x)} cy={Number(y)} r="10" fill="#0B0D11" stroke="var(--course-accent)" strokeWidth="1.6" />
              <text x={Number(x)} y={Number(y) + 3.5} textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">{label}</text>
            </g>
          ))}
          <g transform="translate(198, 26)">
            <path d="M6 0H0V68H6M88 0H94V68H88" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.3" />
            <text x="47" y="18" textAnchor="middle" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">−1  0 −1  0</text>
            <text x="47" y="34" textAnchor="middle" fill="currentColor" fillOpacity="0.72" fontSize="8.5" fontFamily="ui-monospace, monospace">+1 −1  0  0</text>
            <text x="47" y="50" textAnchor="middle" fill="currentColor" fillOpacity="0.72" fontSize="8.5" fontFamily="ui-monospace, monospace"> 0  0 +1 −1</text>
            <text x="47" y="64" textAnchor="middle" fill="#34D399" fontSize="8.5" fontFamily="ui-monospace, monospace"> 0 +1  0 +1</text>
          </g>
          <text x="245" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Incidence A · ‖Aᵀv‖²</text>
        </svg>
      );

    case 'la-jacobian':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M40 16V104M90 16V104M140 16V104M190 16V104M240 16V104M24 38H296M24 66H296M24 94H296" stroke="currentColor" strokeOpacity="0.06" />
          <path d="M68 104L148 16M122 104L202 16M176 104L256 16M50 86L258 48" stroke="var(--course-accent)" strokeOpacity="0.22" />
          <path d="M118 84L214 66" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M206 62L216 66L208 72" stroke="var(--course-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M118 84L160 32" stroke="#34D399" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M152 34L161 31L160 40" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="118" cy="84" r="3" fill="currentColor" fillOpacity="0.7" />
          <text x="222" y="70" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">Df·e₁</text>
          <text x="168" y="34" fill="#34D399" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">Df·e₂</text>
          <text x="284" y="106" textAnchor="end" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Ax = b · J = ∂f/∂x</text>
        </svg>
      );

    case 'la-dynamics':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M36 92H284M36 18V92" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M54 24 C106 28 148 52 192 68 C226 80 256 86 280 88" stroke="var(--course-accent)" strokeWidth="1.9" />
          <path d="M54 88 C96 42 132 30 168 48 C204 66 240 82 280 88" stroke="#34D399" strokeWidth="1.8" strokeDasharray="4 2.5" />
          {[
            [54, 24],
            [102, 34],
            [150, 54],
            [198, 70],
            [246, 82],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill={i === 0 ? '#FBBF24' : 'var(--course-accent)'} />
          ))}
          <text x="278" y="30" textAnchor="end" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">x(t+1) = A x(t)</text>
          <text x="160" y="108" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">State Trajectory · SIRD / Leslie</text>
        </svg>
      );

    case 'la-qr':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M48 92L272 52" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
          <path d="M76 87L196 66" stroke="var(--course-accent)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M76 87L186 24" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
          <path d="M186 24L194 66" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="184" y="57" width="8" height="8" transform="rotate(-10 184 57)" stroke="#FBBF24" strokeOpacity="0.7" />
          <text x="192" y="24" fill="#34D399" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">b</text>
          <text x="204" y="75" fill="var(--course-accent)" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">Ax̂ = QRx̂</text>
          <text x="203" y="47" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">e ⊥ Col(A)</text>
        </svg>
      );

    case 'la-classifier':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M46 96H276M46 16V96" stroke="currentColor" strokeOpacity="0.15" />
          <polygon points="46,96 46,16 218,16 116,96" fill="var(--course-accent)" fillOpacity="0.06" />
          <line x1="116" y1="96" x2="218" y2="16" stroke="#FBBF24" strokeWidth="2" />
          {[
            [78, 36], [102, 50], [128, 30], [92, 68], [144, 46],
          ].map(([x, y], i) => (
            <circle key={`p-${i}`} cx={x} cy={y} r="3.4" fill="var(--course-accent)" />
          ))}
          {[
            [188, 72], [214, 58], [238, 76], [248, 42], [174, 84],
          ].map(([x, y], i) => (
            <rect key={`n-${i}`} x={x - 3} y={y - 3} width="6" height="6" rx="1" fill="#FB7185" fillOpacity="0.85" />
          ))}
          <text x="224" y="26" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">f̃(x) = 0</text>
          <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Fit · Cross-Validation · Margin</text>
        </svg>
      );

    case 'la-pareto':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M50 92H276M50 18V92" stroke="currentColor" strokeOpacity="0.18" />
          <path d="M68 24 C78 66 132 82 262 86" stroke="var(--course-accent)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M124 72V92M124 72H50" stroke="#FBBF24" strokeOpacity="0.65" strokeDasharray="3 3" />
          <circle cx="124" cy="72" r="4.5" fill="#FBBF24" />
          <text x="134" y="65" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">λ* (knee)</text>
          <text x="274" y="106" textAnchor="end" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">‖Ax − b‖²</text>
          <text x="58" y="26" fill="var(--course-accent)" fontSize="8.5" fontFamily="ui-monospace, monospace">‖x‖²</text>
          <text x="220" y="42" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">Pareto Frontier</text>
        </svg>
      );

    case 'la-kkt':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <ellipse cx="146" cy="56" rx="58" ry="26" transform="rotate(-14 146 56)" stroke="var(--course-accent)" strokeOpacity="0.3" />
          <ellipse cx="146" cy="56" rx="34" ry="15" transform="rotate(-14 146 56)" stroke="var(--course-accent)" strokeOpacity="0.65" />
          <line x1="76" y1="100" x2="262" y2="38" stroke="#34D399" strokeWidth="1.9" />
          <circle cx="170" cy="69" r="4" fill="#FBBF24" />
          <text x="248" y="34" fill="#34D399" fontSize="9" fontFamily="ui-monospace, monospace">Cx = d</text>
          <text x="178" y="85" fill="#FDE68A" fontSize="9" fontFamily="ui-monospace, monospace">x* (KKT)</text>
        </svg>
      );
  }
}
