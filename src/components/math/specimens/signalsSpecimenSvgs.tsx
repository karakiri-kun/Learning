export type SignalsSpecimenKey =
  | 'sns-ops'
  | 'sns-symmetry'
  | 'sns-operator'
  | 'sns-modes'
  | 'sns-zplane'
  | 'sns-adc'
  | 'sns-laplace'
  | 'sns-conv'
  | 'sns-fourier-series'
  | 'sns-ctft'
  | 'sns-fft';

export function resolveSignalsSpecimenKey(
  kind: string,
  moduleId?: string
): SignalsSpecimenKey | null {
  switch (moduleId) {
    case 'sns-m1':
      return 'sns-ops';
    case 'sns-m2':
      return 'sns-symmetry';
    case 'sns-m3':
      return 'sns-operator';
    case 'sns-m4':
      return 'sns-modes';
    case 'sns-m5':
      return 'sns-zplane';
    case 'sns-m6':
      return 'sns-adc';
    case 'sns-m7':
      return 'sns-laplace';
    case 'sns-m8':
      return 'sns-conv';
    case 'sns-m9':
      return 'sns-fourier-series';
    case 'sns-m10':
      return 'sns-ctft';
    case 'sns-m11':
      return 'sns-fft';
    default:
      break;
  }
  switch (kind) {
    case 'sns-signal-ops':
      return 'sns-ops';
    case 'sns-pole-zero':
      return 'sns-zplane';
    case 'sns-adc-sampling':
      return 'sns-adc';
    case 'sns-laplace-splane':
      return 'sns-laplace';
    case 'sns-laplace-conv':
      return 'sns-conv';
    case 'sns-fourier-filter':
      return 'sns-fourier-series';
    case 'sns-ctft-sinc':
      return 'sns-ctft';
    case 'sns-dft-fft':
      return 'sns-fft';
    default:
      return null;
  }
}

export function renderSignalsSpecimenSvg(key: SignalsSpecimenKey) {
  switch (key) {
    case 'sns-ops':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M22 86H298M146 16V96" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M44 86L96 32L148 86" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.6" strokeDasharray="3 3" />
          <path d="M168 86L194 26L220 86" fill="var(--course-accent)" fillOpacity="0.16" stroke="var(--course-accent)" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M104 42H178" stroke="#34D399" strokeWidth="1.4" />
          <path d="M172 38L179 42L172 46" stroke="#34D399" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="72" y="28" fill="currentColor" fillOpacity="0.52" fontSize="8.5" fontFamily="ui-monospace, monospace">x(t)</text>
          <text x="228" y="40" fill="var(--course-accent)" fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="600">x(2t − t₀)</text>
          <text x="160" y="106" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Shift · Scale · Reversal</text>
        </svg>
      );

    case 'sns-symmetry':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M26 60H294M160 18V96" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M44 60 Q102 22 160 22 Q218 22 276 60" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M44 86 Q102 86 160 60 Q218 34 276 34" stroke="#34D399" strokeWidth="1.7" strokeDasharray="4 2.5" strokeLinecap="round" />
          <text x="42" y="26" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">x_e(t) even</text>
          <text x="278" y="88" textAnchor="end" fill="#34D399" fontSize="9" fontFamily="ui-monospace, monospace">x_o(t) odd</text>
          <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">LTI · Causal · BIBO · Symmetry</text>
        </svg>
      );

    case 'sns-operator':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <line x1="28" y1="42" x2="94" y2="42" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="106" cy="42" r="12" fill="var(--course-accent)" fillOpacity="0.12" stroke="var(--course-accent)" strokeWidth="1.6" />
          <text x="106" y="46" textAnchor="middle" fill="var(--course-accent)" fontSize="12" fontFamily="ui-monospace, monospace">+</text>
          <line x1="118" y1="42" x2="292" y2="42" stroke="var(--course-accent)" strokeWidth="1.8" />
          <path d="M236 42V82H196M148 82H106V54" stroke="#34D399" strokeWidth="1.5" />
          <rect x="148" y="68" width="48" height="28" rx="5" fill="#34D399" fillOpacity="0.12" stroke="#34D399" strokeWidth="1.5" />
          <text x="172" y="86" textAnchor="middle" fill="#34D399" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="600">a · R</text>
          <text x="30" y="32" fill="currentColor" fillOpacity="0.65" fontSize="9" fontFamily="ui-monospace, monospace">x[n]</text>
          <text x="288" y="32" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">y[n]</text>
          <text x="160" y="112" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">H(R) = 1 / (1 − aR)</text>
        </svg>
      );

    case 'sns-modes':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M22 60H298" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M32 22 C96 28 184 48 292 58" stroke="var(--course-accent)" strokeOpacity="0.4" strokeDasharray="3 3" />
          <path d="M32 98 C96 92 184 72 292 62" stroke="var(--course-accent)" strokeOpacity="0.4" strokeDasharray="3 3" />
          {[
            [44, 24], [72, 90], [100, 32], [128, 82],
            [156, 40], [184, 76], [212, 47], [240, 70], [268, 53],
          ].map(([x, y]) => (
            <g key={x}>
              <line x1={x} y1="60" x2={x} y2={y} stroke="var(--course-accent)" strokeWidth="1.6" />
              <circle cx={x} cy={y} r="2.6" fill="var(--course-accent)" />
            </g>
          ))}
          <text x="292" y="28" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">|p| &lt; 1 · stable</text>
          <text x="160" y="109" textAnchor="middle" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="ui-monospace, monospace">Natural Modes · y[n] = c·pⁿ</text>
        </svg>
      );

    case 'sns-zplane':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <circle cx="160" cy="60" r="46" fill="var(--course-accent)" fillOpacity="0.06" />
          <circle cx="160" cy="60" r="24" fill="#0B0D11" stroke="var(--course-accent)" strokeOpacity="0.55" strokeDasharray="3 2" />
          <circle cx="160" cy="60" r="36" stroke="#34D399" strokeWidth="1.5" />
          <path d="M76 60H244M160 12V108" stroke="currentColor" strokeOpacity="0.18" />
          <path d="M174 44L180 50M180 44L174 50M174 70L180 76M180 70L174 76" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="160" cy="60" r="3.5" stroke="#FB7185" strokeWidth="1.6" />
          <text x="212" y="28" fill="#34D399" fontSize="8.5" fontFamily="ui-monospace, monospace">|z| = 1</text>
          <text x="34" y="28" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">ROC: |z| &gt; r</text>
          <text x="284" y="64" textAnchor="end" fill="currentColor" fillOpacity="0.45" fontSize="8.5" fontFamily="ui-monospace, monospace">Re(z)</text>
        </svg>
      );

    case 'sns-adc':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M22 60H298" stroke="currentColor" strokeOpacity="0.16" />
          <path d="M22 36H298M22 84H298" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="2 3" />
          <path d="M26 60 C56 18 96 18 126 60 C156 102 196 102 226 60 C252 24 276 24 296 60" stroke="currentColor" strokeOpacity="0.34" strokeWidth="1.4" />
          <path d="M36 44H68V26H100V44H132V76H164V92H196V76H228V44H260V32H286" stroke="var(--course-accent)" strokeWidth="1.9" />
          {[36, 68, 100, 132, 164, 196, 228, 260].map((x, idx) => {
            const ys = [44, 26, 44, 76, 92, 76, 44, 32];
            return <circle key={x} cx={x} cy={ys[idx]} r="2.6" fill="#FBBF24" />;
          })}
          <text x="160" y="109" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">ADC · f_s ≥ 2f_max · PCM</text>
        </svg>
      );

    case 'sns-laplace':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <rect x="128" y="14" width="166" height="92" fill="var(--course-accent)" fillOpacity="0.09" />
          <path d="M24 60H296M168 14V106" stroke="currentColor" strokeOpacity="0.22" />
          <line x1="128" y1="14" x2="128" y2="106" stroke="var(--course-accent)" strokeOpacity="0.6" strokeDasharray="3 2" />
          <path d="M124 34L132 42M132 34L124 42M124 78L132 86M132 78L124 86" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="102" cy="60" r="4" stroke="#34D399" strokeWidth="1.7" />
          <text x="284" y="28" textAnchor="end" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">ROC: Re(s) &gt; σ₀</text>
          <text x="176" y="26" fill="currentColor" fillOpacity="0.5" fontSize="9" fontFamily="ui-monospace, monospace">jω</text>
          <text x="288" y="54" textAnchor="end" fill="currentColor" fillOpacity="0.45" fontSize="9" fontFamily="ui-monospace, monospace">σ</text>
        </svg>
      );

    case 'sns-conv':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M24 88H296" stroke="currentColor" strokeOpacity="0.18" />
          <rect x="64" y="42" width="96" height="46" rx="2" fill="currentColor" fillOpacity="0.07" stroke="currentColor" strokeOpacity="0.3" />
          <rect x="128" y="42" width="96" height="46" rx="2" fill="var(--course-accent)" fillOpacity="0.15" stroke="var(--course-accent)" strokeOpacity="0.7" />
          <rect x="128" y="42" width="32" height="46" fill="#FBBF24" fillOpacity="0.26" />
          <path d="M76 88L160 28L244 88" stroke="#34D399" strokeWidth="1.6" strokeDasharray="4 2.5" />
          <text x="160" y="106" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">y(t) = ∫ x(τ) h(t − τ) dτ</text>
        </svg>
      );

    case 'sns-fourier-series':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M22 60H298" stroke="currentColor" strokeOpacity="0.14" />
          <path d="M36 86H96V34H160V86H224V34H284" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M36 86 L86 86 C94 86 95 26 102 36 C108 42 118 32 128 34 C138 36 148 30 154 36 C160 44 160 94 166 84 C172 78 182 88 192 86 C202 84 212 90 218 84 C224 76 224 26 230 36 C236 42 252 34 284 34" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <text x="160" y="108" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">Fourier Series · Gibbs Ringing</text>
        </svg>
      );

    case 'sns-ctft':
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M22 86H298M160 18V92" stroke="currentColor" strokeOpacity="0.16" />
          <rect x="118" y="22" width="84" height="64" fill="var(--course-accent)" fillOpacity="0.1" />
          <path d="M26 86 Q44 76 62 86 Q80 94 98 86 Q116 74 128 86 Q144 20 160 20 Q176 20 192 86 Q204 74 222 86 Q240 94 258 86 Q276 76 294 86" stroke="var(--course-accent)" strokeWidth="2" strokeLinecap="round" />
          <text x="160" y="107" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">ℱ&#123;rect(t)&#125; = sinc(ω)</text>
        </svg>
      );

    case 'sns-fft': {
      const bins = [12, 22, 68, 18, 10, 44, 14, 18, 68, 22, 12];
      return (
        <svg viewBox="0 0 320 120" fill="none" aria-hidden="true" className="w-full h-full select-none">
          <path d="M24 92H296" stroke="currentColor" strokeOpacity="0.18" />
          {bins.map((h, i) => {
            const x = 40 + i * 24;
            const peak = h >= 44;
            return (
              <g key={i}>
                <line x1={x} y1="92" x2={x} y2={92 - h} stroke={peak ? 'var(--course-accent)' : 'currentColor'} strokeOpacity={peak ? '0.9' : '0.32'} strokeWidth="2" />
                <circle cx={x} cy={92 - h} r={peak ? '3' : '2'} fill={peak ? 'var(--course-accent)' : 'currentColor'} fillOpacity={peak ? '1' : '0.45'} />
              </g>
            );
          })}
          <text x="160" y="108" textAnchor="middle" fill="var(--course-accent)" fontSize="9" fontFamily="ui-monospace, monospace">|X[k]| · N-Point DFT / FFT</text>
        </svg>
      );
    }
  }
}
